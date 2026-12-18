import { setImmediate as tick } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { router } from "../_core/trpc";
import type { TrpcContext } from "../_core/context";
import { createTransactionObserver } from "../services/timestamp-audit/observer";
import { createTimestampAudit } from "../services/timestamp-audit/service";
const storage = vi.hoisted(() => ({ getDb: vi.fn(), execute: vi.fn() }));

import { createDemo } from "../maintenance-team-tickets/testing/fixture";
import { teamManagementSnapshot } from "../../shared/maintenance-team-tickets/team-management";
import { createMaintenanceTeamsRouter } from "../routers/maintenance-teams/router";
import { sectionsRouter } from "../routers/sections/sections.router";
import { sitesRouter } from "../routers/sites/sites.router";
import { techniciansRouter } from "../routers/technicians/technicians.router";
import { usersRouter } from "../routers/users/users.router";

const db = vi.hoisted(() => ({
  createSite: vi.fn(),
  getSiteById: vi.fn(),
  updateSite: vi.fn(),
  deleteSite: vi.fn(),
  createSection: vi.fn(),
  getSectionById: vi.fn(),
  updateSection: vi.fn(),
  deleteSection: vi.fn(),
  createTechnician: vi.fn(),
  updateTechnician: vi.fn(),
  deleteTechnician: vi.fn(),
  updateUser: vi.fn(),
  createAuditLog: vi.fn(),
}));
const ops = vi.hoisted(() => ({
  users: vi.fn(),
  sites: vi.fn(),
  queue: vi.fn(),
  translate: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: storage.getDb }));
vi.mock("../_core/db", () => db);
vi.mock("../_core/cache", () => ({
  invalidateCache: { users: ops.users, sites: ops.sites },
  cacheManager: {},
  cacheKeys: {},
}));
vi.mock("../services/translation/translation", () => ({
  detectLanguage: async () => "ar",
  translateFields: ops.translate,
}));
vi.mock("../services/translation/translationEngine", () => ({
  queueTranslation: ops.queue,
  storeCompletedEntityTranslation: vi.fn(),
}));
vi.mock("../services/translation/localizedMasterData", () => ({}));

