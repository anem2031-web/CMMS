import { setImmediate as tick } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { router } from "../_core/trpc";
import type { TrpcContext } from "../_core/context";
import { createTransactionObserver } from "../services/timestamp-audit/observer";
import { createTimestampAudit } from "../services/timestamp-audit/service";
import { readFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { users, notifications } from "../../drizzle/schema";
import { usersRouter } from "../routers/users/users.router";
import {
  accountReply,
  accountPolicies,
} from "../services/timestamp-audit/account-changes";

const port = vi.hoisted(() => ({
  getDb: vi.fn(),
  execute: vi.fn(),
  read: vi.fn(),
  set: vi.fn(),
  write: vi.fn(),
  legacy: vi.fn(),
  invalidate: vi.fn(),
  queue: vi.fn(),
  insert: vi.fn(),
  remove: vi.fn(),
  removeWhere: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: port.getDb }));
vi.mock("../_core/env", () => ({ ENV: {} }));
vi.mock("../_core/db/purchase-read-lists", () => ({}));
vi.mock("../services/delegate-manager-assignment", () => ({}));
vi.mock("../services/delegate-pricing-bundles/reservations", () => ({}));
vi.mock("../_core/db", async () => {
  const accounts = await import("../_core/db/deletes");
  const roles = await import("../_core/db/purchase");
  const authentication = await import("../_core/db/users");
  return {
    getUserById: accounts.getUserById,
    updateUser: accounts.updateUser,
    toggleUserActive: accounts.toggleUserActive,
    updateUserRole: roles.updateUserRole,
    deleteUser: accounts.deleteUser,
    getUserByUsername: authentication.getUserByUsername,
    updateUserPassword: authentication.updateUserPassword,
    createLocalUser: authentication.createLocalUser,
    createAuditLog: port.legacy,
  };
});
vi.mock("../_core/cache", () => ({
  invalidateCache: { users: port.invalidate },
}));
vi.mock("../services/translation/translation", () => ({
  detectLanguage: async () => "ar",
}));
vi.mock("../services/translation/translationEngine", () => ({
  queueTranslation: port.queue,
}));
vi.mock("../services/translation/localizedMasterData", () => ({}));
const dialect = new MySqlDialect();
function entry(statement: SQL) {
  const { sql, params } = dialect.sqlToQuery(statement);
  const names = /INSERT INTO timestamp_audit_events\s*\(([^)]+)\)/.exec(
    sql
  )![1]!;
  return Object.fromEntries(
    names.split(",").map((field, index) => [field.trim(), params[index]])
  ) as Record<string, unknown>;
}
const entries = () =>
  port.execute.mock.calls.map(([statement]) => entry(statement));
const actor = { id: 3, role: "admin" as const, isActive: 1 };
const identity = (id: number, role: string) => {
  const user = { ...actor, id, role, name: "private manager" };
  return {
    user,
    authenticatedUser: user,
    req: { headers: {} },
    res: {},
  } as unknown as TrpcContext;
};

const app = router({ users: usersRouter });
const caller = (role = "admin", userId = 3) =>
  app.createCaller(identity(userId, role)).users;
const update = "users.update",
  rolePath = "users.updateRole",
  toggle = "users.toggleActive";
