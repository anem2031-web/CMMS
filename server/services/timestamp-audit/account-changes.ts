import { z } from "zod";
import { APP_ROLE } from "../../../shared/roles";
import { field, id } from "./fields";

const profileKeys = ["name", "email", "phone", "department"] as const;
const role = z.enum(APP_ROLE);
const roleChange = z
  .strictObject({ previousRole: role, role })
  .refine(v => v.previousRole !== v.role);
const profileFields = z
  .array(z.enum(profileKeys))
  .max(profileKeys.length)
  .refine(v => new Set(v).size === v.length);
const profile = z
  .strictObject({
    status: z.literal("profile_updated"),
    fields: profileFields,
    roleChange: roleChange.optional(),
  })
  .refine(v => v.fields.length > 0 || !!v.roleChange);
const roleOnly = z.strictObject({
  status: z.literal("role_changed"),
  roleChange,
});
const activation = z
  .strictObject({
    status: z.literal("activation_changed"),
    previousActive: z.boolean(),
    active: z.boolean(),
  })
  .refine(v => v.previousActive !== v.active);
const schemas = {
  "users.update": profile,
  "users.updateRole": roleOnly,
  "users.toggleActive": activation,
  "users.create": z.strictObject({ status: z.literal("account_created") }),
  "users.delete": z.strictObject({ status: z.literal("account_deleted") }),
  "users.updateSignature": z.strictObject({
    status: z.enum(["signature_set", "signature_removed"]),
  }),
  "users.resetPassword": z.strictObject({
    status: z.literal("password_reset"),
  }),
};
type Action = keyof typeof schemas;
export function accountAction(path: string): Action | undefined {
  return Object.hasOwn(schemas, path) ? (path as Action) : undefined;
}
const reasons = [
  "FORBIDDEN",
  "UNAUTHORIZED",
  "BAD_REQUEST",
  "NOT_FOUND",
  "CONFLICT",
  "RPC_ERROR",
  "NO_CHANGE",
  "WRITE_UNVERIFIED",
  "INCOMPLETE",
];
export const accountPolicies = Object.fromEntries(
  Object.keys(schemas).map(path => [
    path,
    {
      category: "sensitive" as const,
      entityType: "user",
      statuses: [
        "profile_updated",
        "role_changed",
        "activation_changed",
        "account_created",
        "account_deleted",
        "signature_set",
        "signature_removed",
        "password_reset",
      ],
      reasons,
    },
  ])
);

// The driver may report matched rows as affected. mysql2 also defaults changedRows
// to zero if the server omitted its message. Neither alone proves a no-op.
export function writeEffect(write: unknown) {
  const header = Array.isArray(write) ? field(write, "0") : undefined;
  const info = field(header, "info"),
    changed = field(header, "changedRows"),
    affected = field(header, "affectedRows");
  const warnings = field(header, "warningStatus");
  if (warnings !== undefined && warnings !== 0) return;
  const counts =
    typeof info === "string" && info.length <= 160
      ? /^\s*Rows matched:\s*(\d+)\s+Changed:\s*(\d+)\s+Warnings:\s*(\d+)\s*$/i.exec(
          info
        )
      : null;
  if (counts) {
    if (
      counts[1] !== "1" ||
      counts[3] !== "0" ||
      (changed !== undefined && changed !== Number(counts[2]))
    )
      return;
    if (counts[2] === "0" && (affected === 0 || affected === 1))
      return "unchanged";
    if (counts[2] === "1" && affected === 1) return "changed";
    return;
  }
  if (!info && affected === 1 && changed === 1) return "changed";
}

