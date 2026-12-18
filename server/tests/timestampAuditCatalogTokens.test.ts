import { readFileSync } from "node:fs";
import { setImmediate as tick } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { auditLogs, catalogIntegrationTokens } from "../../drizzle/schema";
import type { TrpcContext } from "../_core/context";
import { router } from "../_core/trpc";
import { catalogIntegrationTokensRouter } from "../routers/catalog/integration-tokens.router";
import { catalogIntegrationTokenHash } from "../_core/authz/catalog-integration-token";
import { createTransactionObserver } from "../services/timestamp-audit/observer";
import { createTimestampAudit } from "../services/timestamp-audit/service";
import {
  catalogTokenPolicies,
  catalogRevocationReply,
} from "../services/timestamp-audit/catalog-tokens";

const port = vi.hoisted(() => ({
  getDb: vi.fn(),
  execute: vi.fn(),
  insert: vi.fn(),
  legacy: vi.fn(),
  lock: vi.fn(),
  update: vi.fn(),
  commit: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: port.getDb }));
vi.mock("../_core/env", () => ({ ENV: {} }));
const api = router({
  catalogIntegrationTokens: catalogIntegrationTokensRouter,
});
const create = "catalogIntegrationTokens.create",
  revoke = "catalogIntegrationTokens.revoke";
