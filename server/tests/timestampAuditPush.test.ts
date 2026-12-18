import { readFileSync } from "node:fs";
import { setImmediate as tick } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { drizzle } from "drizzle-orm/mysql2";
import { getTableColumns, type SQL } from "drizzle-orm";
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { pushSubscriptions } from "../../drizzle/schema";
import { router } from "../_core/trpc";
import type { TrpcContext } from "../_core/context";
import { pushRouter } from "../routers/notifications/push.router";
import { createTimestampAudit } from "../services/timestamp-audit/service";
import { createTransactionObserver } from "../services/timestamp-audit/observer";
import {
  pushPolicies,
  pushReply,
} from "../services/timestamp-audit/push-subscriptions";

const db = vi.hoisted(() => ({
  getDb: vi.fn(),
  query: vi.fn(),
  execute: vi.fn(),
  legacy: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: db.getDb }));
vi.mock("../_core/env", () => ({ ENV: {} }));
vi.mock("../_core/db/deletes", () => ({ getUserById: vi.fn() }));
vi.mock("../_core/db", async () => await import("../_core/db/notifications"));
vi.mock("../services/system-usage/recorder", () => ({
  recordSystemUsageOperation: db.legacy,
}));
vi.mock("../_core/authz/media-access", () => ({
  assertMediaMutationAccess: vi.fn(),
}));

const subscribe = "push.subscribe",
  unsubscribe = "push.unsubscribe";
