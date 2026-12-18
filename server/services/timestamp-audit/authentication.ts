import { z } from "zod";
import { APP_ROLE, type AppRole } from "../../../shared/roles";
import { nextDailySessionCutoffMs } from "../../../shared/daily-session";
import { writeEffect } from "./account-changes";
import { field } from "./fields";
import { utcTime, MAX_UTC_MS } from "./clock";

const reasons = ["BAD_REQUEST", "RPC_ERROR", "INCOMPLETE"];
export const authenticationPolicies = {
  "auth.login": {
    category: "sensitive",
    entityType: "session",
    statuses: ["login_succeeded"],
    reasons: [...reasons, "LOGIN_DENIED"],
  },
  "auth.logout": {
    category: "sensitive",
    entityType: "session",
    statuses: ["logout_requested"],
    reasons: [...reasons, "UNAUTHORIZED", "FORBIDDEN"],
  },
  "auth.changePassword": {
    category: "sensitive",
    entityType: "user",
    statuses: ["password_changed"],
    reasons: [
      ...reasons,
      "UNAUTHORIZED",
      "FORBIDDEN",
      "NO_CHANGE",
      "WRITE_UNVERIFIED",
    ],
  },
} as const satisfies Record<
  string,
  {
    category: "sensitive";
    entityType: string;
    statuses: string[];
    reasons: string[];
  }
>;
type Action = keyof typeof authenticationPolicies;
export function authenticationAction(path: string): Action | undefined {
  return Object.hasOwn(authenticationPolicies, path)
    ? (path as Action)
    : undefined;
}

const userId = z.number().int().positive().max(2147483647);
const identity = z.strictObject({ id: userId, role: z.enum(APP_ROLE) });
type Actor =
  | { kind: "user"; id: number; role: AppRole }
  | { kind: "anonymous" }
  | { kind: "system" };
type AuthResult = z.infer<typeof authenticationSchema>;

// Used only for the three authentication procedures. Never accept a submitted
// session id, client timestamp, cookie, URL or arbitrary snapshot here.
export const authenticationSchema = z.strictObject({
  outcome: z.enum(["success", "failure", "denied", "not_completed"]),
  reasonCode: z.string().max(32).optional(),
  entityId: userId.optional(),
  correlationId: z.never().optional(),
  before: z.never().optional(),
  referenceNumber: z.never().optional(),
  signedIn: identity.optional(),
  after: z
    .strictObject({
      status: z.enum([
        "login_succeeded",
        "logout_requested",
        "password_changed",
      ]),
    })
    .optional(),
});

const changes = new WeakMap<
  object,
  { id: number; effect: ReturnType<typeof writeEffect> }
>();
export function passwordChangeReply(id: number, write: unknown) {
  const reply = { success: true };
  if (process.env.TIMESTAMP_AUDIT_ENABLED === "true") {
    try {
      changes.set(reply, { id, effect: writeEffect(write) });
    } catch {
      /* Missing audit evidence must not change the response. */
    }
  }
  return reply;
}

type RpcResult =
  | { ok: true; data: unknown }
  | { ok: false; error?: { code: string } };
export function authenticationDetails(
  action: Action,
  result: RpcResult,
  actorId?: number
): AuthResult {
  if (!result.ok) {
    const code = result.error?.code;
    if (code === "UNAUTHORIZED" || code === "FORBIDDEN") {
      return {
        outcome: "denied",
        reasonCode: action === "auth.login" ? "LOGIN_DENIED" : code,
      };
    }
    return {
      outcome: "failure",
      reasonCode: code === "BAD_REQUEST" ? code : "RPC_ERROR",
    };
  }
  const data = result.data;
  const incomplete = {
    outcome: "not_completed" as const,
    reasonCode: "INCOMPLETE",
  };
  if (field(data, "success") !== true) return incomplete;
  if (action === "auth.login") {
    // Local login is public. A pre-existing session is never the identity
    // of this attempt. Take just the id and role from the successful resolver.
    const user = field(data, "user");
    const parsed = identity.safeParse({
      id: field(user, "id"),
      role: field(user, "role"),
    });
    if (!parsed.success) return incomplete;
    return {
      outcome: "success",
      signedIn: parsed.data,
      after: { status: "login_succeeded" },
    };
  }
  if (action === "auth.logout")
    return { outcome: "success", after: { status: "logout_requested" } };
  const change =
    data && typeof data === "object" ? changes.get(data) : undefined;
  if (!actorId || !change || change.id !== actorId) return incomplete;
  if (change.effect !== "changed")
    return {
      outcome: "not_completed",
      entityId: actorId,
      reasonCode:
        change.effect === "unchanged" ? "NO_CHANGE" : "WRITE_UNVERIFIED",
    };
  return {
    outcome: "success",
    entityId: actorId,
    after: { status: "password_changed" },
  };
}

// Membership in the policy alone cannot authorize assigning a user to a failed
// login or attributing a personal password change to a different account.
export function authenticationActor(
  action: Action,
  actor: Actor,
  result: {
    outcome: AuthResult["outcome"];
    reasonCode?: string;
    entityId?: number;
    signedIn?: z.infer<typeof identity>;
    after?: { status?: string };
  }
): Actor | undefined {
  const { outcome, reasonCode, entityId, signedIn, after } = result;
  const login = action === "auth.login",
    password = action === "auth.changePassword";
  if (actor.kind === "system" || (login && actor.kind !== "anonymous")) return;
  if (outcome === "success") {
    if (
      reasonCode !== undefined ||
      after?.status !== authenticationPolicies[action].statuses[0]
    )
      return;
    if (login)
      return signedIn && entityId === undefined
        ? { kind: "user", id: signedIn.id, role: signedIn.role }
        : undefined;
    if (
      signedIn ||
      (password
        ? actor.kind !== "user" || actor.id !== entityId
        : entityId !== undefined)
    )
      return;
    return actor;
  }
  if (signedIn || after || !reasonCode) return;
  if (entityId !== undefined) {
    if (
      password &&
      actor.kind === "user" &&
      actor.id === entityId &&
      outcome === "not_completed" &&
      (reasonCode === "NO_CHANGE" || reasonCode === "WRITE_UNVERIFIED")
    )
      return actor;
    return;
  }
  if (outcome === "not_completed")
    return reasonCode === "INCOMPLETE" ? actor : undefined;
  // Keep the pre-existing anonymous failure case for independent audit policies.
  if (login && outcome === "failure" && reasonCode === "invalid_credentials")
    return actor;
  if (login && outcome === "denied" && reasonCode === "LOGIN_DENIED")
    return actor;
  if (outcome === "denied")
    return !login &&
      (reasonCode === "UNAUTHORIZED" || reasonCode === "FORBIDDEN")
      ? actor
      : undefined;
  if (reasonCode === "BAD_REQUEST" || reasonCode === "RPC_ERROR") return actor;
}

// A scheduled deadline is not proof of a connected device or a logout.
// If the RPC straddled the boundary, the issuance day cannot be inferred.
export function loginSnapshot(timing: {
  receivedAt: string;
  completedAt: string;
}) {
  const start = Date.parse(timing.receivedAt.replace(" ", "T") + "Z");
  const end = Date.parse(timing.completedAt.replace(" ", "T") + "Z");
  const cutoff = nextDailySessionCutoffMs(start);
  return {
    status: "login_succeeded",
    scheduledCutoffUtc:
      end >= start && end < cutoff && cutoff <= MAX_UTC_MS
        ? utcTime(cutoff)
        : undefined,
  };
}
