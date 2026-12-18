import { z } from "zod";
import { field, id } from "./fields";

const policy = {
  category: "sensitive",
  entityType: "push_subscription",
} as const;
const reasons = [
  "FORBIDDEN",
  "UNAUTHORIZED",
  "BAD_REQUEST",
  "NOT_FOUND",
  "CONFLICT",
  "RPC_ERROR",
  "INCOMPLETE",
  "WRITE_UNVERIFIED",
];
export const pushPolicies = {
  "push.subscribe": { ...policy, statuses: ["save_acknowledged"], reasons },
  "push.unsubscribe": {
    ...policy,
    statuses: ["server_subscription_removed"],
    reasons: [...reasons, "NO_CHANGE"],
  },
};
type Action = keyof typeof pushPolicies;
export function pushAction(path: string): Action | undefined {
  return Object.hasOwn(pushPolicies, path) ? (path as Action) : undefined;
}
export function pushSnapshot(action: Action) {
  return z.strictObject({
    status: z.literal(pushPolicies[action].statuses[0]!),
  });
}

// A service worker may renew a subscription. A returned id acknowledges a
// save request, not a new device or a change in the stored keys.
type Evidence = {
  action: Action;
  actorId: number;
  effect: "confirmed" | "unchanged" | "unknown";
};
const proofs = new WeakMap<object, Evidence>();
function effect(action: Action, write: unknown): Evidence["effect"] {
  if (action === "push.subscribe") {
    const saved = id(write);
    return saved && saved <= 2147483647 ? "confirmed" : "unknown";
  }
  const header = Array.isArray(write) ? field(write, "0") : undefined;
  const warnings = field(header, "warningStatus"),
    rows = field(header, "affectedRows");
  if (warnings !== undefined && warnings !== 0) return "unknown";
  if (rows === 0) return "unchanged";
  // The predicate is by endpoint, not by primary key. A single request may
  // remove more than one row. Never infer the device count or its owner.
  return id(rows) ? "confirmed" : "unknown";
}

// Never retain an endpoint, keys, subscription id, browser details or SQL result.
export function pushReply(action: Action, actorId: number, write: unknown) {
  const reply = { success: true };
  if (process.env.TIMESTAMP_AUDIT_ENABLED === "true") {
    try {
      proofs.set(reply, { action, actorId, effect: effect(action, write) });
    } catch {
      /* The RPC result remains independent of audit collection. */
    }
  }
  return reply;
}
export function pushDetails(action: Action, data: unknown, actorId: number) {
  const proof = data && typeof data === "object" ? proofs.get(data) : undefined;
  if (
    !proof ||
    proof.actorId !== actorId ||
    proof.action !== action ||
    field(data, "success") !== true
  )
    return { outcome: "not_completed" as const, reasonCode: "INCOMPLETE" };
  if (proof.effect !== "confirmed")
    return {
      outcome: "not_completed" as const,
      reasonCode:
        proof.effect === "unchanged" ? "NO_CHANGE" : "WRITE_UNVERIFIED",
    };
  return {
    outcome: "success" as const,
    after: { status: pushPolicies[action].statuses[0]! },
  };
}
export function validPushResult(
  action: Action,
  result: { outcome: string; reasonCode?: string; after?: unknown }
) {
  const { outcome, reasonCode, after } = result;
  if (outcome === "success") return !!after && reasonCode === undefined;
  if (after !== undefined) return false;
  if (outcome === "not_completed")
    return (
      reasonCode === "INCOMPLETE" ||
      reasonCode === "WRITE_UNVERIFIED" ||
      (action === "push.unsubscribe" && reasonCode === "NO_CHANGE")
    );
  if (outcome === "denied")
    return reasonCode === "UNAUTHORIZED" || reasonCode === "FORBIDDEN";
  return ["BAD_REQUEST", "NOT_FOUND", "CONFLICT", "RPC_ERROR"].includes(
    reasonCode ?? ""
  );
}