const input = {
  endpoint: "https://push.invalid/private-endpoint",
  p256dh: "private-public-key",
  auth: "private-auth-key",
  userAgent: "private-browser",
};
const cancel = { endpoint: input.endpoint };
const actor = { id: 36, role: "admin" as const, isActive: 1 };
const trace = "ac606b3d-1031-47bd-9475-32b468eb7dc5";
const app = router({ push: pushRouter });
function caller(role: string | null = "admin", isActive = 1) {
  const user = role ? { ...actor, role, isActive } : null;
  const ctx = {
    user,
    authenticatedUser: user,
    req: {
      headers: { "x-system-usage-intent": "1", "user-agent": input.userAgent },
    },
    res: {},
  } as unknown as TrpcContext;
  return app.createCaller(ctx).push;
}
const dialect = new MySqlDialect();
const columns = Object.values(getTableColumns(pushSubscriptions));
const saved: Record<string, unknown> = {
  ...input,
  userId: actor.id,
  id: 81,
  p256Dh: input.p256dh,
  createdAt: "2026-12-17 08:00:00",
  updatedAt: "2026-12-17 08:10:00",
};
const timestampRows = async (n: number) => {
  await vi.waitFor(() => expect(db.execute).toHaveBeenCalledTimes(n));
  return db.execute.mock.calls.map(([stmt]) => {
    const { sql, params } = dialect.sqlToQuery(stmt as SQL);
    const fields = /INSERT INTO timestamp_audit_events\s*\(([^)]+)\)/.exec(
      sql
    )![1]!;
    const row = Object.fromEntries(
      fields.split(",").map((k, i) => [k.trim(), params[i]])
    ) as Record<string, unknown>;
    expect(row).toMatchObject({
      category: "sensitive",
      entityType: "push_subscription",
      entityId: null,
      referenceNumber: null,
      sessionTraceId: null,
      beforeJson: null,
      eventAt: null,
      tabCode: null,
    });
    expect(JSON.stringify(row)).not.toMatch(
      /private|push\.invalid|endpoint|p256dh|useragent|browser|deviceid|subscriptionid|auth-key/i
    );
    expect(row.correlationId).toBe(row.eventId);
    return row;
  });
};
const begin = createTransactionObserver({
  warn: vi.fn(),
  enqueue: entry => {
    void entry.appendTo({ execute: db.execute });
  },
});
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
  vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "true");
  db.query.mockImplementation(async ({ sql }: { sql: string }) => {
    if (/^select/i.test(sql)) return [[], []];
    if (/^insert|^delete|^update/i.test(sql))
      return [{ affectedRows: 1, insertId: 81, warningStatus: 0 }, []];
    throw new Error("unexpected SQL");
  });
  // Only the supplied client sees business queries. The audit writer receives
  // a separate mock execute method. No connection, push service or real keys.
  const orm = drizzle({ client: { query: db.query } as any });
  db.getDb.mockResolvedValue(Object.assign(orm, { execute: db.execute }));
  db.execute.mockResolvedValue([
    { affectedRows: 1, warningStatus: 0 },
    undefined,
  ]);
});
afterEach(async () => {
  await tick();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("push subscription timestamps", () => {
  it("binds exactly two mutations for active actors and never requests raw input", () => {
    const reviewed = readFileSync("tools/timestamp-audit/coverage.txt", "utf8")
      .split(/\r?\n/)
      .filter(l => l.startsWith("sensitive mutation push."))
      .map(l => l.split(" ")[2]!)
      .sort();
    expect(reviewed).toEqual([subscribe, unsubscribe]);
    expect(Object.keys(pushPolicies).sort()).toEqual(reviewed);
    for (const k of reviewed) {
      const attempt = begin(k, actor, trace);
      expect(attempt).toBeDefined();
      expect(attempt!.capture).toBeUndefined();
      expect(begin(k, null)).toBeUndefined();
      expect(begin(k, { ...actor, isActive: 0 })).toBeUndefined();
    }
    for (const k of [
      "push.getStatus",
      "push.getVapidPublicKey",
      "push.subscribeAgain",
      "push.send",
    ])
      expect(begin(k, actor)).toBeUndefined();
  });
  it("preserves the subscription insert, taking the actor from the session and excluding device data and legacy user activity", async () => {
    await expect(
      caller().subscribe({ ...input, userId: 888 } as typeof input)
    ).resolves.toEqual({ success: true });
    expect(db.query).toHaveBeenCalledTimes(2);
    const [command, params] = db.query.mock.calls[1]!;
    expect(command.sql).toMatch(/^insert into .push_subscriptions./i);
    expect(params).toEqual([
      actor.id,
      input.endpoint,
      input.p256dh,
      input.auth,
      input.userAgent,
    ]);
    const [e] = await timestampRows(1);
    expect(e).toMatchObject({
      userId: 36,
      roleSnapshot: "admin",
      actionCode: subscribe,
      outcome: "success",
      afterJson: JSON.stringify({ status: "save_acknowledged" }),
    });
    expect(db.legacy).not.toHaveBeenCalled();
  });
  it("observes repeated saves of an existing endpoint without claiming a new device, a key change or a human gesture", async () => {
    for (let i = 0; i < 2; i++) {
      db.query
        .mockResolvedValueOnce([[columns.map(c => saved[c.name])], []])
        .mockResolvedValueOnce([{ affectedRows: 1, changedRows: 0 }, []]);
      await expect(caller().subscribe(input)).resolves.toEqual({
        success: true,
      });
    }
    const commands = db.query.mock.calls.map(([q]) => q.sql.split(" ")[0]);
    expect(commands).toEqual(["select", "update", "select", "update"]);
    const rows = await timestampRows(2);
    expect(rows[0]!.eventId).not.toEqual(rows[1]!.eventId);
    for (const row of rows)
      expect(JSON.parse(String(row.afterJson))).toEqual({
        status: "save_acknowledged",
      });
    expect(db.legacy).not.toHaveBeenCalled();
  });
  it("does not treat a missing database or invalid saved id as a confirmed save", async () => {
    db.getDb.mockResolvedValueOnce(null);
    await expect(caller().subscribe(input)).resolves.toEqual({ success: true });
    for (const value of [0, -1, 2.5, 2147483648, "81", undefined]) {
      begin(subscribe, actor)!.finish({
        ok: true,
        data: pushReply(subscribe, 36, value),
      });
    }
    for (const row of await timestampRows(7))
      expect(row).toMatchObject({
        outcome: "not_completed",
        reasonCode: "WRITE_UNVERIFIED",
        afterJson: null,
      });
    expect(db.query).not.toHaveBeenCalled();
  });
  it("keeps technician deletion scoped to their own account and distinguishes a repeat with no rows", async () => {
    const rpc = caller("technician");
    db.query
      .mockResolvedValueOnce([{ affectedRows: 1 }, []])
      .mockResolvedValueOnce([{ affectedRows: 0 }, []]);
    for (let i = 0; i < 2; i++)
      await expect(rpc.unsubscribe(cancel)).resolves.toEqual({ success: true });
    expect(db.query).toHaveBeenCalledTimes(2);
    for (const [command, params] of db.query.mock.calls) {
      expect(command.sql).toMatch(/^delete.*endpoint.*userId/i);
      expect(params).toEqual([input.endpoint, actor.id]);
    }
    const rows = await timestampRows(2);
    expect(rows[0]).toMatchObject({
      userId: 36,
      roleSnapshot: "technician",
      actionCode: unsubscribe,
      outcome: "success",
      afterJson: JSON.stringify({ status: "server_subscription_removed" }),
    });
    expect(rows[1]).toMatchObject({
      outcome: "not_completed",
      reasonCode: "NO_CHANGE",
      afterJson: null,
    });
    expect(db.legacy).not.toHaveBeenCalled();
  });
  it("preserves the original non-technician predicate and records one server event even for several rows", async () => {
    db.query.mockResolvedValueOnce([{ affectedRows: 2 }, []]);
    await expect(caller().unsubscribe(cancel)).resolves.toEqual({
      success: true,
    });
    const [command, params] = db.query.mock.calls[0]!;
    expect(command.sql).toMatch(/^delete.*endpoint/i);
    expect(command.sql).not.toContain("userId");
    expect(params).toEqual([input.endpoint]);
    const [e] = await timestampRows(1);
    expect(JSON.parse(String(e!.afterJson))).toEqual({
      status: "server_subscription_removed",
    });
  });
  it("reports missing, invalid or warning-bearing delete results conservatively", async () => {
    db.getDb.mockResolvedValueOnce(null);
    await expect(caller().unsubscribe(cancel)).resolves.toEqual({
      success: true,
    });
    const writes = [
      undefined,
      [],
      [{ affectedRows: -1 }],
      [{ affectedRows: "1" }],
      [{ affectedRows: 0, warningStatus: 1 }],
      [{ affectedRows: 1, warningStatus: 1 }],
    ];
    for (const write of writes)
      begin(unsubscribe, actor)!.finish({
        ok: true,
        data: pushReply(unsubscribe, 36, write),
      });
    for (const row of await timestampRows(writes.length + 1))
      expect(row).toMatchObject({
        outcome: "not_completed",
        reasonCode: "WRITE_UNVERIFIED",
        afterJson: null,
      });
  });
  it("retains guards, session and input checks without leaking details", async () => {
    await expect(caller(null).subscribe(input)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(caller("observer").unsubscribe(cancel)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(
      caller().subscribe({ ...input, p256dh: " " })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(db.query).not.toHaveBeenCalled();
    const rows = await timestampRows(2);
    expect(rows[0]).toMatchObject({
      outcome: "denied",
      reasonCode: "FORBIDDEN",
      roleSnapshot: "observer",
      afterJson: null,
    });
    expect(rows[1]).toMatchObject({
      outcome: "failure",
      reasonCode: "BAD_REQUEST",
      afterJson: null,
    });
  });
  it("does not copy SQL errors or attribute server success to failed requests", async () => {
    for (const operation of [
      () => caller().subscribe(input),
      () => caller().unsubscribe(cancel),
    ]) {
      db.query.mockRejectedValueOnce(new Error("private service failure"));
      await expect(operation()).rejects.toMatchObject({
        code: "INTERNAL_SERVER_ERROR",
      });
    }
    for (const e of await timestampRows(2))
      expect(e).toMatchObject({
        outcome: "failure",
        reasonCode: "RPC_ERROR",
        afterJson: null,
      });
    expect(db.query).toHaveBeenCalledTimes(2);
  });
  it("discards invented, copied, cross-user and cross-action confirmations", async () => {
    const proof = pushReply(subscribe, 36, 81);
    for (const data of [
      { success: true, id: 81 },
      { ...proof },
      pushReply(subscribe, 37, 81),
      pushReply(unsubscribe, 36, [{ affectedRows: 1 }]),
    ]) {
      begin(subscribe, actor)!.finish({ ok: true, data });
    }
    for (const row of await timestampRows(4))
      expect(row).toMatchObject({
        outcome: "not_completed",
        reasonCode: "INCOMPLETE",
        afterJson: null,
      });
  });
  it("prevents client linkage and duplicate events on repeated completion of the same request", async () => {
    const attempt = begin(subscribe, actor, trace)!;
    attempt.finish({ ok: true, data: pushReply(subscribe, 36, 81) });
    attempt.finish({ ok: false });
    const [row] = await timestampRows(1);
    expect(row).toMatchObject({ outcome: "success", sessionTraceId: null });
  });
  it("rejects private data, extra fields and mixed actions before persistence", () => {
    const audit = createTimestampAudit({
      enabled: true,
      policies: pushPolicies,
    });
    const user = { kind: "user" as const, id: 36, role: "admin" as const };
    const ok = {
      outcome: "success" as const,
      after: { status: "save_acknowledged" },
    };
    for (const data of [
      { outcome: "success" },
      { ...ok, entityId: 81 },
      { ...ok, before: ok.after },
      { ...ok, correlationId: trace },
      { ...ok, referenceNumber: "SUB-2026-888" },
      { ...ok, after: { status: "server_subscription_removed" } },
      { ...ok, after: { ...ok.after, quantity: 1 } },
      ...Object.entries(input).map(([k, v]) => ({
        ...ok,
        after: { ...ok.after, [k]: v },
      })),
      { outcome: "not_completed", reasonCode: "NO_CHANGE" },
      { outcome: "denied", reasonCode: "RPC_ERROR" },
      { outcome: "failure", reasonCode: "FORBIDDEN" },
      { ...ok, reasonCode: "INCOMPLETE" },
    ])
      expect(
        audit.begin(subscribe, { actor: user }).finish(data as never).state
      ).toBe("invalid");
    expect(audit.begin(unsubscribe, { actor: user }).finish(ok).state).toBe(
      "invalid"
    );
    for (const context of [
      { actor: user, sessionTraceId: trace },
      { actor: user, eventMs: 1 },
      { actor: user, correlationId: trace },
      { actor: { kind: "anonymous" as const } },
    ]) {
      expect(audit.begin(subscribe, context).finish(ok).state).toBe("invalid");
    }
  });
  it("remains disabled by default without affecting either procedure", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", undefined);
    await expect(caller().subscribe(input)).resolves.toEqual({ success: true });
    await expect(caller().unsubscribe(cancel)).resolves.toEqual({
      success: true,
    });
    await tick();
    expect(db.query).toHaveBeenCalledTimes(3);
    expect(db.execute).not.toHaveBeenCalled();
  });
  it("does not retry a subscription or disclose a writer exception when the audit store fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    db.execute.mockRejectedValueOnce(new Error("private storage error"));
    await expect(caller().subscribe(input)).resolves.toEqual({ success: true });
    await vi.waitFor(() =>
      expect(warn).toHaveBeenCalledWith("[TimestampAudit]", "unavailable")
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain("private");
    expect(db.execute).toHaveBeenCalledOnce();
    expect(db.query).toHaveBeenCalledTimes(2);
  });
});