const actor = { id: 1, role: "admin" as const, isActive: 1 };
function setup(role = "admin") {
  const demo = createDemo();
  const app = router({
    maintenanceTeams: createMaintenanceTeamsRouter(demo.teamManagement),
    sections: sectionsRouter,
    sites: sitesRouter,
    technicians: techniciansRouter,
    users: usersRouter,
  });
  const user = { ...actor, role };
  const api = app.createCaller({
    user,
    authenticatedUser: user,
    req: { headers: {} },
    res: {},
  } as unknown as TrpcContext);
  return { api, ...demo };
}
const dialect = new MySqlDialect();
function event(statement: SQL) {
  const { sql, params } = dialect.sqlToQuery(statement);
  const cols = /INSERT INTO timestamp_audit_events\s*\(([^)]+)\)/.exec(sql);
  if (!cols) throw Error("Unexpected SQL");
  const raw = Object.fromEntries(
    cols[1]!.split(",").map((name, i) => [name.trim(), params[i]])
  );
  return {
    action: raw.actionCode,
    outcome: raw.outcome,
    target: raw.entityId,
    type: raw.entityType,
    ref: raw.referenceNumber,
    reason: raw.reasonCode,
    after: typeof raw.afterJson === "string" ? JSON.parse(raw.afterJson) : null,
  };
}
async function events(n: number) {
  await vi.waitFor(() => expect(storage.execute).toHaveBeenCalledTimes(n));
  const all = storage.execute.mock.calls.map(([statement]) => {
    expect(JSON.stringify(dialect.sqlToQuery(statement).params)).not.toContain(
      "private"
    );
    return event(statement);
  });
  expect(JSON.stringify(all)).not.toContain("private");
  return all;
}
function sample(name: string, input: unknown, data: unknown) {
  const entry = vi.fn(),
    warn = vi.fn();
  const attempt = createTransactionObserver({
    warn,
    enqueue(ready) {
      void ready.appendTo({
        async execute(statement) {
          entry(event(statement));
        },
      });
    },
  })(name, actor)!;
  attempt.capture?.(input);
  attempt.finish({ ok: true, data });
  attempt.finish({ ok: false });
  expect(warn).not.toHaveBeenCalled();
  expect(entry).toHaveBeenCalledOnce();
  expect(JSON.stringify(entry.mock.calls)).not.toContain("private");
  return entry.mock.calls[0]?.[0];
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
  vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "false");
  storage.getDb.mockResolvedValue({ execute: storage.execute });
  storage.execute.mockResolvedValue([
    { affectedRows: 1, warningStatus: 0 },
    undefined,
  ]);
  ops.queue.mockResolvedValue(undefined);
  ops.translate.mockResolvedValue({});
});
afterEach(async () => {
  await tick();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("team management, technicians, specialties and locations", () => {
  it("distinguishes an unchanged set of members, a committed save and a stale snapshot", async () => {
    const { api } = setup();
    const teams = api.maintenanceTeams;
    const expected = teamManagementSnapshot(await teams.list(), 21);
    const input = {
      teamId: 21,
      expected,
      name: expected.name,
      warehouseId: expected.warehouseId,
      memberIds: [4, 3],
    };
    expect(await teams.save(input)).toEqual({ changed: false });
    expect(await teams.save({ ...input, name: "private" })).toEqual({
      changed: true,
    });
    await expect(teams.save(input)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await events(3)).toMatchObject([
      {
        action: "maintenanceTeams.save",
        outcome: "not_completed",
        reason: "NO_CHANGE",
        target: 21,
        after: null,
      },
      {
        action: "maintenanceTeams.save",
        outcome: "success",
        type: "maintenance_team",
        target: 21,
        after: { status: "team_saved" },
      },
      {
        action: "maintenanceTeams.save",
        outcome: "failure",
        reason: "CONFLICT",
        target: null,
        after: null,
      },
    ]);
  });
  it("binds the new team and records activation and individual membership changes only once", async () => {
    const { api } = setup();
    const teams = api.maintenanceTeams;
    const { id: teamId } = await teams.create({
      name: "private",
      warehouseId: 20,
      memberIds: [3],
    });
    for (const active of [false, false, true])
      await teams.setActive({ teamId, active });
    for (const active of [true, true, false])
      await teams.setMembership({ teamId, userId: 5, active });
    const rows = await events(7);
    for (const row of rows)
      expect(row).toMatchObject({
        type: "maintenance_team",
        target: teamId,
        ref: null,
      });
    expect(rows.map(row => row.after ?? row.reason)).toEqual([
      { status: "created" },
      { status: "team_activity_changed", active: false },
      "NO_CHANGE",
      { status: "team_activity_changed", active: true },
      { status: "membership_changed", memberUserId: 5, active: true },
      "NO_CHANGE",
      { status: "membership_changed", memberUserId: 5, active: false },
    ]);
  });
  it("does not change role checks or trust ids from denied or invalid requests", async () => {
    const denied = setup("warehouse").api;
    await expect(
      denied.maintenanceTeams.setActive({ teamId: 21, active: false })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      denied.users.updateSpecialty({ userId: 12, specialty: "private" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(db.updateUser).not.toHaveBeenCalled();
    const { api } = setup();
    await expect(
      api.maintenanceTeams.setMembership({
        teamId: 21,
        userId: 7,
        active: true,
      })
    ).rejects.toThrow();
    expect(await events(3)).toMatchObject([
      { outcome: "denied", target: null, after: null },
      { outcome: "denied", target: null, after: null },
      { outcome: "failure", target: null, after: null },
    ]);
  });
  it("preserves existing site and section audit, cache and translation calls while excluding text", async () => {
    const { api } = setup();
    db.createSite.mockResolvedValue(42);
    db.createSection.mockResolvedValue(81);
    db.getSiteById.mockResolvedValue({ name: "private", id: 42 });
    db.getSectionById.mockResolvedValue({ name: "private", id: 81 });
    await api.sites.create({ name: "private", address: "private" });
    await api.sites.update({ id: 42, description: "private" });
    await api.sections.create({ siteId: 42, name: "private" });
    await api.sections.update({ id: 81, isActive: false });
    await api.sections.delete({ id: 81 });
    await api.sites.delete({ id: 42 });
    expect(db.createAuditLog).toHaveBeenCalledTimes(6);
    expect(ops.queue).toHaveBeenCalledOnce();
    expect(ops.sites).toHaveBeenCalledTimes(3);
    expect((await events(6)).map(e => [e.type, e.target, e.after])).toEqual([
      ["site", 42, { status: "created" }],
      ["site", 42, { status: "update_accepted" }],
      ["section", 81, { status: "created", siteId: 42 }],
      ["section", 81, { status: "update_accepted" }],
      ["section", 81, { status: "delete_accepted" }],
      ["site", 42, { status: "delete_accepted" }],
    ]);
  });
  it("keeps technician ids distinct from user specialty targets and drops translated text", async () => {
    const { api } = setup("owner");
    db.createTechnician.mockResolvedValue(71);
    await api.technicians.create({ name: "private", specialty: "private" });
    await api.technicians.update({ id: 71, status: "inactive" });
    await api.technicians.delete({ id: 71 });
    await api.users.updateSpecialty({
      userId: 33,
      specialtyEn: "private",
      specialtyUr: "private",
    });
    expect(ops.users).toHaveBeenCalledOnce();
    expect(db.createAuditLog).toHaveBeenCalledTimes(3);
    expect((await events(4)).map(e => [e.type, e.target, e.after])).toEqual([
      ["technician", 71, { status: "created" }],
      ["technician", 71, { status: "update_accepted" }],
      ["technician", 71, { status: "delete_accepted" }],
      ["user", 33, { status: "specialty_update_accepted" }],
    ]);
  });
  it("rejects absent proof and id-only edits without reading getters", () => {
    const getter = vi.fn(() => "private");
    const data = Object.defineProperty({ id: 23 }, "name", { get: getter });
    for (const path of [
      "sections.update",
      "sites.update",
      "technicians.update",
      "users.updateSpecialty",
    ]) {
      expect(
        sample(path, { id: 23, userId: 23 }, { success: true })
      ).toMatchObject({
        outcome: "not_completed",
        reason: "INCOMPLETE",
        target: null,
        after: null,
      });
    }
    expect(sample("sites.update", data, { success: true }).reason).toBe(
      "INCOMPLETE"
    );
    expect(getter).not.toHaveBeenCalled();
    expect(
      sample(
        "users.updateSpecialty",
        { userId: 71, specialty: "" },
        { success: true }
      ).target
    ).toBe(71);
    expect(sample("sections.create", { siteId: 0 }, { id: 21 }).reason).toBe(
      "INCOMPLETE"
    );
    expect(sample("technicians.create", { id: 123 }, { id: null }).reason).toBe(
      "INCOMPLETE"
    );
    expect(
      sample(
        "maintenanceTeams.setActive",
        { teamId: 21, active: 0 },
        { changed: true }
      ).reason
    ).toBe("INCOMPLETE");
    expect(
      sample(
        "maintenanceTeams.setMembership",
        { teamId: 21, active: true },
        { changed: false }
      ).reason
    ).toBe("INCOMPLETE");
    expect(
      sample("maintenanceTeams.save", { teamId: 21 }, { success: true }).reason
    ).toBe("INCOMPLETE");
    expect(sample("sites.delete", { id: 42 }, { success: false }).reason).toBe(
      "DECLINED"
    );
  });
  it("enforces the final snapshot shape and limits NO_CHANGE to unchanged team actions", () => {
    const status = "membership_changed";
    const after = { status, active: false, memberUserId: 3 };
    const finish = (
      extra: Record<string, unknown>,
      path = "maintenanceTeams.setMembership"
    ) =>
      createTimestampAudit({
        enabled: true,
        policies: {
          [path]: {
            category: "transaction",
            entityType: "maintenance_team",
            statuses: [status],
            reasons: ["NO_CHANGE"],
          },
        },
      })
        .begin(path, { actor: { kind: "user", id: 1, role: "admin" } })
        .finish({ outcome: "success", entityId: 21, after, ...extra }).state;
    expect(finish({})).toBe("ready");
    const unchanged = {
      outcome: "not_completed",
      reasonCode: "NO_CHANGE",
      after: undefined,
    };
    expect(finish(unchanged)).toBe("ready");
    expect(finish(unchanged, "maintenanceTeams.create")).toBe("invalid");
    for (const extra of [
      { entityId: undefined },
      { before: { status } },
      { referenceNumber: "PR-123" },
      { after: undefined },
      { after: { status, active: true } },
      { after: { ...after, memberUserId: -1 } },
      { after: { ...after, name: "private" } },
      { after: { ...after, active: "true" } },
      { ...unchanged, outcome: "failure" },
      { ...unchanged, entityId: undefined },
    ])
      expect(finish(extra)).toBe("invalid");
  });
  it("leaves the business result intact when disabled or when the timestamp writer fails", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "false");
    const { api } = setup();
    expect(
      await api.maintenanceTeams.setActive({ teamId: 21, active: true })
    ).toEqual({ changed: false });
    await tick();
    expect(storage.getDb).not.toHaveBeenCalled();
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    storage.execute.mockRejectedValueOnce(Error("private"));
    expect(
      await api.users.updateSpecialty({ userId: 31, specialty: "private" })
    ).toEqual({ success: true });
    await events(1);
    expect(ops.users).toHaveBeenCalledOnce();
  });
});
