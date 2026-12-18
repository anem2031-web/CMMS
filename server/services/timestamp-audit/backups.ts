import { z } from "zod";
import { isOwnerOrAdminRole } from "../../../shared/restricted-module-policy";
import { field, id, revision } from "./fields";

const policy = { category: "sensitive", entityType: "backup" } as const;
const reasons = [
  "FORBIDDEN",
  "UNAUTHORIZED",
  "BAD_REQUEST",
  "NOT_FOUND",
  "CONFLICT",
  "RPC_ERROR",
  "INCOMPLETE",
];
export const backupPolicies = {
  "backups.create": { ...policy, statuses: ["backup_created"], reasons },
  "backups.restore": {
    ...policy,
    statuses: ["restore_acknowledged"],
    reasons: [...reasons, "WRITE_UNVERIFIED"],
  },
  "backups.delete": {
    ...policy,
    statuses: ["backup_record_deleted"],
    reasons: [...reasons, "NO_CHANGE", "WRITE_UNVERIFIED"],
  },
};
type Action = keyof typeof backupPolicies;
export function backupAction(path: string): Action | undefined {
  return Object.hasOwn(backupPolicies, path) ? (path as Action) : undefined;
}
const maxInt = 2147483647;
export function backupSnapshot(action: Action) {
  if (action === "backups.create")
    return z.strictObject({
      status: z.literal("backup_created"),
      tablesCount: z.number().int().positive().max(maxInt),
      recordsCount: z.number().int().nonnegative().max(maxInt),
    });
  return z.strictObject({
    status: z.literal(
      action === "backups.restore"
        ? "restore_acknowledged"
        : "backup_record_deleted"
    ),
  });
}

type Evidence = {
  action: Exclude<Action, "backups.create">;
  actorId: number;
  entityId: number;
  effect: "confirmed" | "unchanged" | "unknown";
};
const proofs = new WeakMap<object, Evidence>();
function effect(
  action: Evidence["action"],
  write: unknown
): Evidence["effect"] {
  // The existing restore routine acknowledges completion, not row-level integrity.
  if (action === "backups.restore")
    return field(write, "success") === true ? "confirmed" : "unknown";
  const header = Array.isArray(write) ? field(write, "0") : undefined;
  const warnings = field(header, "warningStatus"),
    rows = field(header, "affectedRows");
  if (warnings !== undefined && warnings !== 0) return "unknown";
  // A deletion by primary key can affect only one backup record. No file is removed.
  return rows === 1 ? "confirmed" : rows === 0 ? "unchanged" : "unknown";
}
// Evidence only follows this exact server reply. Never retain a file, its key,
// contents, URL, the request or a database driver result in the marker.
export function backupReply<T extends { success: boolean }>(
  reply: T,
  action: Evidence["action"],
  actorId: number,
  requestedId: number,
  recordId: number,
  write: unknown
): T {
  if (process.env.TIMESTAMP_AUDIT_ENABLED === "true") {
    try {
      if (
        id(actorId) &&
        id(recordId) &&
        recordId <= maxInt &&
        recordId === requestedId
      ) {
        proofs.set(reply, {
          actorId,
          entityId: recordId,
          action,
          effect: effect(action, write),
        });
      }
    } catch {
      // Audit collection must not affect the original response.
    }
  }
  return reply;
}
export function backupDetails(action: Action, data: unknown, actorId: number) {
  const incomplete = {
    outcome: "not_completed" as const,
    reasonCode: "INCOMPLETE",
  };
  if (action === "backups.create") {
    // A completed file transfer alone is insufficient. Require the inserted row id.
    const entityId = id(field(data, "id"));
    if (!entityId || entityId > maxInt) return incomplete;
    const tablesCount = id(field(data, "tablesCount")),
      recordsCount = revision(field(data, "recordsCount"));
    if (
      !tablesCount ||
      tablesCount > maxInt ||
      recordsCount === undefined ||
      recordsCount > maxInt
    )
      return { ...incomplete, entityId };
    return {
      outcome: "success" as const,
      entityId,
      after: { status: "backup_created", tablesCount, recordsCount },
    };
  }
  const proof = data && typeof data === "object" ? proofs.get(data) : undefined;
  if (
    !proof ||
    proof.action !== action ||
    proof.actorId !== actorId ||
    field(data, "success") !== true
  )
    return incomplete;
  const { entityId, effect } = proof;
  if (effect !== "confirmed")
    return {
      outcome: "not_completed" as const,
      entityId,
      reasonCode: effect === "unchanged" ? "NO_CHANGE" : "WRITE_UNVERIFIED",
    };
  return {
    outcome: "success" as const,
    entityId,
    after: {
      status:
        action === "backups.restore"
          ? "restore_acknowledged"
          : "backup_record_deleted",
    },
  };
}

export function validBackupResult(
  action: Action,
  role: string,
  result: {
    outcome: string;
    entityId?: number;
    reasonCode?: string;
    after?: unknown;
  }
) {
  const { outcome, entityId, reasonCode, after } = result;
  if (outcome === "success")
    return (
      isOwnerOrAdminRole(role) &&
      !!entityId &&
      !!after &&
      reasonCode === undefined
    );
  if (after !== undefined) return false;
  if (outcome === "not_completed") {
    if (!isOwnerOrAdminRole(role)) return false;
    if (reasonCode === "INCOMPLETE")
      return entityId === undefined || action === "backups.create";
    return (
      !!entityId &&
      ((action === "backups.delete" && reasonCode === "NO_CHANGE") ||
        (action !== "backups.create" && reasonCode === "WRITE_UNVERIFIED"))
    );
  }
  if (entityId !== undefined) return false;
  return outcome === "denied"
    ? reasonCode === "FORBIDDEN" || reasonCode === "UNAUTHORIZED"
    : ["BAD_REQUEST", "NOT_FOUND", "CONFLICT", "RPC_ERROR"].includes(
        reasonCode ?? ""
      );
}