const target = {
  id: 71,
  role: "warehouse",
  name: "private old",
  phone: "private phone",
  email: "private email",
  department: "private department",
  passwordHash: "private hash",
  isActive: 1,
};
const source = {
  id: 71,
  role: "warehouse",
  name: target.name,
  email: target.email,
  department: target.department,
  phone: "private new",
  extra: "private key",
};
function header(changed: number, matched = 1) {
  return [
    {
      info:
        "Rows matched: " + matched + "  Changed: " + changed + "  Warnings: 0",
      changedRows: changed,
      affectedRows: matched,
      warningStatus: 0,
    },
  ];
}
const waitFor = async (count: number) => {
  await vi.waitFor(() => expect(port.execute).toHaveBeenCalledTimes(count));
  return entries();
};
const after = (e: Record<string, unknown>) => JSON.parse(String(e.afterJson));
const begin = createTransactionObserver({
  warn: vi.fn(),
  enqueue: entry => {
    void entry.appendTo({ execute: port.execute });
  },
});
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
  vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "false");
  port.read.mockResolvedValue([target]);
  port.write.mockResolvedValue(header(1));
  port.set.mockImplementation(() => ({ where: port.write }));
  port.insert.mockResolvedValue([{ insertId: 94 }]);
  port.remove.mockImplementation(() => ({ where: port.removeWhere }));
  port.removeWhere.mockResolvedValue([{ affectedRows: 1, warningStatus: 0 }]);
  port.getDb.mockResolvedValue({
    select: () => ({ from: () => ({ where: () => ({ limit: port.read }) }) }),
    update: () => ({ set: port.set }),
    insert: () => ({ values: port.insert }),
    delete: port.remove,
    execute: port.execute,
  });
  port.execute.mockResolvedValue([
    { affectedRows: 1, warningStatus: 0 },
    undefined,
  ]);
  port.queue.mockResolvedValue(undefined);
});
afterEach(async () => {
  await tick();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
describe("sensitive account timestamps", () => {
  it("covers exactly seven reviewed sensitive mutations without consuming raw input", () => {
    const reviewed = readFileSync("tools/timestamp-audit/coverage.txt", "utf8")
      .split(/\r?\n/)
      .filter(l => l.startsWith("sensitive mutation "))
      .map(l => l.split(" ")[2]!);
    expect(Object.keys(accountPolicies).sort()).toEqual(
      [
        update,
        rolePath,
        toggle,
        "users.create",
        "users.delete",
        "users.resetPassword",
        "users.updateSignature",
      ].sort()
    );
    for (const name of Object.keys(accountPolicies)) {
      expect(reviewed).toContain(name);
      expect(begin(name, actor)!.capture).toBeUndefined();
    }
    for (const name of ["auth.me", "push.getStatus", "users.list"])
      expect(begin(name, actor)).toBeUndefined();
  });
  it("compares only submitted fields and never copies their values on a full profile save", async () => {
    const reply = await caller().update(source);
    expect(reply).toEqual({ success: true });
    expect(Reflect.ownKeys(reply)).toEqual(["success"]);
    expect(port.read).toHaveBeenCalledOnce();
    expect(port.write).toHaveBeenCalledOnce();
    expect(port.set).toHaveBeenCalledWith({
      name: target.name,
      role: target.role,
      email: target.email,
      phone: source.phone,
      department: target.department,
    });
    expect(port.legacy).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 3,
        entityId: 71,
        action: "update_user",
        newValues: expect.objectContaining({
          phone: source.phone,
          role: "warehouse",
        }),
      })
    );
    expect(port.queue).toHaveBeenCalledOnce();
    expect(port.invalidate).toHaveBeenCalledOnce();
    const [event] = await waitFor(1);
    expect(event).toMatchObject({
      category: "sensitive",
      actionCode: update,
      entityType: "user",
      userId: 3,
      roleSnapshot: "admin",
      entityId: 71,
      outcome: "success",
      beforeJson: null,
      referenceNumber: null,
      reasonCode: null,
    });
    expect(after(event!)).toEqual({
      status: "profile_updated",
      fields: ["phone"],
    });
    expect(JSON.stringify(event)).not.toContain("private");
    expect(event!.durationMs).toEqual(expect.any(Number));
    expect(event!.receivedAt).toBeTruthy();
    expect(event!.completedAt).toBeTruthy();
  });
  it("distinguishes a role-only route from a role change embedded in a profile, without duplicate events", async () => {
    await caller("owner", 8).updateRole({ userId: 71, role: "technician" });
    await caller().update({
      id: 71,
      role: "technician",
      email: "private newer",
      name: "private x",
      department: "private y",
    });
    const events = await waitFor(2);
    const roleChange = { previousRole: "warehouse", role: "technician" };
    expect(events[0]).toMatchObject({
      actionCode: rolePath,
      userId: 8,
      roleSnapshot: "owner",
      entityId: 71,
      outcome: "success",
    });
    expect(after(events[0]!)).toEqual({ status: "role_changed", roleChange });
    expect(after(events[1]!)).toEqual({
      status: "profile_updated",
      fields: ["name", "email", "department"],
      roleChange,
    });
    expect(events[0]!.eventId).not.toBe(events[1]!.eventId);
    expect(JSON.stringify(events)).not.toContain("private");
    expect(port.legacy.mock.calls[0]![0]).toMatchObject({
      action: "update_role",
      oldValues: { role: "warehouse" },
      newValues: { role: "technician" },
    });
  });
  it("records disable and enable transitions separately, apart from the acting account", async () => {
    await caller().toggleActive({ id: 71, isActive: false });
    port.read.mockResolvedValueOnce([{ ...target, isActive: 0 }]);
    await caller("owner", 12).toggleActive({ id: 71, isActive: true });
    const events = await waitFor(2);
    expect(events.map(e => e.userId)).toEqual([3, 12]);
    expect(events.map(e => e.entityId)).toEqual([71, 71]);
    expect(events.map(after)).toEqual([
      { status: "activation_changed", previousActive: true, active: false },
      { status: "activation_changed", previousActive: false, active: true },
    ]);
    expect(port.set.mock.calls.map(a => a[0])).toEqual([
      { isActive: false },
      { isActive: true },
    ]);
    expect(port.legacy.mock.calls.map(a => a[0].action)).toEqual([
      "deactivate_user",
      "activate_user",
    ]);
  });
  it("records matched saves with zero changes as NO_CHANGE even with affectedRows=1", async () => {
    port.write.mockResolvedValue(header(0));
    await caller().updateRole({ userId: 71, role: "warehouse" });
    await caller().update({ ...source, phone: target.phone });
    await caller().toggleActive({ id: 71, isActive: true });
    const events = await waitFor(3);
    for (const e of events)
      expect(e).toMatchObject({
        outcome: "not_completed",
        reasonCode: "NO_CHANGE",
        entityId: 71,
        beforeJson: null,
        afterJson: null,
      });
    expect(port.legacy).toHaveBeenCalledTimes(3);
    expect(port.write).toHaveBeenCalledTimes(3);
  });
  it("does not confuse omitted driver information, conflicting evidence, warnings or no target with proof of a transition", async () => {
    for (const result of [
      undefined,
      [{ affectedRows: 1, changedRows: 0, info: "" }],
      header(0, 0),
      [{ affectedRows: 1, changedRows: 1, warningStatus: 1 }],
      [{ ...header(1)[0], changedRows: 0 }],
    ]) {
      port.write.mockResolvedValueOnce(result);
      await expect(
        caller().toggleActive({ id: 71, isActive: false })
      ).resolves.toEqual({ success: true });
    }
    await caller().updateRole({ userId: 71, role: "private free text" });
    await caller().updateRole({ userId: 71, role: "warehouse" });
    port.read.mockResolvedValueOnce([]);
    await expect(
      caller().updateRole({ userId: 777, role: "owner" })
    ).resolves.toEqual({ success: true });
    const events = await waitFor(8);
    for (const e of events.slice(0, 7))
      expect(e).toMatchObject({
        outcome: "not_completed",
        entityId: 71,
        reasonCode: "WRITE_UNVERIFIED",
        afterJson: null,
      });
    expect(events[7]).toMatchObject({
      outcome: "not_completed",
      entityId: null,
      reasonCode: "INCOMPLETE",
      afterJson: null,
    });
    expect(JSON.stringify(events)).not.toContain("private");
  });
  it("keeps the original guards and does not attribute unverified targets to denied or failed attempts", async () => {
    await expect(caller("warehouse").update(source)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(
      caller("technician").updateRole({ userId: 71, role: "admin" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    port.read.mockResolvedValueOnce([{ ...target, role: "owner" }]);
    await expect(
      caller().toggleActive({ id: 71, isActive: false })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    port.read.mockResolvedValueOnce([]);
    await expect(caller().update(source)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      caller().toggleActive({ id: NaN, isActive: true })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(port.write).not.toHaveBeenCalled();
    expect(port.legacy).not.toHaveBeenCalled();
    const events = await waitFor(5);
    expect(events.map(e => e.outcome)).toEqual([
      "denied",
      "denied",
      "denied",
      "failure",
      "failure",
    ]);
    expect(events.map(e => e.reasonCode)).toEqual([
      "FORBIDDEN",
      "FORBIDDEN",
      "FORBIDDEN",
      "NOT_FOUND",
      "BAD_REQUEST",
    ]);
    for (const e of events)
      expect(e).toMatchObject({
        category: "sensitive",
        entityId: null,
        beforeJson: null,
        afterJson: null,
      });
    expect(JSON.stringify(events)).not.toContain("private");
  });
  it("preserves original errors before and after the write without retry, error text or a false success", async () => {
    port.write.mockRejectedValueOnce(Error("private sql"));
    await expect(caller().update(source)).rejects.toThrow();
    port.legacy.mockRejectedValueOnce(Error("private legacy"));
    await expect(
      caller().updateRole({ userId: 71, role: "owner" })
    ).rejects.toThrow();
    const events = await waitFor(2);
    expect(port.write).toHaveBeenCalledTimes(2);
    expect(port.legacy).toHaveBeenCalledOnce();
    for (const e of events)
      expect(e).toMatchObject({
        outcome: "failure",
        reasonCode: "RPC_ERROR",
        entityId: null,
        afterJson: null,
      });
    expect(JSON.stringify(events)).not.toContain("private");
  });
  it("ignores invented reply data and never trusts a result from a different action or a mismatched target", () => {
    const fake = { success: true, id: 71, role: "admin", fields: ["phone"] };
    for (const data of [
      fake,
      accountReply(toggle, 71, target, { isActive: false }, header(1)),
      accountReply(update, 7, target, source, header(1)),
    ]) {
      const a = begin(update, actor)!;
      a.finish({ ok: true, data });
      a.finish({ ok: false });
    }
    expect(entries()).toHaveLength(3);
    for (const e of entries())
      expect(e).toMatchObject({
        outcome: "not_completed",
        reasonCode: "INCOMPLETE",
        entityId: null,
        afterJson: null,
      });
  });
  it("enforces the action-specific allowlist again when preparing the event", () => {
    const patch = { status: "profile_updated", fields: ["email"] };
    const finish = (
      extra: Record<string, unknown>,
      policy: Record<string, unknown> = {}
    ) =>
      createTimestampAudit({
        enabled: true,
        policies: { [update]: { ...accountPolicies[update]!, ...policy } },
      })
        .begin(update, { actor: { kind: "user", id: 3, role: "admin" } })
        .finish({ outcome: "success", entityId: 71, after: patch, ...extra })
        .state;
    expect(finish({})).toBe("ready");
    for (const extra of [
      { entityId: undefined },
      { entityId: -2 },
      { referenceNumber: "MT-2026-1234" },
      { before: { status: "profile_updated" } },
      { after: undefined },
      { after: { ...patch, email: "private" } },
      { after: { ...patch, fields: ["password"] } },
      { after: { ...patch, fields: ["phone", "phone"] } },
      { after: { ...patch, fields: [] } },
      {
        after: {
          ...patch,
          roleChange: { previousRole: "admin", role: "admin" },
        },
      },
      {
        after: {
          ...patch,
          roleChange: { previousRole: "admin", role: "private" },
        },
      },
      {
        after: {
          status: "activation_changed",
          previousActive: true,
          active: false,
        },
      },
      { outcome: "denied", reasonCode: "FORBIDDEN", after: undefined },
    ])
      expect(finish(extra)).toBe("invalid");
    expect(finish({}, { category: "transaction" })).toBe("invalid");
    expect(finish({}, { entityType: "ticket" })).toBe("invalid");
  });
  it("does not record by default, and a broken timestamp writer does not interrupt or repeat the business write", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", undefined);
    await caller().update(source);
    await tick();
    expect(port.execute).not.toHaveBeenCalled();
    expect(port.getDb).toHaveBeenCalledTimes(2);
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    port.execute.mockRejectedValueOnce(Error("private storage"));
    await expect(
      caller().toggleActive({ id: 71, isActive: false })
    ).resolves.toEqual({ success: true });
    await vi.waitFor(() => expect(port.execute).toHaveBeenCalledOnce());
    expect(port.write).toHaveBeenCalledTimes(2);
    expect(port.legacy).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain(
      "private"
    );
  });
});

// Synthetic credentials and mock SQL boundaries only. Use the real user router,
// password hashing/checks, and account writers to exercise their response shapes.
describe("account creation, deletion, signature and administrative reset", () => {
  const password = "PrivateSynthetic123";
  const passwordHash = bcrypt.hashSync(password, 4);
  const management = () => {
    const ctx = identity(8, "owner");
    Object.assign(ctx.user!, { passwordHash });
    return app.createCaller(ctx).users;
  };
  const user = {
    name: "private name",
    username: "private.login",
    password,
    role: "technician",
    email: "private@mail.test",
    phone: "private phone",
    department: "private department",
  };
  const signature = "https://example.invalid/private/file?token=synthetic";
  const reset = { userId: 71, newPassword: password };
  const deletion = { id: 71, confirmPassword: password };
  const checkSafe = (events: unknown) => {
    const json = JSON.stringify(events);
    for (const text of [
      "private",
      password,
      passwordHash,
      "$2",
      signature,
      "passwordHash",
      "signatureUrl",
      "newPassword",
      "confirmPassword",
      "username",
      "private sql",
    ])
      expect(json).not.toContain(text);
  };
  it("links a new account only to its INSERT id, preserving warehouse technician creation, translation and the legacy log", async () => {
    port.read.mockResolvedValueOnce([]);
    const created = await caller("warehouse", 42).create({
      ...user,
      id: 999,
    } as typeof user);
    expect(created).toEqual({ success: true, id: 94 });
    expect(port.insert).toHaveBeenCalledOnce();
    const stored = port.insert.mock.calls[0]![0];
    expect(bcrypt.compareSync(password, stored.passwordHash)).toBe(true);
    expect(stored).not.toHaveProperty("password");
    expect(port.legacy).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 42,
        entityId: 94,
        action: "create_user",
        newValues: {
          name: user.name,
          username: user.username,
          role: "technician",
        },
      })
    );
    expect(port.queue).toHaveBeenCalledOnce();
    expect(port.invalidate).toHaveBeenCalledOnce();
    const events = await waitFor(1);
    expect(events[0]).toMatchObject({
      userId: 42,
      roleSnapshot: "warehouse",
      actionCode: "users.create",
      category: "sensitive",
      entityType: "user",
      entityId: 94,
      outcome: "success",
    });
    expect(after(events[0]!)).toEqual({ status: "account_created" });
    checkSafe(events);
    expect(JSON.stringify(events)).not.toContain(stored.passwordHash);
  });
  it("does not claim creation on duplicate, denied or missing INSERT id", async () => {
    await expect(
      caller("warehouse").create({ ...user, role: "admin" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(port.read).not.toHaveBeenCalled();
    await expect(caller().create(user)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    port.read.mockResolvedValueOnce([]);
    port.insert.mockResolvedValueOnce([{ insertId: null }]);
    await expect(caller().create(user)).resolves.toEqual({
      id: null,
      success: true,
    });
    const events = await waitFor(3);
    expect(events.map(e => e.reasonCode)).toEqual([
      "FORBIDDEN",
      "CONFLICT",
      "INCOMPLETE",
    ]);
    for (const e of events)
      expect(e).toMatchObject({ entityId: null, afterJson: null });
    expect(port.insert).toHaveBeenCalledOnce();
    checkSafe(events);
  });
  it("uses only an own positive server-returned account id on creation", () => {
    const get = vi.fn(() => 94);
    for (const data of [
      { success: false, id: 94 },
      { id: 94 },
      { success: true, id: 0 },
      { success: true, id: 2147483648 },
      { success: true, id: "94" },
      Object.create({ success: true, id: 94 }),
      Object.defineProperty({ success: true }, "id", { get }),
    ]) {
      const a = begin("users.create", actor)!;
      a.finish({ ok: true, data });
    }
    expect(get).not.toHaveBeenCalled();
    expect(entries()).toHaveLength(7);
    for (const event of entries())
      expect(event).toMatchObject({
        outcome: "not_completed",
        entityId: null,
        reasonCode: "INCOMPLETE",
        afterJson: null,
      });
  });
  it("observes the actual account DELETE, not the number of notifications removed", async () => {
    port.removeWhere.mockResolvedValueOnce([{ affectedRows: 0 }]);
    const reply = await management().delete(deletion);
    expect(reply).toEqual({ success: true });
    expect(Reflect.ownKeys(reply)).toEqual(["success"]);
    expect(port.remove).toHaveBeenCalledTimes(2);
    expect(port.remove.mock.calls[0]![0]).toBe(notifications);
    expect(port.remove.mock.calls[1]![0]).toBe(users);
    expect(port.legacy).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 8,
        entityId: 71,
        action: "delete_user",
        oldValues: expect.objectContaining({ name: target.name }),
      })
    );
    expect(port.invalidate).toHaveBeenCalledOnce();
    const events = await waitFor(1);
    expect(events[0]).toMatchObject({
      userId: 8,
      entityId: 71,
      actionCode: "users.delete",
      outcome: "success",
    });
    expect(after(events[0]!)).toEqual({ status: "account_deleted" });
    checkSafe(events);
  });
  it("does not claim deletion after only notifications changed, an ambiguous count or a failed DELETE", async () => {
    const api = management();
    for (const response of [
      [{ affectedRows: 0 }],
      [{ affectedRows: 2 }],
      [{ affectedRows: 1, warningStatus: 1 }],
      undefined,
    ]) {
      port.removeWhere
        .mockResolvedValueOnce([{ affectedRows: 1 }])
        .mockResolvedValueOnce(response);
      await expect(api.delete(deletion)).resolves.toEqual({ success: true });
    }
    port.removeWhere
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockRejectedValueOnce(Error("private sql"));
    await expect(api.delete(deletion)).rejects.toThrow();
    const events = await waitFor(5);
    expect(events.map(e => e.reasonCode)).toEqual([
      "NO_CHANGE",
      "WRITE_UNVERIFIED",
      "WRITE_UNVERIFIED",
      "WRITE_UNVERIFIED",
      "RPC_ERROR",
    ]);
    for (const e of events) expect(e.afterJson).toBeNull();
    expect(events[4]!.entityId).toBeNull();
    expect(port.removeWhere).toHaveBeenCalledTimes(10);
    checkSafe(events);
  });
  it("retains the confirmation, missing account and owner protections, never recording a denied target", async () => {
    const api = management();
    await expect(
      api.delete({ ...deletion, confirmPassword: "private wrong" })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(port.read).not.toHaveBeenCalled();
    port.read
      .mockResolvedValueOnce([{ ...target, role: "owner" }])
      .mockResolvedValueOnce([]);
    await expect(api.delete(deletion)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(api.delete(deletion)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(port.remove).not.toHaveBeenCalled();
    expect(port.legacy).not.toHaveBeenCalled();
    const events = await waitFor(3);
    expect(events.map(e => e.reasonCode)).toEqual([
      "UNAUTHORIZED",
      "FORBIDDEN",
      "NOT_FOUND",
    ]);
    for (const e of events)
      expect(e).toMatchObject({ entityId: null, afterJson: null });
    checkSafe(events);
  });
  it("tracks assignment and removal without duplicating signature URLs from the existing log", async () => {
    const api = caller();
    const input = { userId: 71, signatureUrl: signature };
    port.read
      .mockResolvedValueOnce([
        { ...target, signatureUrl: "private old signature" },
      ])
      .mockResolvedValueOnce([{ ...target, signatureUrl: signature }]);
    await expect(api.updateSignature(input)).resolves.toEqual({
      success: true,
    });
    await api.updateSignature({ ...input, signatureUrl: null });
    port.write.mockResolvedValueOnce(header(0));
    await api.updateSignature({ ...input, signatureUrl: null });
    expect(port.set.mock.calls.map(([v]) => v)).toEqual([
      { signatureUrl: signature },
      { signatureUrl: null },
      { signatureUrl: null },
    ]);
    expect(port.legacy.mock.calls[0]![0]).toMatchObject({
      action: "upload_signature",
      newValues: { signatureUrl: signature },
    });
    expect(port.legacy.mock.calls[1]![0]).toMatchObject({
      action: "remove_signature",
      oldValues: { signatureUrl: signature },
    });
    const events = await waitFor(3);
    expect(events[0]).toMatchObject({
      actionCode: "users.updateSignature",
      entityId: 71,
      roleSnapshot: "admin",
      outcome: "success",
    });
    expect(events.slice(0, 2).map(after)).toEqual([
      { status: "signature_set" },
      { status: "signature_removed" },
    ]);
    expect(events[2]).toMatchObject({
      outcome: "not_completed",
      reasonCode: "NO_CHANGE",
      entityId: 71,
      afterJson: null,
    });
    checkSafe(events);
  });
  it("only confirms the password reset for a verified write and never reads the user or keeps the hash", async () => {
    await expect(caller().resetPassword(reset)).resolves.toEqual({
      success: true,
    });
    expect(port.read).not.toHaveBeenCalled();
    expect(port.write).toHaveBeenCalledOnce();
    const stored = port.set.mock.calls[0]![0].passwordHash;
    expect(bcrypt.compareSync(password, stored)).toBe(true);
    expect(port.legacy).toHaveBeenCalledWith({
      action: "reset_password",
      userId: 3,
      entityId: 71,
      entityType: "user",
    });
    const events = await waitFor(1);
    expect(events[0]).toMatchObject({
      actionCode: "users.resetPassword",
      entityId: 71,
      userId: 3,
      outcome: "success",
      beforeJson: null,
    });
    expect(after(events[0]!)).toEqual({ status: "password_reset" });
    checkSafe(events);
    expect(JSON.stringify(events)).not.toContain(stored);
  });
  it("discards the requested reset target when the driver cannot prove a match", async () => {
    for (const result of [
      header(0, 0),
      [{ affectedRows: 1, changedRows: 0, info: "" }],
      undefined,
      header(0),
    ]) {
      port.write.mockResolvedValueOnce(result);
      await caller().resetPassword(reset);
    }
    const events = await waitFor(4);
    for (const e of events.slice(0, 3))
      expect(e).toMatchObject({
        outcome: "not_completed",
        entityId: null,
        reasonCode: "INCOMPLETE",
        afterJson: null,
      });
    expect(events[3]).toMatchObject({
      outcome: "not_completed",
      entityId: 71,
      reasonCode: "NO_CHANGE",
      afterJson: null,
    });
    checkSafe(events);
  });
  it("keeps role guards for all four actions, rejecting the caller without input capture", async () => {
    const api = caller("technician");
    for (const attempt of [
      () => api.create(user),
      () => api.delete(deletion),
      () => api.updateSignature({ userId: 71, signatureUrl: signature }),
      () => api.resetPassword(reset),
    ])
      await expect(attempt()).rejects.toMatchObject({ code: "FORBIDDEN" });
    const events = await waitFor(4);
    for (const e of events)
      expect(e).toMatchObject({
        category: "sensitive",
        outcome: "denied",
        entityId: null,
        afterJson: null,
        reasonCode: "FORBIDDEN",
      });
    expect(port.read).not.toHaveBeenCalled();
    expect(port.remove).not.toHaveBeenCalled();
    expect(port.write).not.toHaveBeenCalled();
    expect(port.insert).not.toHaveBeenCalled();
    checkSafe(events);
  });
  it("rejects extra properties, unrelated statuses and exposed data at the writer", () => {
    const audit = createTimestampAudit({
      enabled: true,
      policies: accountPolicies,
    });
    for (const [name, status] of [
      ["users.create", "account_created"],
      ["users.delete", "account_deleted"],
      ["users.updateSignature", "signature_set"],
      ["users.resetPassword", "password_reset"],
    ] as const) {
      const finish = (extra: Record<string, unknown>) =>
        audit
          .begin(name, { actor: { kind: "user", id: 3, role: "admin" } })
          .finish({
            outcome: "success",
            entityId: 71,
            after: { status },
            ...extra,
          }).state;
      expect(finish({})).toBe("ready");
      for (const key of [
        "password",
        "passwordHash",
        "confirmPassword",
        "signatureUrl",
        "username",
        "token",
      ])
        expect(finish({ after: { status, [key]: "private" } })).toBe("invalid");
      expect(finish({ before: { status } })).toBe("invalid");
      expect(
        finish({ after: { status: "profile_updated", fields: ["phone"] } })
      ).toBe("invalid");
      expect(finish({ referenceNumber: "MT-2026-1234" })).toBe("invalid");
    }
  });
  it("remains off by default and never repeats a deletion on timestamp failure", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", undefined);
    port.read.mockResolvedValueOnce([]);
    const api = management();
    await api.create(user);
    await api.updateSignature({ userId: 71, signatureUrl: signature });
    await api.resetPassword(reset);
    await api.delete(deletion);
    await tick();
    expect(port.execute).not.toHaveBeenCalled();
    expect(port.legacy).toHaveBeenCalledTimes(4);
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    port.execute.mockRejectedValueOnce(Error("private storage"));
    await expect(api.delete(deletion)).resolves.toEqual({ success: true });
    await vi.waitFor(() => expect(port.execute).toHaveBeenCalledOnce());
    expect(port.remove).toHaveBeenCalledTimes(4);
    expect(port.legacy).toHaveBeenCalledTimes(5);
    checkSafe(vi.mocked(console.warn).mock.calls);
  });
});