const owner = { id: 17, role: "owner" as const, isActive: 1 };
const label = "private integration name";
const active = [{ name: label, revokedAt: null }];
const inactive = [{ name: label, revokedAt: "2026-12-17 08:10:11" }];
const header = [{ affectedRows: 1, changedRows: 1, warningStatus: 0 }];
const trace = "a8d24f09-3e2b-4438-bd2a-94b56060b1e4";
const dialect = new MySqlDialect();
function caller(role: string | null = "owner", isActive = 1) {
  const user = role ? { ...owner, role, isActive } : null;
  const setHeader = vi.fn();
  const ctx = {
    user,
    authenticatedUser: user,
    req: { headers: { authorization: "private bearer" } },
    res: { setHeader },
  } as unknown as TrpcContext;
  return { rpc: api.createCaller(ctx).catalogIntegrationTokens, setHeader };
}
function decode(stmt: SQL) {
  const { sql, params } = dialect.sqlToQuery(stmt);
  const fields = /INSERT INTO timestamp_audit_events\s*\(([^)]+)\)/.exec(
    sql
  )![1]!;
  return Object.fromEntries(
    fields.split(",").map((k, i) => [k.trim(), params[i]])
  ) as Record<string, unknown>;
}
async function events(n: number) {
  await vi.waitFor(() => expect(port.execute).toHaveBeenCalledTimes(n));
  const rows = port.execute.mock.calls.map(([stmt]) => decode(stmt));
  for (const row of rows) {
    expect(row).toMatchObject({
      category: "sensitive",
      entityType: "catalog_integration_token",
      beforeJson: null,
      referenceNumber: null,
      sessionTraceId: null,
    });
    expect(JSON.stringify(row)).not.toMatch(
      /private|cmms_cat_|tokenHash|Bearer|[a-f0-9]{64}/i
    );
  }
  return rows;
}
const begin = createTransactionObserver({
  warn: vi.fn(),
  enqueue: e => {
    void e.appendTo({ execute: port.execute });
  },
});
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
  vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "false");
  port.lock.mockResolvedValue(active);
  port.update.mockResolvedValue(header);
  port.insert.mockResolvedValue([{ id: 43 }]);
  port.execute.mockResolvedValue([
    { affectedRows: 1, warningStatus: 0 },
    undefined,
  ]);
  const tx = {
    select: () => ({ from: () => ({ where: () => ({ for: port.lock }) }) }),
    update: (table: unknown) => ({
      set: (values: unknown) => ({ where: () => port.update(table, values) }),
    }),
    insert: (table: unknown) => ({
      values: (values: unknown) =>
        table === catalogIntegrationTokens
          ? { $returningId: () => port.insert(values) }
          : port.legacy(table, values),
    }),
  };
  port.transaction.mockImplementation(
    async (work: (arg: typeof tx) => Promise<unknown>) => {
      const reply = await work(tx);
      await port.commit();
      return reply;
    }
  );
  port.getDb.mockResolvedValue({
    transaction: port.transaction,
    execute: port.execute,
  });
});
afterEach(async () => {
  await tick();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("catalog token administration timestamps", () => {
  it("observes exactly the two reviewed mutations for active actors without capturing input", () => {
    const reviewed = readFileSync("tools/timestamp-audit/coverage.txt", "utf8")
      .split(/\r?\n/)
      .filter(l => l.startsWith("sensitive mutation catalogIntegrationTokens."))
      .map(l => l.split(" ")[2]!);
    expect(reviewed.sort()).toEqual([create, revoke]);
    expect(Object.keys(catalogTokenPolicies).sort()).toEqual(reviewed);
    for (const k of reviewed) {
      const attempt = begin(k, owner);
      expect(attempt).toBeDefined();
      expect(attempt!.capture).toBeUndefined();
      expect(begin(k, null)).toBeUndefined();
      expect(begin(k, { ...owner, isActive: 0 })).toBeUndefined();
    }
    for (const k of [
      "catalogIntegrationTokens.list",
      create + "More",
      "catalogIntegrationTokens.rotate",
    ])
      expect(begin(k, owner)).toBeUndefined();
  });
  it.each(["admin", "owner"])(
    "keeps the one-time response and legacy audit for %s, excluding the name, credential and digest from timestamps",
    async role => {
      const { rpc, setHeader } = caller(role);
      const output = await rpc.create({ name: "  " + label + "  " });
      expect(Object.keys(output).sort()).toEqual(["id", "token"]);
      expect(output.id).toBe(43);
      const digest = catalogIntegrationTokenHash(output.token);
      expect(setHeader).toHaveBeenCalledWith(
        "Cache-Control",
        "private, no-store"
      );
      expect(port.insert).toHaveBeenCalledWith({
        name: label,
        createdById: 17,
        tokenHash: digest,
      });
      expect(port.legacy).toHaveBeenCalledWith(auditLogs, {
        action: "create_catalog_integration_token",
        entityType: "catalog_integration_token",
        entityId: 43,
        newValues: { name: label },
        userId: 17,
      });
      const rows = await events(1);
      expect(rows[0]).toMatchObject({
        actionCode: create,
        entityId: 43,
        userId: 17,
        roleSnapshot: role,
        outcome: "success",
        afterJson: JSON.stringify({ status: "token_created" }),
      });
      for (const s of [label, output.token, digest])
        expect(JSON.stringify(rows)).not.toContain(s);
      expect(port.transaction).toHaveBeenCalledOnce();
    }
  );
  it("never accesses adjacent secrets when reading the server-assigned id and only finishes once", async () => {
    const read = vi.fn(() => {
      throw new Error("private getter");
    });
    const data = Object.defineProperties(
      { id: 45 },
      { token: { get: read }, tokenHash: { get: read }, name: { get: read } }
    );
    const a = begin(create, owner, trace)!;
    a.finish({ ok: true, data });
    a.finish({ ok: false });
    expect(read).not.toHaveBeenCalled();
    expect((await events(1))[0]).toMatchObject({
      entityId: 45,
      outcome: "success",
    });
  });
  it("never attributes an invalid, inherited or missing create id to a token", async () => {
    const cases = [
      undefined,
      { id: 0 },
      { id: -2 },
      { id: 2.5 },
      { id: 2147483648 },
      { id: "45" },
      Object.create({ id: 45 }),
    ];
    for (const data of cases) begin(create, owner)!.finish({ ok: true, data });
    for (const e of await events(cases.length))
      expect(e).toMatchObject({
        outcome: "not_completed",
        reasonCode: "INCOMPLETE",
        entityId: null,
        afterJson: null,
      });
  });
  it("separates a committed first revocation from a retry of the same locked row", async () => {
    const { rpc } = caller("admin");
    port.lock.mockResolvedValueOnce(active).mockResolvedValueOnce(inactive);
    for (let i = 0; i < 2; i++)
      await expect(rpc.revoke({ id: 43 })).resolves.toEqual({ success: true });
    expect(port.lock).toHaveBeenCalledTimes(2);
    expect(port.lock).toHaveBeenCalledWith("update");
    expect(port.update).toHaveBeenCalledOnce();
    expect(port.update).toHaveBeenCalledWith(
      catalogIntegrationTokens,
      expect.objectContaining({ revokedById: 17 })
    );
    expect(port.legacy).toHaveBeenCalledOnce();
    expect(port.legacy).toHaveBeenCalledWith(
      auditLogs,
      expect.objectContaining({
        action: "revoke_catalog_integration_token",
        userId: 17,
        entityId: 43,
        newValues: { name: label },
      })
    );
    const rows = await events(2);
    expect(rows[0]).toMatchObject({
      actionCode: revoke,
      entityId: 43,
      userId: 17,
      roleSnapshot: "admin",
      outcome: "success",
      afterJson: JSON.stringify({ status: "token_revoked" }),
    });
    expect(rows[1]).toMatchObject({
      actionCode: revoke,
      entityId: 43,
      outcome: "not_completed",
      reasonCode: "ALREADY_REVOKED",
      afterJson: null,
    });
    expect(rows[0]!.eventId).not.toEqual(rows[1]!.eventId);
  });
  it("requires a confirmed write for an active token even when the public response is positive", async () => {
    const { rpc } = caller();
    const cases = [
      undefined,
      [{ affectedRows: 1, changedRows: 0, info: "" }],
      [{ affectedRows: 1, changedRows: 1, warningStatus: 1 }],
      [{ affectedRows: 0, changedRows: 0 }],
      [{ affectedRows: 2, changedRows: 2 }],
    ];
    for (const write of cases) {
      port.update.mockResolvedValueOnce(write);
      await expect(rpc.revoke({ id: 43 })).resolves.toEqual({ success: true });
    }
    for (const e of await events(cases.length))
      expect(e).toMatchObject({
        outcome: "not_completed",
        reasonCode: "WRITE_UNVERIFIED",
        entityId: 43,
        afterJson: null,
      });
  });
  it("drops invented, copied and cross-actor confirmations", async () => {
    const proof = catalogRevocationReply(17, 43, false, header);
    const cases = [
      { success: true, id: 43 },
      { ...proof },
      catalogRevocationReply(18, 43, false, header),
    ];
    for (const data of cases) begin(revoke, owner)!.finish({ ok: true, data });
    for (const e of await events(cases.length))
      expect(e).toMatchObject({
        outcome: "not_completed",
        reasonCode: "INCOMPLETE",
        entityId: null,
        afterJson: null,
      });
  });
  it("does not report success on failed commit or failure in the legacy audit", async () => {
    const { rpc } = caller();
    port.commit.mockRejectedValueOnce(new Error("private commit"));
    await expect(rpc.revoke({ id: 43 })).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
    port.legacy.mockRejectedValueOnce(new Error("private legacy"));
    await expect(rpc.create({ name: label })).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
    expect(port.transaction).toHaveBeenCalledTimes(2);
    expect(port.update).toHaveBeenCalledOnce();
    expect(port.insert).toHaveBeenCalledOnce();
    for (const row of await events(2))
      expect(row).toMatchObject({
        outcome: "failure",
        reasonCode: "RPC_ERROR",
        entityId: null,
        afterJson: null,
      });
  });
  it("records invalid input and missing targets without an unverified request id", async () => {
    const { rpc } = caller();
    port.lock.mockResolvedValueOnce([]);
    await expect(rpc.revoke({ id: 102 })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(rpc.create({ name: " " })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    const rows = await events(2);
    expect(rows.map(r => r.reasonCode)).toEqual(["NOT_FOUND", "BAD_REQUEST"]);
    for (const row of rows)
      expect(row).toMatchObject({
        outcome: "failure",
        entityId: null,
        afterJson: null,
      });
    expect(port.legacy).not.toHaveBeenCalled();
    expect(port.update).not.toHaveBeenCalled();
  });
  it("keeps authorization intact and records blocked active users without a target", async () => {
    for (const role of ["warehouse", "observer"]) {
      const { rpc } = caller(role);
      await expect(rpc.create({ name: label })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      await expect(rpc.revoke({ id: 43 })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    }
    for (const { rpc } of [caller(null), caller("admin", 0)])
      await expect(rpc.revoke({ id: 43 })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    for (const row of await events(4))
      expect(row).toMatchObject({
        outcome: "denied",
        reasonCode: "FORBIDDEN",
        entityId: null,
        afterJson: null,
      });
    expect(port.transaction).not.toHaveBeenCalled();
  });
  it("rechecks role, identity, action, outcome and the exact allowlist at the storage boundary", () => {
    const audit = createTimestampAudit({
      enabled: true,
      policies: catalogTokenPolicies,
    });
    const actor = { kind: "user" as const, id: 17, role: "owner" as const };
    const success = {
      outcome: "success" as const,
      entityId: 43,
      after: { status: "token_created" },
    };
    const retry = {
      outcome: "not_completed" as const,
      reasonCode: "ALREADY_REVOKED",
      entityId: 43,
    };
    for (const data of [
      retry,
      { ...success, entityId: 0 },
      { ...success, entityId: 2147483648 },
      { ...success, after: { status: "token_revoked" } },
      { ...success, after: { ...success.after, token: "private" } },
      { ...success, after: { ...success.after, tokenHash: "private" } },
      { ...success, after: { ...success.after, name: label } },
      { ...success, after: { ...success.after, quantity: 12 } },
      { ...success, before: { status: "token_created" } },
      { ...success, referenceNumber: "PR-2026-1234" },
      { ...success, correlationId: trace },
      { outcome: "denied", reasonCode: "FORBIDDEN", entityId: 43 },
    ])
      expect(audit.begin(create, { actor }).finish(data as never).state).toBe(
        "invalid"
      );
    expect(audit.begin(revoke, { actor }).finish(success).state).toBe(
      "invalid"
    );
    expect(
      audit
        .begin(create, { actor: { ...actor, role: "warehouse" } })
        .finish(success).state
    ).toBe("invalid");
    expect(
      audit.begin(create, { actor: { kind: "anonymous" } }).finish(success)
        .state
    ).toBe("invalid");
    expect(
      audit.begin(create, { actor, sessionTraceId: trace }).finish(success)
        .state
    ).toBe("invalid");
    expect(audit.begin(revoke, { actor }).finish(retry).state).toBe("ready");
  });
  it("is disabled by default while preserving both existing audit writes", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", undefined);
    const { rpc } = caller();
    await rpc.create({ name: label });
    await rpc.revoke({ id: 43 });
    await tick();
    expect(port.legacy).toHaveBeenCalledTimes(2);
    expect(port.execute).not.toHaveBeenCalled();
  });
  it("does not repeat or interrupt an operation if the timestamp writer fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    port.execute.mockRejectedValueOnce(new Error("private storage error"));
    await expect(caller().rpc.revoke({ id: 43 })).resolves.toEqual({
      success: true,
    });
    await vi.waitFor(() =>
      expect(warn).toHaveBeenCalledWith("[TimestampAudit]", "unavailable")
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain("private");
    expect(port.transaction).toHaveBeenCalledOnce();
    expect(port.update).toHaveBeenCalledOnce();
    expect(port.legacy).toHaveBeenCalledOnce();
  });
});
