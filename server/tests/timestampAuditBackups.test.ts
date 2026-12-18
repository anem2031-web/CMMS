import { readFileSync } from "node:fs";
import { setImmediate as tick } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";
import { router } from "../_core/trpc";
import { backupsRouter } from "../routers/system/backups.router";
import { createTransactionObserver } from "../services/timestamp-audit/observer";
import { createTimestampAudit } from "../services/timestamp-audit/service";
import { accountPolicies } from "../services/timestamp-audit/account-changes";
import { authenticationPolicies } from "../services/timestamp-audit/authentication";
import { catalogTokenPolicies } from "../services/timestamp-audit/catalog-tokens";
import { pushPolicies } from "../services/timestamp-audit/push-subscriptions";
import {
  backupPolicies,
  backupDetails,
  backupReply,
} from "../services/timestamp-audit/backups";

const port = vi.hoisted(() => ({
  getDb: vi.fn(),
  execute: vi.fn(),
  insert: vi.fn(),
  write: vi.fn(),
  read: vi.fn(),
  legacy: vi.fn(),
  exportData: vi.fn(),
  restore: vi.fn(),
  put: vi.fn(),
  get: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: port.getDb }));
vi.mock("../_core/env", () => ({ ENV: {} }));
vi.mock("../_core/storage", () => ({
  storagePut: port.put,
  storageGetStream: port.get,
}));
vi.mock("../_core/authz/media-access", () => ({
  assertMediaMutationAccess: vi.fn(),
}));
vi.mock("../_core/db", async () => {
  // Exercise only the two helpers against a stub driver. No export, restore or storage access.
  const { createBackup, deleteBackup } = await import("../_core/db/backups");
  return {
    createBackup,
    deleteBackup,
    getBackupById: port.read,
    exportAllTablesData: port.exportData,
    restoreFromBackup: port.restore,
    createAuditLog: port.legacy,
  };
});
const api = router({ backups: backupsRouter });
const create = "backups.create",
  restore = "backups.restore",
  remove = "backups.delete";
