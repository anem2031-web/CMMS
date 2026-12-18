import { setImmediate as tick } from "node:timers/promises";
import { readFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COOKIE_NAME } from "@shared/const";
import { router } from "../_core/trpc";
import type { TrpcContext } from "../_core/context";
import { authRouter } from "../routers/auth/auth.router";
import {
  authenticationPolicies,
  passwordChangeReply,
} from "../services/timestamp-audit/authentication";
import { createTransactionObserver } from "../services/timestamp-audit/observer";
import {
  createTimestampAudit,
  type AuditEvent,
} from "../services/timestamp-audit/service";
import { riyadhTime } from "../services/timestamp-audit/clock";

const port = vi.hoisted(() => ({
  lookup: vi.fn(),
  last: vi.fn(),
  second: vi.fn(),
  sign: vi.fn(),
  clear: vi.fn(),
  cookie: vi.fn(),
  update: vi.fn(),
  execute: vi.fn(),
  legacy: vi.fn(),
  getDb: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: port.getDb }));
vi.mock("../_core/env", () => ({ ENV: {} }));
vi.mock("../_core/db", () => ({
  getUserByUsername: port.lookup,
  updateLastSignedIn: port.last,
  getTwoFactorSecret: port.second,
  updateUserPassword: port.update,
}));
vi.mock("../_core/sdk", () => ({ sdk: { createSessionToken: port.sign } }));
vi.mock("../_core/twoFactorEnforcement", () => ({
  getTwoFactorEnforcementStatus: () => ({ required: true, enabled: false }),
}));
vi.mock("../services/system-usage/recorder", () => ({
  recordSystemUsageLogin: port.legacy,
}));

const dialect = new MySqlDialect();
function unpack(statement: SQL) {
  const { sql, params } = dialect.sqlToQuery(statement);
  const columns = /INSERT INTO timestamp_audit_events\s*\(([^)]+)\)/.exec(
    sql
  )![1]!;
  return Object.fromEntries(
    columns.split(",").map((col, i) => [col.trim(), params[i]])
  ) as Record<string, unknown>;
}
const events = async (n: number) => {
  await vi.waitFor(() => expect(port.execute).toHaveBeenCalledTimes(n));
  const rows = port.execute.mock.calls.map(([stmt]) => unpack(stmt));
  const text = JSON.stringify(rows);
  for (const value of [
    "private",
    secret,
    newSecret,
    account.passwordHash,
    "$2",
    "passwordHash",
    "currentPassword",
    "newPassword",
    "username",
    "twoFactor",
    "sessionToken",
    "issued-secret",
    "token-value",
    "openId",
  ])
    expect(text).not.toContain(value);
  return rows;
};
const app = router({ auth: authRouter });
const secret = "PrivateKey9123",
  newSecret = "PrivateUpdated9123";
