import { setImmediate as tick } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { router } from "../_core/trpc";
import type { TrpcContext } from "../_core/context";
import { createPmv2SimplifiedRouter } from "../routers/pmv2/simplified";
import type { SimplifiedSetupService } from "../pmv2/simplified/setup-service";
import { pmv2TechnicianRouter } from "../routers/pmv2/technician";
import { pmv2MonitoringRouter } from "../routers/pmv2/monitoring";
import { pmv2ProgramsRouter } from "../routers/pmv2/programs";
import { pmv2ChecklistsRouter } from "../routers/pmv2/checklists";
import { pmv2OrganizationRouter } from "../routers/pmv2/organization";
import { pmv2SchedulerRouter } from "../routers/pmv2/scheduler";
import { PMV2_SLA_ROLE_CATALOG } from "../pmv2/monitoring/sla-service";
import { createTransactionObserver } from "../services/timestamp-audit/observer";
import { createTimestampAudit } from "../services/timestamp-audit/service";
import { bindings } from "../services/timestamp-audit/bindings";

const storage = vi.hoisted(() => ({ getDb: vi.fn(), execute: vi.fn() }));
const technician = vi.hoisted(() => ({
  startItem: vi.fn(),
  resumeItem: vi.fn(),
  endVisit: vi.fn(),
  submitBasicResult: vi.fn(),
  submitDependencyResult: vi.fn(),
}));
const setup = vi.hoisted(() => ({
  createSpecialty: vi.fn(),
  updateSpecialty: vi.fn(),
  createTeam: vi.fn(),
  updateTeam: vi.fn(),
  createProgram: vi.fn(),
  updateProgram: vi.fn(),
  addTarget: vi.fn(),
  sweep: vi.fn(),
}));
const lists = vi.hoisted(() => ({
  createChecklist: vi.fn(),
  updateChecklist: vi.fn(),
  createItem: vi.fn(),
  updateItem: vi.fn(),
  preview: vi.fn(),
}));
vi.mock("../pmv2/checklists/service", () => ({
  pmv2ChecklistService: lists,
  Pmv2ChecklistServiceError: class extends Error {},
}));
vi.mock("../pmv2/simplified/translate-title", () => ({
  translatePmv2TaskTitle: lists.preview,
}));
vi.mock("../pmv2/monitoring/alert-service", () => ({
  pmv2AlertService: setup,
}));
vi.mock("../pmv2/monitoring/service", () => ({ pmv2MonitoringService: {} }));
vi.mock("../pmv2/organization/service", () => ({
  pmv2OrganizationService: setup,
  Pmv2OrganizationError: class extends Error {},
}));
vi.mock("../pmv2/adapters/current-system", () => ({
  Pmv2ExternalReferenceError: class extends Error {},
}));
vi.mock("../pmv2/programs/service", () => ({
  pmv2ProgramService: setup,
  Pmv2ProgramServiceError: class extends Error {},
}));
const schedule = vi.hoisted(() => ({ runForDate: vi.fn() }));
const supply = vi.hoisted(() => ({
  submitAndReceive: vi.fn(),
  issueReadyRequirementToSelf: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: storage.getDb }));
vi.mock("../_core/db", () => ({}));
vi.mock("../pmv2/scheduler/service", () => ({
  pmv2SchedulerService: schedule,
}));
vi.mock("../pmv2/technician/execution-service", () => ({
  pmv2TechnicianExecutionService: technician,
}));
vi.mock("../pmv2/technician/read-service", () => ({}));
vi.mock("../pmv2/materials/request-service", () => ({}));
vi.mock("../pmv2/materials/team-issue-handoff-service", () => ({
  pmv2TeamIssueHandoffService: supply,
}));
vi.mock("../pmv2/materials/technician-self-service", () => ({
  pmv2TechnicianMaterialSelfService: supply,
}));
vi.mock("../pmv2/materials/technician-attention-service", () => ({}));
vi.mock("../pmv2/tracking/timeline-service", () => ({}));
vi.mock("../pmv2/tickets/handoff-service", () => ({}));
vi.mock("../services/translation/localizedMasterData", () => ({}));