const owner = { id: 17, role: "owner" as const, isActive: 1 };
const record = { id: 43, name: "private backup", fileKey: "private/file.json" };
const fileUrl = "https://private.invalid/temp";
const data = { users: [{ name: "private account" }] };
const counts = { tablesCount: 11, recordsCount: 1 };
const header = [{ affectedRows: 1, warningStatus: 0 }];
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
  return { rpc: api.createCaller(ctx).backups, setHeader };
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
      entityType: "backup",
      beforeJson: null,
      referenceNumber: null,
      sessionTraceId: null,
    });
    expect(JSON.stringify(row)).not.toMatch(
      /private|cmms\/backups|backup-20|\.json|fileUrl|fileKey|description|password|bearer/i
    );
  }
  return rows;
}
const begin = createTransactionObserver({ warn: vi.fn(), enqueue: vi.fn() });
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
  vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "false");
  port.getDb.mockResolvedValue({
    execute: port.execute,
    insert: () => ({ values: port.insert }),
    delete: () => ({ where: port.write }),
  });
  port.execute.mockResolvedValue([
    { affectedRows: 1, warningStatus: 0 },
    undefined,
  ]);
  port.exportData.mockResolvedValue({ data, ...counts });
  port.put.mockResolvedValue({ url: fileUrl });
  port.insert.mockResolvedValue([{ insertId: 43 }]);
  port.read.mockResolvedValue(record);
  port.get.mockResolvedValue({ stream: [Buffer.from(JSON.stringify(data))] });
  port.restore.mockResolvedValue({ success: true });
  port.write.mockResolvedValue(header);
});
afterEach(async () => {
  await tick();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
describe("backup timestamps", () => {
  it("matches all 17 in-scope sensitive mutations exactly, without input capture for backups", () => {
    const reviewed = readFileSync("tools/timestamp-audit/coverage.txt", "utf8")
      .split(/\r?\n/)
      .filter(
        l => l.startsWith("sensitive mutation ") && !l.includes("construction.")
      )
      .map(l => l.split(" ")[2]!);
    expect(reviewed).toHaveLength(17);
    expect(
      [
        accountPolicies,
        authenticationPolicies,
        catalogTokenPolicies,
        pushPolicies,
        backupPolicies,
      ]
        .flatMap(p => Object.keys(p))
        .sort()
    ).toEqual(reviewed.sort());
    for (const path of [create, restore, remove]) {
      const attempt = begin(path, owner);
      expect(attempt).toBeDefined();
      expect(attempt!.capture).toBeUndefined();
      expect(begin(path, null)).toBeUndefined();
      expect(begin(path, { ...owner, isActive: 0 })).toBeUndefined();
    }
    for (const path of ["backups.list", "backups.restoreAll", "backups.remove"])
      expect(begin(path, owner)).toBeUndefined();
  });
  it.each(["admin", "owner"])(
    "preserves all three replies and legacy entries for %s without retaining file data",
    async role => {
      const { rpc } = caller(role);
      const out = await rpc.create({ description: "private notes" });
      expect(out).toEqual({
        id: 43,
        name: expect.stringMatching(/^backup-/),
        ...counts,
        fileUrl,
      });
      expect(port.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          createdById: 17,
          description: "private notes",
          fileUrl,
          ...counts,
        })
      );
      await expect(rpc.restore({ id: 43 })).resolves.toEqual({
        success: true,
        name: record.name,
      });
      expect(port.get).toHaveBeenCalledWith(record.fileKey);
      expect(port.restore).toHaveBeenCalledWith(data);
      await expect(rpc.delete({ id: 43 })).resolves.toEqual({ success: true });
      for (const op of [
        port.get,
        port.put,
        port.insert,
        port.restore,
        port.write,
      ])
        expect(op).toHaveBeenCalledOnce();
      expect(port.legacy.mock.calls.map(([entry]) => entry)).toEqual(
        ["create_backup", "restore_backup", "delete_backup"].map(action =>
          expect.objectContaining({
            action,
            userId: 17,
            entityType: "backup",
            entityId: 43,
          })
        )
      );
      const rows = await events(3);
      for (const [actionCode, after] of [
        [create, { status: "backup_created", ...counts }],
        [restore, { status: "restore_acknowledged" }],
        [remove, { status: "backup_record_deleted" }],
      ] as const) {
        expect(rows).toContainEqual(
          expect.objectContaining({
            actionCode,
            userId: 17,
            entityId: 43,
            roleSnapshot: role,
            outcome: "success",
            afterJson: JSON.stringify(after),
          })
        );
      }
    }
  );
  it("does not count an upload alone or invalid totals as a completed backup", async () => {
    const { rpc } = caller();
    port.insert.mockResolvedValueOnce([{ insertId: 0 }]);
    await rpc.create();
    port.exportData.mockResolvedValueOnce({
      data,
      tablesCount: 11,
      recordsCount: -1,
    });
    await rpc.create();
    port.exportData.mockResolvedValueOnce({
      data,
      tablesCount: 11,
      recordsCount: 0,
    });
    await rpc.create();
    expect(port.put).toHaveBeenCalledTimes(3);
    const rows = await events(3);
    for (const entityId of [null, 43])
      expect(rows).toContainEqual(
        expect.objectContaining({
          entityId,
          outcome: "not_completed",
          reasonCode: "INCOMPLETE",
          afterJson: null,
        })
      );
    expect(rows).toContainEqual(
      expect.objectContaining({
        entityId: 43,
        outcome: "success",
        afterJson: JSON.stringify({
          status: "backup_created",
          tablesCount: 11,
          recordsCount: 0,
        }),
      })
    );
  });
  it("does not read getters for the file or the record id", () => {
    const read = vi.fn(() => 43);
    const item = Object.defineProperty({ id: 43, ...counts }, "fileUrl", {
      get: read,
    });
    expect(backupDetails(create, item, 17).outcome).toBe("success");
    expect(
      backupDetails(
        create,
        Object.defineProperty({ ...counts }, "id", { get: read }),
        17
      ).outcome
    ).toBe("not_completed");
    expect(read).not.toHaveBeenCalled();
  });

  it("distinguishes a concurrent zero-row delete from unreliable evidence without changing the RPC", async () => {
    const { rpc } = caller();
    for (const write of [
      [{ affectedRows: 0 }],
      undefined,
      [{ affectedRows: 2 }],
      [{ affectedRows: 1, warningStatus: 1 }],
    ]) {
      port.write.mockResolvedValueOnce(write);
      await expect(rpc.delete({ id: 43 })).resolves.toEqual({ success: true });
    }
    const rows = await events(4);
    expect(rows.map(r => r.reasonCode).sort()).toEqual([
      "NO_CHANGE",
      "WRITE_UNVERIFIED",
      "WRITE_UNVERIFIED",
      "WRITE_UNVERIFIED",
    ]);
    for (const row of rows)
      expect(row).toMatchObject({
        entityId: 43,
        actionCode: remove,
        outcome: "not_completed",
        afterJson: null,
      });
  });
  it("requires the restore routine's own acknowledgement", async () => {
    port.restore.mockResolvedValueOnce(undefined);
    await expect(caller().rpc.restore({ id: 43 })).resolves.toEqual({
      success: true,
      name: record.name,
    });
    expect((await events(1))[0]).toMatchObject({
      entityId: 43,
      outcome: "not_completed",
      reasonCode: "WRITE_UNVERIFIED",
      afterJson: null,
    });
  });
  it("requires the same reply, actor, action and database identifier", () => {
    const ok = { success: true };
    const marked = backupReply(ok, remove, 17, 43, 43, header);
    expect(marked).toBe(ok);
    expect(backupDetails(remove, marked, 17).outcome).toBe("success");
    for (const result of [
      backupDetails(remove, marked, 18),
      backupDetails(remove, { ...marked }, 17),
      backupDetails(restore, marked, 17),
      backupDetails(
        remove,
        backupReply({ success: true }, remove, 17, 43, 44, header),
        17
      ),
      backupDetails(
        remove,
        backupReply({ success: false }, remove, 17, 43, 43, header),
        17
      ),
    ])
      expect(result).toEqual({
        outcome: "not_completed",
        reasonCode: "INCOMPLETE",
      });
  });
  it("does not infer rollback or success if parsing, restoring or the legacy audit fails", async () => {
    const { rpc } = caller();
    port.get.mockResolvedValueOnce({
      stream: [Buffer.from("private malformed data")],
    });
    await expect(rpc.restore({ id: 43 })).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
    expect(port.restore).not.toHaveBeenCalled();
    port.restore.mockRejectedValueOnce(new Error("private restore error"));
    await expect(rpc.restore({ id: 43 })).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
    port.legacy.mockRejectedValueOnce(new Error("private log error"));
    await expect(rpc.restore({ id: 43 })).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
    expect(port.restore).toHaveBeenCalledTimes(2);
    expect(port.legacy).toHaveBeenCalledOnce();
    for (const row of await events(3))
      expect(row).toMatchObject({
        outcome: "failure",
        reasonCode: "RPC_ERROR",
        entityId: null,
        afterJson: null,
      });
  });
  it("does not claim an unverified target when the backup is missing or the input is rejected", async () => {
    port.read.mockResolvedValue(null);
    const { rpc } = caller();
    await expect(rpc.delete({ id: 43 })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(rpc.restore({ id: 43 })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      rpc.restore({ id: "private" as unknown as number })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const rows = await events(3);
    expect(rows.map(r => r.reasonCode).sort()).toEqual([
      "BAD_REQUEST",
      "NOT_FOUND",
      "NOT_FOUND",
    ]);
    for (const row of rows)
      expect(row).toMatchObject({
        outcome: "failure",
        entityId: null,
        afterJson: null,
      });
    for (const op of [port.get, port.write, port.restore, port.legacy])
      expect(op).not.toHaveBeenCalled();
  });
  it("preserves authorization and records denial only for authenticated active actors", async () => {
    const { rpc } = caller("warehouse");
    await expect(rpc.create()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(rpc.restore({ id: 43 })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(rpc.delete({ id: 43 })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(caller(null).rpc.delete({ id: 43 })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(
      caller("warehouse", 0).rpc.delete({ id: 43 })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    for (const row of await events(3))
      expect(row).toMatchObject({
        outcome: "denied",
        reasonCode: "FORBIDDEN",
        entityId: null,
        afterJson: null,
      });
    for (const op of [
      port.read,
      port.exportData,
      port.put,
      port.get,
      port.write,
      port.restore,
      port.legacy,
    ])
      expect(op).not.toHaveBeenCalled();
  });
  it("validates role, context, reason, target and the exact result fields before storage", () => {
    const audit = createTimestampAudit({
      enabled: true,
      policies: backupPolicies,
    });
    const actor = { kind: "user" as const, id: 17, role: "admin" as const };
    const after = { status: "backup_created", ...counts };
    const ok = { outcome: "success" as const, entityId: 43, after };
    const noChange = {
      outcome: "not_completed" as const,
      entityId: 43,
      reasonCode: "NO_CHANGE",
    };
    for (const attempt of [
      noChange,
      { ...ok, entityId: 0 },
      { ...ok, entityId: 2147483648 },
      { ...ok, before: after },
      { ...ok, referenceNumber: "PR-2026-1234" },
      { ...ok, correlationId: trace },
      { ...ok, after: { ...after, tablesCount: 0 } },
      { ...ok, after: { ...after, recordsCount: 1.5 } },
      { ...ok, after: { ...after, fileUrl } },
      { ...ok, after: { ...after, data } },
      { ...ok, after: { ...after, name: record.name } },
      { outcome: "failure", reasonCode: "RPC_ERROR", entityId: 43 },
      { outcome: "denied", reasonCode: "FORBIDDEN", entityId: 43 },
    ])
      expect(
        audit.begin(create, { actor }).finish(attempt as never).state
      ).toBe("invalid");
    expect(audit.begin(restore, { actor }).finish(noChange).state).toBe(
      "invalid"
    );
    expect(audit.begin(remove, { actor }).finish(noChange).state).toBe("ready");
    for (const context of [
      { actor, sessionTraceId: trace },
      { actor, correlationId: trace },
      { actor, eventMs: 1 },
      { actor: { ...actor, role: "warehouse" as const } },
      { actor: { kind: "anonymous" as const } },
    ])
      expect(audit.begin(create, context).finish(ok).state).toBe("invalid");
    for (const action of [restore, remove])
      expect(audit.begin(action, { actor }).finish(ok).state).toBe("invalid");
  });
  it("is disabled by default and leaves the three legacy logs intact", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", undefined);
    const { rpc } = caller();
    await rpc.create();
    await rpc.restore({ id: 43 });
    await rpc.delete({ id: 43 });
    await tick();
    expect(port.legacy).toHaveBeenCalledTimes(3);
    expect(port.execute).not.toHaveBeenCalled();
  });
  it("does not repeat a restore, leak a raw error or block the original reply on a timestamp failure", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    port.execute.mockRejectedValueOnce(new Error("private storage error"));
    await expect(caller().rpc.restore({ id: 43 })).resolves.toEqual({
      success: true,
      name: record.name,
    });
    await vi.waitFor(() =>
      expect(warn).toHaveBeenCalledWith("[TimestampAudit]", "unavailable")
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain("private");
    for (const op of [port.execute, port.get, port.restore, port.legacy])
      expect(op).toHaveBeenCalledOnce();
  });
});