const input = { username: "private.login", password: secret };
const account = {
  id: 24,
  openId: "private-subject",
  name: "private label",
  username: input.username,
  role: "warehouse" as const,
  isActive: 1,
  passwordHash: bcrypt.hashSync(secret, 4),
};
const previous = { ...account, id: 81, role: "admin" as const };
const change = { currentPassword: secret, newPassword: newSecret };
function caller(
  user: typeof previous | typeof account | null = null,
  dependency = false
) {
  const ctx = {
    user,
    authenticatedUser: user,
    authFailure: dependency ? "dependency" : null,
    req: {
      hostname: "localhost",
      protocol: "https",
      headers: { cookie: "private=token-value", "x-system-usage-intent": "1" },
    },
    res: { cookie: port.cookie, clearCookie: port.clear },
  } as unknown as TrpcContext;
  return app.createCaller(ctx).auth;
}
const loginReply = {
  success: true,
  user: {
    id: account.id,
    name: account.name,
    role: account.role,
    username: account.username,
  },
  twoFactorEnforcementStatus: { required: true, enabled: false },
};
const attempted = {
  actorKind: "anonymous",
  userId: null,
  roleSnapshot: null,
  entityId: null,
  afterJson: null,
};
const okWrite = [{ affectedRows: 1, changedRows: 1, warningStatus: 0 }];
const trace = "21011bc4-8d7b-4ec7-85d6-11fb8dcdd07d";
function observed() {
  const captured: AuditEvent[] = [];
  const warn = vi.fn();
  let instant = Date.parse("2026-12-17T23:59:59.100Z"),
    elapsed = 0;
  const begin = createTransactionObserver(
    {
      warn,
      enqueue: entry => {
        captured.push((entry as { event: AuditEvent } & typeof entry).event);
      },
    },
    { now: () => instant, elapsed: () => elapsed }
  );
  return {
    begin,
    captured,
    warn,
    advance(ms: number) {
      instant += ms;
      elapsed += Math.abs(ms);
    },
  };
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
  vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "false");
  port.getDb.mockResolvedValue({ execute: port.execute });
  port.lookup.mockResolvedValue(account);
  port.sign.mockResolvedValue("issued-secret");
  port.second.mockResolvedValue({ isEnabled: false, secret: "private-factor" });
  port.update.mockResolvedValue(okWrite);
  port.execute.mockResolvedValue([
    { affectedRows: 1, warningStatus: 0 },
    undefined,
  ]);
});
afterEach(async () => {
  await tick();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("authentication timestamps on the existing procedures", () => {
  it("reviews exactly three auth mutations without reading inputs or observing auth.me", () => {
    const { begin } = observed();
    const names = readFileSync("tools/timestamp-audit/coverage.txt", "utf8")
      .split(/\r?\n/)
      .filter(k => k.startsWith("sensitive mutation auth."))
      .map(l => l.split(" ")[2]!)
      .sort();
    expect(names).toEqual(["auth.changePassword", "auth.login", "auth.logout"]);
    expect(Object.keys(authenticationPolicies).sort()).toEqual(names);
    for (const k of names)
      for (const user of [null, previous]) {
        const attempt = begin(k, user, trace);
        expect(attempt).toBeDefined();
        expect(attempt!.capture).toBeUndefined();
      }
    for (const name of [
      "auth.me",
      "auth.oauth",
      "auth.loginAgain",
      "users.delete",
      "tickets.createTicket",
    ])
      expect(begin(name, null)).toBeUndefined();
  });
  it("starts with no session and records just the signed-in id and role without claiming second-factor completion", async () => {
    vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "true");
    await expect(caller().login(input)).resolves.toEqual(loginReply);
    expect(port.cookie).toHaveBeenCalledWith(
      COOKIE_NAME,
      "issued-secret",
      expect.objectContaining({ httpOnly: true, maxAge: expect.any(Number) })
    );
    expect(port.last).toHaveBeenCalledWith(account.openId);
    expect(port.sign).toHaveBeenCalledOnce();
    await vi.waitFor(() => expect(port.legacy).toHaveBeenCalledOnce());
    const [e] = await events(1);
    expect(e).toMatchObject({
      category: "sensitive",
      actionCode: "auth.login",
      entityType: "session",
      actorKind: "user",
      userId: 24,
      roleSnapshot: "warehouse",
      outcome: "success",
      entityId: null,
      sessionTraceId: null,
      beforeJson: null,
    });
    expect(JSON.parse(String(e!.afterJson)).status).toBe("login_succeeded");
  });
  it("never assigns a successful sign-in to an earlier session", async () => {
    await caller(previous).login(input);
    const [e] = await events(1);
    expect(e).toMatchObject({
      userId: 24,
      roleSnapshot: "warehouse",
      outcome: "success",
    });
    expect(port.legacy).not.toHaveBeenCalled();
  });
  it("keeps unknown, disabled and wrong-password attempts anonymous despite an existing session", async () => {
    port.lookup
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...account, isActive: 0 });
    const api = caller(previous);
    await expect(api.login(input)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(api.login(input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      api.login({ ...input, password: newSecret })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    const rows = await events(3);
    for (const e of rows)
      expect(e).toMatchObject({
        ...attempted,
        outcome: "denied",
        reasonCode: "LOGIN_DENIED",
      });
    expect(port.cookie).not.toHaveBeenCalled();
    expect(port.last).not.toHaveBeenCalled();
  });
  it("distinguishes validation and dependency errors without copying error output or asserting login after a partial write", async () => {
    const api = caller();
    await expect(
      api.login({ ...input, password: "short" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    port.last.mockRejectedValueOnce(new Error("private database failure"));
    await expect(api.login(input)).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
    expect(port.cookie).toHaveBeenCalledOnce();
    const rows = await events(2);
    expect(rows[0]).toMatchObject({
      ...attempted,
      outcome: "failure",
      reasonCode: "BAD_REQUEST",
    });
    expect(rows[1]).toMatchObject({
      ...attempted,
      outcome: "failure",
      reasonCode: "RPC_ERROR",
    });
  });
  it("distinguishes an explicit cookie-clear request from the daily refresh, including after expiry", async () => {
    await expect(caller().me()).resolves.toBeNull();
    await expect(caller(previous).logout()).resolves.toEqual({ success: true });
    await expect(caller().logout()).resolves.toEqual({ success: true });
    expect(port.clear).toHaveBeenCalledTimes(2);
    expect(port.clear).toHaveBeenCalledWith(
      COOKIE_NAME,
      expect.objectContaining({ maxAge: -1, path: "/" })
    );
    const rows = await events(2);
    expect(rows[0]).toMatchObject({
      actorKind: "user",
      userId: 81,
      roleSnapshot: "admin",
    });
    expect(rows[1]).toMatchObject({
      actorKind: "anonymous",
      userId: null,
      roleSnapshot: null,
    });
    for (const e of rows) {
      expect(e).toMatchObject({
        actionCode: "auth.logout",
        outcome: "success",
        entityId: null,
      });
      expect(JSON.parse(String(e.afterJson))).toEqual({
        status: "logout_requested",
      });
    }
  });
  it("does not turn a cookie-clear failure into a successful logout", async () => {
    port.clear.mockImplementationOnce(() => {
      throw new Error("private token-value");
    });
    await expect(caller(previous).logout()).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
    const [e] = await events(1);
    expect(e).toMatchObject({
      userId: 81,
      actionCode: "auth.logout",
      outcome: "failure",
      reasonCode: "RPC_ERROR",
      afterJson: null,
    });
  });
  it("records a verified personal change under the session id without copying the password or its hash", async () => {
    await expect(caller(previous).changePassword(change)).resolves.toEqual({
      success: true,
    });
    expect(port.update).toHaveBeenCalledOnce();
    const [target, hash] = port.update.mock.calls[0]!;
    expect(target).toBe(81);
    expect(bcrypt.compareSync(newSecret, hash)).toBe(true);
    const rows = await events(1);
    expect(rows[0]).toMatchObject({
      actionCode: "auth.changePassword",
      outcome: "success",
      entityType: "user",
      userId: 81,
      entityId: 81,
    });
    expect(JSON.parse(String(rows[0]!.afterJson))).toEqual({
      status: "password_changed",
    });
    expect(JSON.stringify(rows)).not.toContain(hash);
  });
  it("preserves session, dependency and incorrect-password checks and does not attempt the write", async () => {
    await expect(caller().changePassword(change)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(
      caller(null, true).changePassword(change)
    ).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR" });
    await expect(
      caller(previous).changePassword({ ...change, currentPassword: newSecret })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    const rows = await events(3);
    expect(rows[0]).toMatchObject({
      ...attempted,
      outcome: "denied",
      reasonCode: "UNAUTHORIZED",
    });
    expect(rows[1]).toMatchObject({
      ...attempted,
      outcome: "failure",
      reasonCode: "RPC_ERROR",
    });
    expect(rows[2]).toMatchObject({
      userId: 81,
      outcome: "denied",
      entityId: null,
      afterJson: null,
    });
    expect(port.update).not.toHaveBeenCalled();
  });
  it("separates an unchanged row from a write with insufficient evidence", async () => {
    port.update
      .mockResolvedValueOnce([
        {
          info: "Rows matched: 1  Changed: 0  Warnings: 0",
          affectedRows: 1,
          changedRows: 0,
        },
      ])
      .mockResolvedValueOnce(undefined);
    const api = caller(previous);
    for (let i = 0; i < 2; i++)
      await expect(api.changePassword(change)).resolves.toEqual({
        success: true,
      });
    const rows = await events(2);
    expect(rows.map(e => e.reasonCode)).toEqual([
      "NO_CHANGE",
      "WRITE_UNVERIFIED",
    ]);
    for (const e of rows)
      expect(e).toMatchObject({
        userId: 81,
        entityId: 81,
        outcome: "not_completed",
        afterJson: null,
      });
  });
  it("does not emit a timestamp by default or disable the legacy login recorder", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", undefined);
    vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "true");
    await caller().login(input);
    await caller(previous).changePassword(change);
    await caller(previous).logout();
    await vi.waitFor(() => expect(port.legacy).toHaveBeenCalledOnce());
    await tick();
    expect(port.getDb).not.toHaveBeenCalled();
    expect(port.execute).not.toHaveBeenCalled();
  });
  it("does not retry or interrupt a login on audit storage failure", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    port.execute.mockRejectedValueOnce(new Error("private SQL"));
    await expect(caller().login(input)).resolves.toEqual(loginReply);
    await vi.waitFor(() =>
      expect(warn).toHaveBeenCalledWith("[TimestampAudit]", "unavailable")
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain("private");
    expect(port.execute).toHaveBeenCalledOnce();
    expect(port.cookie).toHaveBeenCalledOnce();
    expect(port.sign).toHaveBeenCalledOnce();
  });
});

describe("trust and timing boundaries", () => {
  it("measures time before the account is known and stores the scheduled 03:00 Riyadh cutoff, never a synthetic logout", () => {
    const { begin, advance, captured, warn } = observed();
    const a = begin("auth.login", previous, trace)!;
    advance(350);
    a.finish({ ok: true, data: loginReply });
    a.finish({ ok: false });
    expect(captured).toHaveLength(1);
    expect(captured[0]).toMatchObject({
      receivedAt: "2026-12-17 23:59:59.100",
      completedAt: "2026-12-17 23:59:59.450",
      durationMs: 350,
      userId: 24,
      sessionTraceId: null,
      eventAt: null,
    });
    const after = JSON.parse(captured[0]!.afterJson!);
    expect(after).toEqual({
      status: "login_succeeded",
      scheduledCutoffUtc: "2026-12-18 00:00:00.000",
    });
    expect(riyadhTime(after.scheduledCutoffUtc)).toBe(
      "2026-12-18 03:00:00.000"
    );
    advance(550);
    expect(captured).toHaveLength(1);
    begin("auth.login", null)!.finish({ ok: true, data: loginReply });
    expect(JSON.parse(captured[1]!.afterJson!).scheduledCutoffUtc).toBe(
      "2026-12-19 00:00:00.000"
    );
    expect(warn).not.toHaveBeenCalled();
  });
  it("does not infer an issuance day across a cutoff or a backwards clock", () => {
    for (const delta of [900, -200]) {
      const { begin, captured, advance } = observed();
      const attempt = begin("auth.login", null)!;
      advance(delta);
      attempt.finish({ ok: true, data: loginReply });
      expect(JSON.parse(captured[0]!.afterJson!)).toEqual({
        status: "login_succeeded",
      });
    }
  });
  it("rejects malformed login identities and ignores a previous user, extra credentials and untrusted getters", () => {
    const { begin, captured } = observed();
    const get = vi.fn(() => 91);
    const users = [
      null,
      { id: 0, role: "admin" },
      { id: 2147483648, role: "admin" },
      { id: 9, role: "private" },
      Object.create({ id: 5, role: "admin" }),
      Object.defineProperty({ role: "admin" }, "id", { get }),
    ];
    for (const user of users)
      begin("auth.login", previous)!.finish({
        ok: true,
        data: { success: true, user },
      });
    expect(get).not.toHaveBeenCalled();
    expect(captured).toHaveLength(users.length);
    for (const event of captured)
      expect(event).toMatchObject({
        ...attempted,
        outcome: "not_completed",
        reasonCode: "INCOMPLETE",
      });
  });
  it("does not accept an invented or mismatched personal change confirmation", () => {
    const { begin, captured } = observed();
    for (const data of [
      { success: true, id: 81 },
      passwordChangeReply(24, okWrite),
    ]) {
      begin("auth.changePassword", previous)!.finish({ ok: true, data });
    }
    expect(captured).toHaveLength(2);
    for (const e of captured)
      expect(e).toMatchObject({
        userId: 81,
        entityId: null,
        reasonCode: "INCOMPLETE",
        afterJson: null,
      });
  });
  it("blocks mixed evidence, extra fields and identity substitution before persistence", () => {
    const audit = createTimestampAudit({
      enabled: true,
      policies: authenticationPolicies,
    });
    const guest = { kind: "anonymous" as const },
      user = { kind: "user" as const, id: 81, role: "admin" as const };
    const signedIn = { id: 24, role: "warehouse" as const };
    const login = {
      outcome: "success" as const,
      after: { status: "login_succeeded" },
      signedIn,
    };
    const personal = {
      outcome: "success" as const,
      entityId: 81,
      after: { status: "password_changed" },
    };
    const reject = (
      action: string,
      actor: typeof user | typeof guest,
      data: unknown
    ) => {
      expect(audit.begin(action, { actor }).finish(data as never).state).toBe(
        "invalid"
      );
    };
    for (const data of [
      { ...login, signedIn: undefined },
      { ...login, entityId: 24 },
      { ...login, after: { ...login.after, token: "private" } },
      { ...login, signedIn: { ...signedIn, name: "private" } },
      { ...login, referenceNumber: "ABC-2026-900" },
      { outcome: "denied", reasonCode: "LOGIN_DENIED", signedIn },
    ])
      reject("auth.login", guest, data);
    reject("auth.login", user, login);
    reject("auth.logout", user, login);
    reject("auth.changePassword", guest, personal);
    reject("auth.changePassword", user, { ...personal, entityId: 24 });
    reject("auth.changePassword", user, { ...personal, signedIn });
    reject("auth.changePassword", user, {
      ...personal,
      after: { ...personal.after, hash: "private" },
    });
    expect(
      audit
        .begin("auth.login", { actor: guest, sessionTraceId: trace })
        .finish(login as never).state
    ).toBe("invalid");
  });
});

it("keeps overlapping sign-in attempts separate even when they finish out of order", () => {
  const { begin, advance, captured } = observed();
  const a = begin("auth.login", previous)!;
  advance(15);
  const b = begin("auth.login", null)!;
  advance(20);
  b.finish({ ok: true, data: loginReply });
  advance(30);
  a.finish({ ok: false, error: { code: "FORBIDDEN" } });
  expect(captured).toHaveLength(2);
  expect(captured[0]).toMatchObject({
    userId: 24,
    roleSnapshot: "warehouse",
    outcome: "success",
    durationMs: 20,
  });
  expect(captured[1]).toMatchObject({
    ...attempted,
    outcome: "denied",
    reasonCode: "LOGIN_DENIED",
    durationMs: 65,
  });
  expect(captured[0]!.eventId).not.toBe(captured[1]!.eventId);
});
