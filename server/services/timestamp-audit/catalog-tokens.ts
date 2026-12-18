import { z } from "zod";
import { isOwnerOrAdminRole } from "../../../shared/restricted-module-policy";
import { writeEffect } from "./account-changes";
import { field, id } from "./fields";

const policy = {
  category: "sensitive",
  entityType: "catalog_integration_token",
} as const;
const reasons = [
  "FORBIDDEN",
  "UNAUTHORIZED",
  "BAD_REQUEST",
  "NOT_FOUND",
  "CONFLICT",
  "RPC_ERROR",
  "INCOMPLETE",
];
export const catalogTokenPolicies = {
  "catalogIntegrationTokens.create": {
    ...policy,
    statuses: ["token_created"],
    reasons,
  },
  "catalogIntegrationTokens.revoke": {
    ...policy,
    statuses: ["token_revoked"],
    reasons: [...reasons, "ALREADY_REVOKED", "WRITE_UNVERIFIED"],
  },
};

type Action = keyof typeof catalogTokenPolicies;
export function catalogTokenAction(path: string): Action | undefined {
  return Object.hasOwn(catalogTokenPolicies, path)
    ? (path as Action)
    : undefined;
}
export function catalogTokenSnapshot(action: Action) {
  return z.strictObject({
    status: z.literal(
      action === "catalogIntegrationTokens.create"
        ? "token_created"
        : "token_revoked"
    ),
  });
}

type Evidence = {
  actorId: number;
  entityId: number;
  effect: "changed" | "already_revoked" | "unverified";
};
const revocations = new WeakMap<object, Evidence>();

// The row is locked and known to exist. A second request returns the same public
// reply, but only a confirmed first update represents a new revocation.
export function catalogRevocationReply(
  actorId: number,
  entityId: number,
  alreadyRevoked: boolean,
  write: unknown
) {
  const reply = { success: true as const };
  if (process.env.TIMESTAMP_AUDIT_ENABLED !== "true") return reply;
  try {
    if (id(actorId) && id(entityId) && entityId <= 2147483647) {
      const effect = alreadyRevoked
        ? "already_revoked"
        : writeEffect(write) === "changed"
          ? "changed"
          : "unverified";
      revocations.set(reply, { actorId, entityId, effect });
    }
  } catch {
    /* The transaction and its response do not depend on the audit marker. */
  }
  return reply;
}

export function catalogTokenDetails(
  action: Action,
  data: unknown,
  actorId: number
) {
  const incomplete = {
    outcome: "not_completed" as const,
    reasonCode: "INCOMPLETE",
  };
  if (action === "catalogIntegrationTokens.create") {
    // Only the server's insert id. Never read the adjacent credential.
    const entityId = id(field(data, "id"));
    if (!entityId || entityId > 2147483647) return incomplete;
    return {
      outcome: "success" as const,
      entityId,
      after: { status: "token_created" },
    };
  }
  const proof =
    data && typeof data === "object" ? revocations.get(data) : undefined;
  if (!proof || proof.actorId !== actorId || field(data, "success") !== true)
    return incomplete;
  const { entityId, effect } = proof;
  if (effect !== "changed")
    return {
      outcome: "not_completed" as const,
      entityId,
      reasonCode:
        effect === "already_revoked" ? "ALREADY_REVOKED" : "WRITE_UNVERIFIED",
    };
  return {
    outcome: "success" as const,
    entityId,
    after: { status: "token_revoked" },
  };
}

export function validCatalogTokenResult(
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
    if (reasonCode === "INCOMPLETE") return entityId === undefined;
    return (
      action === "catalogIntegrationTokens.revoke" &&
      isOwnerOrAdminRole(role) &&
      !!entityId &&
      (reasonCode === "ALREADY_REVOKED" || reasonCode === "WRITE_UNVERIFIED")
    );
  }
  if (entityId !== undefined) return false;
  return outcome === "denied"
    ? reasonCode === "FORBIDDEN" || reasonCode === "UNAUTHORIZED"
    : ["BAD_REQUEST", "NOT_FOUND", "CONFLICT", "RPC_ERROR"].includes(
        reasonCode ?? ""
      );
}