const service = {
  create: vi.fn(),
  addItem: vi.fn(),
  updatePlan: vi.fn(),
  updateItem: vi.fn(),
  activate: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
  deletePlan: vi.fn(),
  disableItem: vi.fn(),
};
const app = router({
  pmv2: router({
    simplified: createPmv2SimplifiedRouter({
      enabled: () => true,
      db: async () => {
        throw Error("No live database");
      },
      service: service as unknown as SimplifiedSetupService,
    }),
    technician: pmv2TechnicianRouter,
    scheduler: pmv2SchedulerRouter,
    programs: pmv2ProgramsRouter,
    monitoring: pmv2MonitoringRouter,
    organization: pmv2OrganizationRouter,
    checklists: pmv2ChecklistsRouter,
  }),
});
const actor = { id: 35, role: "technician" as const, isActive: 1 };
function caller(role = "technician") {
  const user = { ...actor, role };
  return app.createCaller({
    user,
    authenticatedUser: user,
    req: { headers: {} },
    res: {},
  } as unknown as TrpcContext).pmv2;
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
  const all = storage.execute.mock.calls.map(([statement]) => event(statement));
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
  })("pmv2." + name, actor)!;
  attempt.capture?.(input);
  attempt.finish({ ok: true, data });
  attempt.finish({ ok: false });
  expect(entry.mock.calls.length + warn.mock.calls.length).toBe(1);
  return entry.mock.calls[0]?.[0];
}
const date = "2026-12-15";
const item = { taskId: 66, taskItemId: 77 };
const visit = {
  ...item,
  visitId: 88,
  visitCreated: true,
  joinedVisit: true,
  itemStatus: "in_progress",
};
const issue = {
  completed: true,
  partial: false,
  issuedQuantity: 2.5,
  recipientUserId: 35,
  posted: [{ private: "private ledger data" }],
};
const partial = {
  partial: true,
  completed: false,
  posted: issue.posted,
  message: "private error",
};
const pending = {
  ...partial,
  requiresRelink: true,
  pendingDeliveryNumber: "DLV-2026-00123",
};
const material = {
  ...item,
  route: "team_inventory",
  materialRequestCreated: false,
  routeDecisionActionId: 98,
};
const request = {
  ...material,
  route: "material_request",
  materialRequestCreated: true,
  requestId: 22,
  materialRequestItemId: 29,
};
const run = {
  date,
  createdTasks: 0,
  existingTasks: 0,
  createdTaskItems: 0,
  errors: [],
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
  vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "false");
  storage.getDb.mockResolvedValue({ execute: storage.execute });
  storage.execute.mockResolvedValue([
    { affectedRows: 1, warningStatus: 0 },
    undefined,
  ]);
});
afterEach(async () => {
  await tick();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("PM V2 scheduling through isolated tRPC routers", () => {
  it("distinguishes activation, pause, resume, disabled item and retirement", async () => {
    const work = caller("admin").simplified;
    service.resume.mockResolvedValue({
      occurrences: [{ private: "private details" }, {}],
    });
    service.disableItem.mockResolvedValue({ id: 44 });
    service.deletePlan.mockResolvedValue({
      kind: "retired",
      cancelledFutureTasks: 3,
    });
    const plan = { planId: 30 };
    await work.activate(plan);
    await work.pause(plan);
    await work.resume(plan);
    await work.disableItem({ ...plan, itemId: 44 });
    await work.deletePlan(plan);
    const rows = await events(5);
    expect(rows.map(r => [r.target, r.after])).toEqual([
      [30, { status: "active" }],
      [30, { status: "paused" }],
      [30, { status: "resumed", quantity: 2 }],
      [44, { status: "item_disabled" }],
      [30, { status: "retired", quantity: 3 }],
    ]);
    expect(
      sample("simplified.deletePlan", plan, {
        kind: "deleted",
        cancelledFutureTasks: 0,
      }).after
    ).toEqual({ status: "deleted", quantity: 0 });
  });
  it("does not grant management a new right to delete or attribute a denied target", async () => {
    await expect(
      caller("maintenance_manager").simplified.deletePlan({ planId: 9 })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(service.deletePlan).not.toHaveBeenCalled();
    expect(await events(1)).toMatchObject([
      { outcome: "denied", target: null, ref: null, after: null },
    ]);
  });
  it("separates starting, resuming, saving the result with a pending return and ending one visit", async () => {
    technician.startItem.mockResolvedValue(visit);
    technician.resumeItem.mockResolvedValue({
      ...visit,
      visitCreated: false,
      continuationOfSameTask: true,
    });
    technician.submitBasicResult.mockResolvedValue({
      ...visit,
      itemStatus: "completed",
      taskCompleted: false,
      result: "fixed",
      note: "private note",
      pendingReturnQuantity: 1.5,
    });
    technician.endVisit.mockResolvedValue({
      taskId: 66,
      visitId: 88,
      taskStatus: "waiting_material",
      endedAt: "2026-12-15 12:11:00",
    });
    const work = caller().technician;
    await work.startItem(item);
    await work.resumeItem(item);
    await work.submitBasicResult({
      ...item,
      result: "fixed",
      note: "private note",
    });
    await work.endVisit({ taskId: 66 });
    const rows = await events(4);
    expect(rows.map(r => [r.action, r.target, r.after])).toEqual([
      [
        "pmv2.technician.startItem",
        77,
        { status: "visit_created", visitId: 88 },
      ],
      [
        "pmv2.technician.resumeItem",
        77,
        { status: "visit_joined", visitId: 88 },
      ],
      [
        "pmv2.technician.submitBasicResult",
        77,
        { status: "fixed", visitId: 88, pendingReturnQuantity: 1.5 },
      ],
      ["pmv2.technician.endVisit", 88, { status: "visit_ended" }],
    ]);
    expect(
      sample("technician.startItem", item, {
        ...visit,
        visitCreated: false,
        joinedVisit: false,
      }).after.status
    ).toBe("visit_continued");
  });
  it("records actual self delivery, a request without delivery, a partial issue and a posted document needing relink", async () => {
    const work = caller().technician;
    const command = {
      ...item,
      quantity: 2.5,
      unit: "private unit",
      catalogItemId: 11,
    };
    for (const response of [
      { ...request, receivedFromTeamWarehouse: false, issue: null },
      { ...material, receivedFromTeamWarehouse: true, issue },
      { ...material, receivedFromTeamWarehouse: false, issue: partial },
      { ...material, receivedFromTeamWarehouse: false, issue: pending },
    ]) {
      supply.submitAndReceive.mockResolvedValueOnce(response);
      await work.submitAndReceiveMaterialNeed(command);
    }
    supply.issueReadyRequirementToSelf
      .mockResolvedValueOnce(pending)
      .mockResolvedValueOnce(issue);
    await work.receiveReadyMaterial({ routeDecisionActionId: 98 });
    await work.receiveReadyMaterial({ routeDecisionActionId: 98 });
    const rows = await events(6);
    expect(rows).toMatchObject([
      { target: 77, after: { status: "material_requested" } },
      {
        target: 77,
        after: { status: "material_received", recipientId: 35, quantity: 2.5 },
      },
      { outcome: "not_completed", reason: "PARTIAL", after: null },
      {
        outcome: "not_completed",
        reason: "RELINK_REQUIRED",
        ref: pending.pendingDeliveryNumber,
        after: null,
      },
      {
        target: 98,
        outcome: "not_completed",
        reason: "RELINK_REQUIRED",
        ref: pending.pendingDeliveryNumber,
        after: null,
      },
      {
        target: 98,
        outcome: "success",
        after: { status: "material_received", recipientId: 35, quantity: 2.5 },
      },
    ]);
    expect(supply.submitAndReceive).toHaveBeenCalledTimes(4);
    expect(supply.issueReadyRequirementToSelf).toHaveBeenCalledTimes(2);
  });
  it("separates scheduler scopes, counts and partial errors", async () => {
    const work = caller("owner").scheduler;
    schedule.runForDate
      .mockResolvedValueOnce(run)
      .mockResolvedValueOnce({ ...run, existingTasks: 3 })
      .mockResolvedValueOnce({
        ...run,
        createdTasks: 2,
        createdTaskItems: 5,
        existingTasks: 1,
      })
      .mockResolvedValueOnce({
        ...run,
        createdTasks: 1,
        errors: ["private scheduler error"],
      });
    await work.runForDate({ date });
    for (let i = 0; i < 3; i++) await work.runForDate({ date, programId: 19 });
    const rows = await events(4);
    expect(rows).toMatchObject([
      {
        target: null,
        ref: "PM-RUN-2026-12-15-ALL",
        after: { status: "no_due_work" },
      },
      {
        target: null,
        ref: "PM-RUN-2026-12-15-19",
        after: { status: "existing_only", existingTasks: 3 },
      },
      {
        outcome: "success",
        after: {
          status: "generated",
          createdTasks: 2,
          existingTasks: 1,
          createdTaskItems: 5,
        },
      },
      { outcome: "not_completed", reason: "PARTIAL", after: null },
    ]);
  });
  it("leaves the new writer off by default, even for void results", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", undefined);
    await expect(
      caller("admin").simplified.pause({ planId: 31 })
    ).resolves.toBeUndefined();
    await tick();
    expect(service.pause).toHaveBeenCalledOnce();
    expect(storage.getDb).not.toHaveBeenCalled();
  });
  it("never repeats the technician action following an audit storage failure", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    storage.execute.mockRejectedValueOnce(Error("private write error"));
    technician.startItem.mockResolvedValue(visit);
    await expect(caller().technician.startItem(item)).resolves.toEqual(visit);
    await vi.waitFor(() => expect(storage.execute).toHaveBeenCalledOnce());
    expect(technician.startItem).toHaveBeenCalledOnce();
    expect(JSON.stringify(warn.mock.calls)).not.toContain("private");
  });
});
describe("PM V2 evidence boundaries", () => {
  it("uses only the matching SLA rule, never its label or a guessed identifier", () => {
    for (const { roleKey } of PMV2_SLA_ROLE_CATALOG) {
      const rule = {
        roleKey,
        slaMinutes: 120,
        reminderMinutes: null,
        isActive: false,
      };
      const data = [{ ...rule, configured: true, label: "private role" }];
      const row = sample("monitoring.updateSlaRule", rule, data);
      expect(row).toMatchObject({
        target: null,
        outcome: "success",
        ref: "SLA-" + roleKey.replaceAll("_", "-").toUpperCase(),
        after: { status: "disabled" },
      });
      expect(JSON.stringify(row)).not.toContain("private");
      for (const result of [
        [],
        [...data, ...data],
        [{ ...data[0], slaMinutes: 90 }],
        [{ ...data[0], configured: false }],
      ])
        expect(sample("monitoring.updateSlaRule", rule, result).outcome).toBe(
          "not_completed"
        );
    }
  });
  it("matches team, day and actor on report review and requires a positive reply for clearing", () => {
    const input = { date, teamId: 8, note: "private" };
    const review = {
      id: 201,
      teamId: 8,
      reviewedById: 35,
      reportDate: date,
      note: "private",
    };
    expect(sample("reports.markReviewed", input, review)).toMatchObject({
      target: 201,
      ref: "PM-REVIEW-2026-12-15-8",
      after: { status: "reviewed" },
    });
    expect(sample("reports.clearReview", input, { ok: true })).toMatchObject({
      target: null,
      ref: "PM-REVIEW-2026-12-15-8",
      after: { status: "clear_requested" },
    });
    for (const bad of [
      null,
      { ...review, teamId: 91 },
      { ...review, reviewedById: 62 },
      { ...review, reportDate: "2026-01-01" },
    ])
      expect(sample("reports.markReviewed", input, bad)).toMatchObject({
        outcome: "not_completed",
        target: null,
        after: null,
      });
    expect(sample("reports.clearReview", input, { ok: false }).outcome).toBe(
      "not_completed"
    );
  });
  it("accepts a natural key only for its exact transaction, scope, date and entity", () => {
    const finish = (
      path: string,
      entityType: string,
      referenceNumber?: string,
      entityId?: number
    ) =>
      createTimestampAudit({
        enabled: true,
        policies: { [path]: { category: "transaction", entityType } },
      })
        .begin(path, { actor: { kind: "user", id: 9, role: "admin" } })
        .finish({ outcome: "success", referenceNumber, entityId }).state;
    const key = "PM-RUN-2026-12-15-ALL";
    expect(finish("pmv2.scheduler.runForDate", "pmv2_scheduler_run", key)).toBe(
      "ready"
    );
    for (const bad of [
      undefined,
      "PM-RUN-2026-02-30-ALL",
      "PM-RUN-2026-12-15-0",
      "PM-REVIEW-2026-12-15-2",
      "SLA-TEAM",
    ])
      expect(
        finish("pmv2.scheduler.runForDate", "pmv2_scheduler_run", bad)
      ).toBe("invalid");
    expect(finish("tickets.close", "ticket", key)).toBe("invalid");
    expect(finish("pmv2.scheduler.runForDate", "ticket", key)).toBe("invalid");
    expect(
      finish("pmv2.scheduler.runForDate", "pmv2_scheduler_run", key, 99)
    ).toBe("invalid");
    expect(finish("tickets.close", "ticket", "SLA-TEAM", 123)).toBe("invalid");
    expect(
      finish("pmv2.monitoring.updateSlaRule", "pmv2_sla_rule", "SLA-UNKNOWN")
    ).toBe("invalid");
    expect(
      finish(
        "pmv2.reports.clearReview",
        "pmv2_daily_review",
        "PM-REVIEW-2026-12-15-ALL"
      )
    ).toBe("invalid");
    expect(
      Object.values(bindings).filter(b => b.source === "keyed")
    ).toHaveLength(4);
  });
  it("distinguishes a reactivated membership without changing an account", () => {
    const role = "organization.teams.members.";
    for (const reactivated of [false, true])
      expect(
        sample(role + "add", { teamId: 21, userId: 42 }, { id: 9, reactivated })
      ).toMatchObject({
        type: "pmv2_team_member",
        target: 9,
        after: { status: reactivated ? "member_reactivated" : "member_added" },
      });
    expect(
      sample(role + "deactivate", { id: 9 }, { success: true }).after.status
    ).toBe("member_deactivated");
  });
  it("does not turn requirements into deliveries or linked tickets", () => {
    for (const [result, itemStatus] of [
      ["needs_ticket", "waiting_ticket"],
      ["needs_material", "waiting_material"],
    ]) {
      expect(
        sample("technician.submitDependencyResult", item, {
          ...visit,
          itemStatus,
          result,
          externalIntegrationCreated: false,
        }).after
      ).toEqual({ status: result, visitId: 88 });
    }
    expect(
      sample("technician.submitMaterialNeed", item, material).after.status
    ).toBe("team_inventory");
    expect(
      sample("technician.submitMaterialNeed", item, request).after.status
    ).toBe("material_requested");
    expect(
      sample("technician.submitBasicResult", item, {
        ...visit,
        itemStatus: "completed",
        result: "ok",
        pendingReturnQuantity: 0,
      }).after.status
    ).toBe("ok");
  });
  it("rejects inconsistent records, missing proof, false amounts and invalid dates", () => {
    for (const [name, input, data] of [
      ["scheduler.runForDate", { date: "2026-02-29" }, run],
      ["scheduler.runForDate", { date, programId: -1 }, run],
      ["scheduler.runForDate", { date }, { ...run, createdTasks: -1 }],
      ["simplified.activate", { planId: 3 }, { success: false }],
      ["simplified.disableItem", { itemId: 23 }, { id: 24 }],
      ["technician.startItem", item, { ...visit, taskItemId: 36 }],
      ["technician.endVisit", item, { ...visit, endedAt: null }],
      ["technician.submitBasicResult", item, { ...visit, result: "private" }],
      ["technician.submitMaterialNeed", item, { ...request, requestId: 0 }],
      [
        "technician.receiveReadyMaterial",
        { routeDecisionActionId: 11 },
        { ...issue, posted: [] },
      ],
      [
        "technician.receiveReadyMaterial",
        { routeDecisionActionId: 11 },
        { ...issue, recipientUserId: 12 },
      ],
      [
        "technician.submitAndReceiveMaterialNeed",
        item,
        {
          ...material,
          receivedFromTeamWarehouse: true,
          issue: { ...issue, issuedQuantity: 0 },
        },
      ],
    ] as const)
      expect(sample(name, input, data), name).toMatchObject({
        outcome: "not_completed",
        after: null,
      });
  });
});

describe("PM V2 setup and manual alerts", () => {
  const titles = { titleEn: "private english", titleUr: "private urdu" };
  const plan = {
    title: "private plan",
    ...titles,
    teamId: 51,
    sectionId: 7,
    siteId: 2,
  };
  const task = {
    titleAr: "private item",
    ...titles,
    recurrence: { kind: "daily" as const, startDate: date },
  };
  const sweep = {
    checkedTasks: 1,
    delivered: 5,
    generatedAt: "2026-12-16T08:07:03.054Z",
  };
  it("keeps a draft distinct from activation and relates additions and changes to the correct parent", async () => {
    service.create.mockResolvedValue({ id: 41 });
    service.addItem.mockResolvedValue({ id: 62 });
    service.updateItem.mockResolvedValue({ id: 62 });
    service.updatePlan.mockResolvedValue({ id: 41 });
    const work = caller("maintenance_manager").simplified;
    expect(await work.create(plan)).toEqual({ id: 41 });
    await work.addItem({ ...task, planId: 41 });
    await work.updatePlan({ ...plan, planId: 41 });
    await work.updateItem({ ...task, planId: 41, itemId: 62 });
    const rows = await events(4);
    expect(rows.map(r => [r.type, r.target, r.after])).toEqual([
      ["pmv2_plan", 41, { status: "draft_created" }],
      ["pmv2_plan_item", 62, { status: "item_added", planId: 41 }],
      ["pmv2_plan", 41, { status: "plan_updated" }],
      ["pmv2_plan_item", 62, { status: "item_updated", planId: 41 }],
    ]);
    expect(service.activate).not.toHaveBeenCalled();
  });
  it("does not attribute a mismatched or absent plan or item ID", () => {
    for (const [name, input, data] of [
      ["create", plan, { id: 0 }],
      ["addItem", { planId: -1 }, { id: 62 }],
      ["addItem", { planId: 41 }, { id: NaN }],
      ["updatePlan", { planId: 41 }, { id: 42 }],
      ["updateItem", { planId: 41, itemId: 62 }, { id: 41 }],
      ["updateItem", { itemId: 62 }, { id: 62 }],
    ] as const)
      expect(sample("simplified." + name, input, data)).toMatchObject({
        outcome: "not_completed",
        target: null,
        after: null,
      });
  });
  it("uses the team ID even if a different warehouse was submitted", async () => {
    const teams = caller("admin").organization.teams;
    setup.createTeam.mockResolvedValue({ id: 30 });
    setup.updateTeam.mockResolvedValue({ success: true });
    await teams.create({
      specialtyId: 6,
      code: "private code",
      warehouseId: 98,
    });
    await teams.update({ id: 30, warehouseId: 97, deviceUserId: null });
    const rows = await events(2);
    expect(rows.map(r => [r.target, r.type, r.after])).toEqual([
      [30, "pmv2_team", { status: "team_created" }],
      [30, "pmv2_team", { status: "update_accepted" }],
    ]);
  });
  it("records program creation and distinguishes accepted patches from empty updates", async () => {
    setup.createProgram.mockResolvedValue({ id: 55 });
    setup.updateProgram.mockResolvedValue({ success: true });
    const programs = caller("admin").programs;
    await programs.create({
      teamId: 30,
      checklistId: 22,
      title: "private plan",
    });
    await programs.update({ id: 55 });
    await programs.update({ id: 55, title: null });
    await programs.update({ id: 55, isActive: false });
    const rows = await events(4);
    expect(rows.map(r => [r.target, r.after.status])).toEqual([
      [55, "program_created"],
      [55, "no_update_fields"],
      [55, "update_accepted"],
      [55, "update_accepted"],
    ]);
    expect(rows.every(r => r.type === "pmv2_program")).toBe(true);
  });
  it("does not treat a missing acknowledgement or an unrelated raw property as a change", () => {
    for (const path of ["organization.teams.update", "programs.update"]) {
      for (const data of [{}, { success: false }, { success: 1 }])
        expect(sample(path, { id: 10, isActive: true }, data)).toMatchObject({
          outcome: "not_completed",
          after: null,
        });
      expect(
        sample(path, { id: 10, irrelevant: "private" }, { success: true }).after
      ).toEqual({ status: "no_update_fields" });
    }
  });
  it("distinguishes site, section and asset targets from their program and source IDs", async () => {
    const targets = caller("admin").programs.targets;
    setup.addTarget
      .mockResolvedValueOnce({ id: 90 })
      .mockResolvedValueOnce({ id: 91 })
      .mockResolvedValueOnce({ id: 92 });
    await targets.add({ type: "site", programId: 55, siteId: 1 });
    await targets.add({ type: "section", programId: 55, sectionId: 2 });
    await targets.add({ type: "asset", programId: 55, assetId: 3 });
    const rows = await events(3);
    expect(rows.map(r => [r.target, r.after])).toEqual([
      [90, { status: "site_target_added", programId: 55 }],
      [91, { status: "section_target_added", programId: 55 }],
      [92, { status: "asset_target_added", programId: 55 }],
    ]);
    for (const input of [
      { type: "asset", programId: 55, siteId: 1 },
      { type: "private", programId: 2 },
      { type: "site", siteId: 1 },
    ]) {
      expect(sample("programs.targets.add", input, { id: 90 })).toMatchObject({
        outcome: "not_completed",
        target: null,
        after: null,
      });
    }
  });
  it("accepts several notifications per checked task and also a valid empty sweep", async () => {
    const monitoring = caller("admin").monitoring;
    setup.sweep
      .mockResolvedValueOnce(sweep)
      .mockResolvedValueOnce({ ...sweep, checkedTasks: 0, delivered: 0 });
    expect(await monitoring.runAlertSweep()).toEqual(sweep);
    await monitoring.runAlertSweep();
    const rows = await events(2);
    expect(rows[0]).toMatchObject({
      action: "pmv2.monitoring.runAlertSweep",
      target: null,
      type: "pmv2_alert_sweep",
      ref: "PM-ALERT-2026-12-16-080703054Z",
      after: { status: "alerts_checked", checkedTasks: 1, delivered: 5 },
    });
    expect(rows[1].after).toEqual({
      status: "alerts_checked",
      checkedTasks: 0,
      delivered: 0,
    });
    expect(setup.sweep).toHaveBeenCalledTimes(2);
  });
  it("rejects malformed sweep counts and timestamps without capturing text", () => {
    for (const diff of [
      { delivered: -1 },
      { checkedTasks: 0 },
      { checkedTasks: 1.5 },
      { delivered: Infinity },
      { delivered: undefined },
      { generatedAt: "private" },
      { generatedAt: "2026-02-30T01:02:03.004Z" },
      { generatedAt: "2026-12-15T25:00:00.000Z" },
    ]) {
      const row = sample("monitoring.runAlertSweep", {}, { ...sweep, ...diff });
      expect(row).toMatchObject({
        outcome: "not_completed",
        target: null,
        after: null,
      });
      expect(JSON.stringify(row)).not.toContain("private");
    }
  });
  it("prevents cross-use of the sweep reference and counter fields", () => {
    const finish = (
      path: string,
      entityType: string,
      referenceNumber: string,
      entityId?: number
    ) => {
      const after = { status: "alerts_checked", checkedTasks: 2, delivered: 3 };
      return createTimestampAudit({
        enabled: true,
        policies: {
          [path]: {
            category: "transaction",
            entityType,
            statuses: [after.status],
          },
        },
      })
        .begin(path, { actor: { kind: "user", id: 9, role: "admin" } })
        .finish({ outcome: "success", referenceNumber, entityId, after }).state;
    };
    const code = "PM-ALERT-2026-12-16-080703054Z";
    const path = "pmv2.monitoring.runAlertSweep";
    expect(finish(path, "pmv2_alert_sweep", code)).toBe("ready");
    expect(finish(path, "pmv2_alert_sweep", code, 3)).toBe("invalid");
    expect(finish(path, "pmv2_scheduler_run", code)).toBe("invalid");
    expect(finish(path, "pmv2_alert_sweep", "PM-RUN-2026-12-16-ALL")).toBe(
      "invalid"
    );
    expect(finish("tickets.close", "ticket", code, 3)).toBe("invalid");
  });
  it("keeps the existing role gate and preserves sweep errors without a second call", async () => {
    await expect(caller().monitoring.runAlertSweep()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(setup.sweep).not.toHaveBeenCalled();
    setup.sweep.mockRejectedValue(new Error("private failure"));
    await expect(caller("admin").monitoring.runAlertSweep()).rejects.toThrow(
      "private failure"
    );
    expect(setup.sweep).toHaveBeenCalledTimes(1);
    expect(await events(2)).toMatchObject([
      { outcome: "denied", target: null, after: null, ref: null },
      { outcome: "failure", target: null, after: null, ref: null },
    ]);
  });
  it("keeps setup functional with audit off", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "false");
    service.create.mockResolvedValue({ id: 41 });
    expect(await caller("admin").simplified.create(plan)).toEqual({ id: 41 });
    await tick();
    expect(storage.getDb).not.toHaveBeenCalled();
    expect(storage.execute).not.toHaveBeenCalled();
  });
});