type EditAction = "users.update" | "users.updateRole" | "users.toggleActive";
function difference(action: EditAction, old: unknown, patch: unknown) {
  if (action === "users.toggleActive") {
    const was = field(old, "isActive"),
      active = field(patch, "isActive");
    if (
      (was !== 0 && was !== 1) ||
      typeof active !== "boolean" ||
      active === (was === 1)
    )
      return;
    return {
      status: "activation_changed" as const,
      previousActive: was === 1,
      active,
    };
  }
  const requested = field(patch, "role"),
    previous = field(old, "role");
  const change =
    requested === undefined || requested === previous
      ? undefined
      : roleChange.safeParse({ previousRole: previous, role: requested }).data;
  if (action === "users.updateRole")
    return change
      ? { status: "role_changed" as const, roleChange: change }
      : undefined;
  const fields = profileKeys.filter(key => {
    const next = field(patch, key),
      prior = field(old, key);
    return (
      typeof next === "string" &&
      (prior === null || typeof prior === "string") &&
      next !== prior
    );
  });
  if (!fields.length && !change) return;
  return { status: "profile_updated" as const, fields, roleChange: change };
}
type Evidence = {
  action: Action;
  entityId: number;
  effect: ReturnType<typeof writeEffect>;
  after: z.infer<(typeof schemas)[Action]> | undefined;
};
// Only trusted resolver replies carry evidence. Keep neither payloads nor database
// records. An exception later in the procedure cannot produce a successful event.
const results = new WeakMap<object, Evidence>();
export function accountReply(
  action: EditAction,
  target: number,
  old: unknown,
  patch: unknown,
  write: unknown
) {
  const reply = { success: true };
  if (process.env.TIMESTAMP_AUDIT_ENABLED !== "true") return reply;
  try {
    const entityId = id(field(old, "id"));
    if (entityId && entityId === target && entityId <= 2147483647) {
      const effect = writeEffect(write);
      results.set(reply, {
        action,
        entityId,
        effect,
        after:
          effect === "changed" ? difference(action, old, patch) : undefined,
      });
    }
  } catch {
    /* An audit failure cannot change the RPC reply. */
  }
  return reply;
}
// These procedures never pass a password, password hash, user row or
// signature URL into the observer. Only keep the verified target and effect.
type AccountWrite =
  | { action: "users.delete"; previousId: number }
  | {
      action: "users.updateSignature";
      previousId: number;
      hasSignature: boolean;
    }
  | { action: "users.resetPassword" };

function deleteEffect(write: unknown) {
  const header = Array.isArray(write) ? field(write, "0") : undefined;
  const warnings = field(header, "warningStatus");
  if (warnings !== undefined && warnings !== 0) return;
  const rows = field(header, "affectedRows");
  if (rows === 1) return "changed";
  if (rows === 0) return "unchanged";
}

export function accountWriteReply(
  change: AccountWrite,
  target: number,
  write: unknown
) {
  const reply = { success: true };
  if (process.env.TIMESTAMP_AUDIT_ENABLED !== "true") return reply;
  try {
    const entityId = id(target);
    if (!entityId || entityId > 2147483647) return reply;
    const effect =
      change.action === "users.delete"
        ? deleteEffect(write)
        : writeEffect(write);
    // There is no pre-read for a reset. An unverified request id is not a target.
    if (
      change.action === "users.resetPassword"
        ? !effect
        : change.previousId !== entityId
    )
      return reply;
    const status =
      change.action === "users.delete"
        ? "account_deleted"
        : change.action === "users.resetPassword"
          ? "password_reset"
          : change.hasSignature
            ? "signature_set"
            : "signature_removed";
    results.set(reply, {
      action: change.action,
      entityId,
      effect,
      after: effect === "changed" ? { status } : undefined,
    });
  } catch {
    /* The business result is independent of timestamp collection. */
  }
  return reply;
}

export function accountDetails(action: Action, data: unknown) {
  // Only the create resolver returns the new id. It comes from the INSERT,
  // never from the submitted account details.
  if (action === "users.create") {
    const entityId = id(field(data, "id"));
    if (field(data, "success") !== true || !entityId || entityId > 2147483647)
      return { outcome: "not_completed" as const, reasonCode: "INCOMPLETE" };
    return {
      outcome: "success" as const,
      entityId,
      after: { status: "account_created" as const },
    };
  }
  const evidence =
    data && typeof data === "object" ? results.get(data) : undefined;
  if (
    !evidence ||
    evidence.action !== action ||
    field(data, "success") !== true
  )
    return { outcome: "not_completed" as const, reasonCode: "INCOMPLETE" };
  const { entityId, after, effect } = evidence;
  if (!after)
    return {
      outcome: "not_completed" as const,
      reasonCode: effect === "unchanged" ? "NO_CHANGE" : "WRITE_UNVERIFIED",
      entityId,
    };
  return { outcome: "success" as const, entityId, after };
}

export function accountSchema(action: Action) {
  return schemas[action];
}
export function validAccountResult(result: {
  outcome: string;
  reasonCode?: string;
  entityId?: number;
  after?: unknown;
}) {
  const { outcome, reasonCode, entityId, after } = result;
  if (outcome === "success") return !!entityId && !!after && !reasonCode;
  if (after !== undefined) return false;
  if (outcome === "not_completed")
    return reasonCode === "INCOMPLETE"
      ? entityId === undefined
      : !!entityId &&
          (reasonCode === "NO_CHANGE" || reasonCode === "WRITE_UNVERIFIED");
  if (entityId !== undefined) return false;
  return outcome === "denied"
    ? reasonCode === "FORBIDDEN" || reasonCode === "UNAUTHORIZED"
    : ["BAD_REQUEST", "NOT_FOUND", "CONFLICT", "RPC_ERROR"].includes(
        reasonCode ?? ""
      );
}