describe("PM V2 specialties and checklists", () => {
  it("uses the returned specialty ID, never the manager, and recognizes a cleared manager", async () => {
    const api = caller("maintenance_manager").organization.specialties;
    setup.createSpecialty.mockResolvedValue({ id: 71 });
    setup.updateSpecialty.mockResolvedValue({ success: true });
    await api.create({
      code: "private code",
      name: "private name",
      nameEn: "private EN",
      nameUr: "private UR",
      managerUserId: 93,
    });
    await api.update({ id: 71, managerUserId: null });
    const rows = await events(2);
    expect(rows.map(r => [r.type, r.target, r.after])).toEqual([
      ["pmv2_specialty", 71, { status: "specialty_created" }],
      ["pmv2_specialty", 71, { status: "update_accepted" }],
    ]);
  });

  it("records the checklist ID and distinguishes an empty request from a clear or deactivation", async () => {
    const api = caller("admin").checklists;
    lists.createChecklist.mockResolvedValue({ id: 21 });
    lists.updateChecklist.mockResolvedValue({ success: true });
    await api.create({ name: "private list", description: "private details" });
    await api.update({ id: 21 });
    await api.update({ id: 21, description: null });
    await api.update({ id: 21, isActive: false });
    const rows = await events(4);
    expect(rows.map(r => [r.target, r.after.status])).toEqual([
      [21, "checklist_created"],
      [21, "no_update_fields"],
      [21, "update_accepted"],
      [21, "update_accepted"],
    ]);
    expect(rows.every(row => row.type === "pmv2_checklist")).toBe(true);
  });

  it("records the parent only on item creation and discards extra raw fields on update", async () => {
    const api = caller("admin").checklists.items;
    lists.createItem.mockResolvedValue({ id: 44 });
    lists.updateItem.mockResolvedValue({ success: true });
    await api.create({
      checklistId: 21,
      title: "private task",
      frequency: "daily",
      sortOrder: 0,
    });
    const untrusted = { id: 44, checklistId: 999, unrelated: "private" };
    await api.update(untrusted);
    await api.update({ id: 44, isRequired: false });
    await api.update({ id: 44, sortOrder: 0 });
    await api.update({ id: 44, scheduleConfigJson: "private schedule" });
    expect(lists.updateItem.mock.calls[0]?.[0]).toEqual({ id: 44 });
    const rows = await events(5);
    expect(
      rows.every(r => r.type === "pmv2_checklist_item" && r.target === 44)
    ).toBe(true);
    expect(rows.map(r => r.after)).toEqual([
      { status: "checklist_item_created", checklistId: 21 },
      { status: "no_update_fields" },
      { status: "update_accepted" },
      { status: "update_accepted" },
      { status: "update_accepted" },
    ]);
  });

  it("never substitutes an input, a manager or a parent for missing creation evidence", () => {
    for (const name of [
      "organization.specialties.create",
      "checklists.create",
      "checklists.items.create",
    ]) {
      for (const id of [
        undefined,
        0,
        -1,
        2.5,
        "3",
        Number.MAX_SAFE_INTEGER + 1,
      ]) {
        expect(
          sample(name, { id: 77, checklistId: 21, managerUserId: 93 }, { id })
        ).toMatchObject({
          outcome: "not_completed",
          target: null,
          after: null,
        });
      }
    }
    for (const checklistId of [0, undefined, -1, "21"]) {
      expect(
        sample("checklists.items.create", { checklistId }, { id: 44 })
      ).toMatchObject({ outcome: "not_completed", target: null, after: null });
    }
  });

  it("requires explicit acknowledgement and the requested ID for each update", () => {
    for (const name of [
      "organization.specialties.update",
      "checklists.update",
      "checklists.items.update",
    ]) {
      for (const data of [{}, { success: 1 }, { success: false }]) {
        expect(sample(name, { id: 44, isActive: false }, data)).toMatchObject({
          outcome: "not_completed",
          after: null,
        });
      }
      expect(sample(name, { id: 0 }, { id: 77, success: true })).toMatchObject({
        outcome: "not_completed",
        target: null,
        after: null,
      });
      expect(
        sample(name, { id: 44, isActive: false }, { id: 77, success: true })
      ).toMatchObject({ target: 44, after: { status: "update_accepted" } });
    }
  });

  it("allows a parent ID in the creation snapshot only and requires it for success", () => {
    const finish = (name: string, checklistId?: number, extra = false) => {
      const status = "checklist_item_created";
      const path = "pmv2.checklists.items." + name;
      const after = {
        status,
        checklistId,
        ...(extra ? { title: "private" } : {}),
      };
      return createTimestampAudit({
        enabled: true,
        policies: {
          [path]: {
            category: "transaction",
            entityType: "pmv2_checklist_item",
            statuses: [status],
          },
        },
      })
        .begin(path, { actor: { kind: "user", id: 35, role: "admin" } })
        .finish({
          outcome: "success",
          entityId: 44,
          after: checklistId === undefined ? undefined : after,
        }).state;
    };
    expect(finish("create", 21)).toBe("ready");
    expect(finish("create", 0)).toBe("invalid");
    expect(finish("create")).toBe("invalid");
    expect(finish("create", 21, true)).toBe("invalid");
    expect(finish("update", 21)).toBe("invalid");
  });

  it("keeps the role guard for all six calls, without inventing a denied target", async () => {
    const api = caller();
    for (const request of [
      () => api.organization.specialties.create({ code: "A", name: "private" }),
      () => api.organization.specialties.update({ id: 71, isActive: false }),
      () => api.checklists.create({ name: "private" }),
      () => api.checklists.update({ id: 21, isActive: false }),
      () =>
        api.checklists.items.create({
          checklistId: 21,
          title: "private",
          frequency: "daily",
        }),
      () => api.checklists.items.update({ id: 44, isRequired: false }),
    ])
      await expect(request()).rejects.toMatchObject({ code: "FORBIDDEN" });
    for (const fn of [
      setup.createSpecialty,
      setup.updateSpecialty,
      lists.createChecklist,
      lists.updateChecklist,
      lists.createItem,
      lists.updateItem,
    ])
      expect(fn).not.toHaveBeenCalled();
    for (const row of await events(6))
      expect(row).toMatchObject({
        outcome: "denied",
        target: null,
        ref: null,
        after: null,
      });
  });

  it("keeps a service failure separate from success and never retries the edit", async () => {
    lists.updateItem.mockRejectedValue(new Error("private service error"));
    await expect(
      caller("admin").checklists.items.update({ id: 44, title: "private" })
    ).rejects.toThrow("private service error");
    expect(lists.updateItem).toHaveBeenCalledOnce();
    expect(await events(1)).toMatchObject([
      { outcome: "failure", target: null, ref: null, after: null },
    ]);
  });

  it("does not treat translation preview as item creation or modification", async () => {
    lists.preview.mockResolvedValue({ en: "private EN", ur: "private UR" });
    await caller("admin").checklists.items.translateTitle({ title: "private" });
    await tick();
    expect(lists.preview).toHaveBeenCalledOnce();
    expect(storage.execute).not.toHaveBeenCalled();
    expect(bindings).not.toHaveProperty([
      "pmv2.checklists.items.translateTitle",
    ]);
  });

  it("does not use audit storage by default", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", undefined);
    lists.createItem.mockResolvedValue({ id: 44 });
    await expect(
      caller("admin").checklists.items.create({
        checklistId: 21,
        title: "private",
        frequency: "daily",
      })
    ).resolves.toEqual({ id: 44 });
    await tick();
    expect(lists.createItem).toHaveBeenCalledOnce();
    expect(storage.getDb).not.toHaveBeenCalled();
  });
});
