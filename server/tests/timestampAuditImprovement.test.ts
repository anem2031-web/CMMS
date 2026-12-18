import { setImmediate as tick } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { router } from "../_core/trpc";
import type { TrpcContext } from "../_core/context";
import { createTransactionObserver } from "../services/timestamp-audit/observer";
import { createTimestampAudit } from "../services/timestamp-audit/service";
const storage = vi.hoisted(() => ({ getDb: vi.fn(), execute: vi.fn() }));

import { TRPCError } from "@trpc/server";
import { improvementIdeasRouter } from "../routers/improvement-ideas/improvement-ideas.router";
const db = vi.hoisted(() => ({
  withTransaction: vi.fn(),
  getOperationalManagerUsers: vi.fn(),
  createAuditLog: vi.fn(),
  createNotification: vi.fn(),
  getTicketById: vi.fn(),
  getPurchaseOrderById: vi.fn(),
}));
const ideas = vi.hoisted(() => ({
  getNextImprovementIdeaNumber: vi.fn(),
  createImprovementIdea: vi.fn(),
  getImprovementIdeaById: vi.fn(),
  classifyImprovementIdea: vi.fn(),
  saveImprovementCostStudy: vi.fn(),
  saveImprovementPlan: vi.fn(),
  decideImprovementIdea: vi.fn(),
  linkIdeaToTicket: vi.fn(),
  linkIdeaToPurchaseOrder: vi.fn(),
  completeImprovementIdea: vi.fn(),
  deleteImprovementIdea: vi.fn(),
}));
const ops = vi.hoisted(() => ({
  summary: vi.fn(),
  purchase: vi.fn(),
  ticket: vi.fn(),
  location: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: storage.getDb }));
vi.mock("../_core/db", () => db);
vi.mock("../services/improvement-ideas/improvementIdeas", () => ideas);
vi.mock("../services/improvement-ideas/execution", () => ({
  validateIdeaLocation: ops.location,
  improvementExecutionSummary: ops.summary,
}));
vi.mock("../routers/tickets/tickets.access", () => ({
  assertTicketReadable: ops.ticket,
}));
vi.mock("../_core/authz/guard", () => ({
  assertCanViewPurchaseOrder: ops.purchase,
}));
vi.mock("../services/translation/translation", () => ({
  detectLanguage: async () => "ar",
}));

const tx = { execute: vi.fn() };
const app = router({ improvementIdeas: improvementIdeasRouter });
const actor = { id: 27, role: "maintenance_manager" as const, isActive: 1 };
const idea = {
  id: 85,
  title: "private",
  status: "new",
  requestNumber: "IMP-2026-00085",
  submittedById: 19,
};
function caller(role: string = actor.role) {
  const user = { ...actor, role };
  return app.createCaller({
    user,
    authenticatedUser: user,
    req: { headers: {} },
    res: {},
  } as unknown as TrpcContext).improvementIdeas;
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
  db.withTransaction.mockImplementation(work => work(tx));
  db.getOperationalManagerUsers.mockResolvedValue([{ id: 68 }]);
  db.getTicketById.mockResolvedValue({ id: 71 });
  db.getPurchaseOrderById.mockResolvedValue({ id: 72 });
  ideas.getNextImprovementIdeaNumber.mockResolvedValue("IMP-2026-00085");
  ideas.createImprovementIdea.mockResolvedValue(85);
  ideas.getImprovementIdeaById.mockResolvedValue(idea);
});
afterEach(async () => {
  await tick();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const createInput = {
  title: "private",
  description: "private",
  category: "private",
  expectedBenefit: "private",
  currentSituation: "private",
  targetOutcome: "private",
  successMetric: "private",
  siteId: 7,
  sectionId: 3,
};
const classifyInput = {
  id: 85,
  category: "private",
  groupCategory: "private",
  priority: "medium",
};

describe("improvement center timestamp boundaries", () => {
  it("takes both creation identifiers from the response, preserving notifications and audit", async () => {
    const result = await caller("warehouse").create(createInput);
    expect(result).toEqual({ id: 85, requestNumber: idea.requestNumber });
    expect(ops.location).toHaveBeenCalledOnce();
    expect(db.createAuditLog).toHaveBeenCalledOnce();
    expect(db.createNotification).toHaveBeenCalledOnce();
    expect(await events(1)).toEqual([
      {
        action: "improvementIdeas.create",
        type: "improvement_idea",
        outcome: "success",
        target: 85,
        ref: idea.requestNumber,
        reason: null,
        after: { status: "created" },
      },
    ]);
    expect(
      sample(
        "improvementIdeas.create",
        { id: 9, requestNumber: "private" },
        result
      ).target
    ).toBe(85);
  });
  it("accepts void classification, study and planning without copying financial or personal fields", async () => {
    const api = caller();
    await api.classify(classifyInput);
    ideas.getImprovementIdeaById.mockResolvedValue({
      ...idea,
      status: "classified",
    });
    await api.saveCostStudy({
      id: 85,
      estimatedMaterialsCost: 775.43,
      estimatedLaborCost: 10,
      estimatedServicesCost: 0,
      costStudyNotes: "private",
    });
    ideas.getImprovementIdeaById.mockResolvedValue({
      ...idea,
      status: "approved",
    });
    await api.savePlan({
      id: 85,
      implementationOwner: "private",
      implementationDueDate: "2026-12-30",
      implementationProgress: 0,
      implementationNotes: "private",
    });
    expect((await events(3)).map(e => [e.target, e.after])).toEqual([
      [85, { status: "classification_accepted" }],
      [85, { status: "cost_study_accepted" }],
      [85, { status: "plan_accepted" }],
    ]);
    expect(db.createAuditLog).toHaveBeenCalledTimes(3);
  });
  it("distinguishes the three decisions from the outcome of the call", async () => {
    const api = caller("senior_management");
    ideas.getImprovementIdeaById.mockResolvedValue({
      ...idea,
      status: "classified",
    });
    const decisions = ["approved", "postponed", "cancelled"] as const;
    for (const decision of decisions)
      await api.decide({
        id: 85,
        decision,
        decisionNotes: "private",
        cancelReason: "private",
        postponedUntil: decision === "postponed" ? "2026-12-31" : undefined,
      });
    expect((await events(3)).map(e => [e.outcome, e.target, e.after])).toEqual(
      decisions.map(decision => [
        "success",
        85,
        { status: "decision_accepted", decision },
      ])
    );
    expect(ideas.decideImprovementIdea).toHaveBeenCalledTimes(3);
    expect(db.createNotification).toHaveBeenCalledTimes(4);
  });
  it("does not record an approval without a required study, a date-free postponement or an unauthorized decision", async () => {
    ideas.getImprovementIdeaById.mockResolvedValue({
      ...idea,
      status: "classified",
      costStudyRequired: 1,
    });
    const api = caller("senior_management");
    await expect(
      api.decide({ id: 85, decision: "approved" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      api.decide({ id: 85, decision: "postponed" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      caller().decide({ id: 85, decision: "approved" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(ideas.decideImprovementIdea).not.toHaveBeenCalled();
    expect((await events(3)).map(e => [e.reason, e.target, e.after])).toEqual([
      ["BAD_REQUEST", null, null],
      ["BAD_REQUEST", null, null],
      ["FORBIDDEN", null, null],
    ]);
  });
  it("keeps document ids separate from the legacy idea and honors document access checks", async () => {
    const api = caller();
    ideas.getImprovementIdeaById.mockResolvedValue({
      ...idea,
      status: "approved",
    });
    await api.linkToTicket({ id: 85, ticketId: 71 });
    await api.linkToPurchaseOrder({ id: 85, purchaseOrderId: 72 });
    ops.purchase.mockRejectedValueOnce(new TRPCError({ code: "FORBIDDEN" }));
    await expect(
      api.linkToPurchaseOrder({ id: 85, purchaseOrderId: 72 })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    ideas.getImprovementIdeaById.mockResolvedValue({
      ...idea,
      status: "approved",
      executionTrackingVersion: 1,
    });
    await expect(
      api.linkToTicket({ id: 85, ticketId: 71 })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(ops.ticket).toHaveBeenCalledOnce();
    expect(ops.purchase).toHaveBeenCalledTimes(2);
    expect(ideas.linkIdeaToPurchaseOrder).toHaveBeenCalledOnce();
    expect(ideas.linkIdeaToTicket).toHaveBeenCalledOnce();
    expect((await events(4)).map(e => [e.outcome, e.target, e.after])).toEqual([
      ["success", 85, { status: "ticket_link_accepted", ticketId: 71 }],
      [
        "success",
        85,
        { status: "purchase_link_accepted", purchaseOrderId: 72 },
      ],
      ["denied", null, null],
      ["failure", null, null],
    ]);
  });
  it("respects execution and cost checks, including locked state and final audit", async () => {
    const api = caller();
    const active = {
      ...idea,
      status: "in_progress",
      executionTrackingVersion: 1,
    };
    ideas.getImprovementIdeaById.mockResolvedValue(active);
    tx.execute
      .mockResolvedValueOnce([[{ ...idea, status: "completed" }]])
      .mockResolvedValue([[active]]);
    ops.summary
      .mockResolvedValueOnce({ complete: false, executionDone: true })
      .mockResolvedValue({
        complete: true,
        executionDone: true,
        total: 125.77,
        lines: [],
      });
    await expect(api.complete({ id: 85 })).rejects.toMatchObject({
      code: "CONFLICT",
    });
    await expect(api.complete({ id: 85 })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await api.complete({
      id: 85,
      resultNotes: "private",
      resultRating: "partial",
    });
    expect(ideas.completeImprovementIdea).toHaveBeenCalledWith(
      85,
      expect.objectContaining({ actualCost: 125.77 }),
      tx
    );
    expect(tx.execute).toHaveBeenCalledTimes(4);
    expect((await events(3)).map(e => [e.reason, e.after])).toEqual([
      ["CONFLICT", null],
      ["BAD_REQUEST", null],
      [null, { status: "completion_accepted" }],
    ]);
  });
  it("honors creator and linked-document deletion checks", async () => {
    const api = caller("warehouse");
    await expect(api.delete({ id: 85 })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    ideas.getImprovementIdeaById.mockResolvedValue({
      ...idea,
      executionTrackingVersion: 1,
      linkedPurchaseOrderId: 72,
    });
    await expect(caller("owner").delete({ id: 85 })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    ideas.getImprovementIdeaById.mockResolvedValue({
      ...idea,
      submittedById: actor.id,
    });
    await api.delete({ id: 85 });
    expect(ideas.deleteImprovementIdea).toHaveBeenCalledOnce();
    expect((await events(3)).map(e => [e.outcome, e.target, e.after])).toEqual([
      ["denied", null, null],
      ["failure", null, null],
      ["success", 85, { status: "delete_accepted" }],
    ]);
  });
  it("does not infer success from malformed identifiers, unrelated decisions, or unexpected return values", () => {
    const getter = vi.fn(() => "approved");
    const input = Object.defineProperty({ id: 85 }, "decision", {
      get: getter,
    });
    for (const [path, args, data] of [
      ["create", { id: 85 }, { id: null, requestNumber: idea.requestNumber }],
      ["create", {}, { id: 85, requestNumber: "PR-2026-00085" }],
      ["create", {}, { id: 85, requestNumber: "IMP-2026-private" }],
      ["decide", input, undefined],
      ["decide", { id: 85, decision: "private" }, undefined],
      ["linkToTicket", { id: 85, purchaseOrderId: 44 }, undefined],
      ["linkToPurchaseOrder", { id: 85, purchaseOrderId: -1 }, undefined],
      ["complete", { id: 85 }, { success: true }],
      ["delete", { id: 0 }, undefined],
    ] as const)
      expect(sample("improvementIdeas." + path, args, data)).toMatchObject({
        outcome: "not_completed",
        reason: "INCOMPLETE",
        ref: null,
        target: null,
        after: null,
      });
    expect(getter).not.toHaveBeenCalled();
    expect(
      sample("improvementIdeas.savePlan", { id: 85 }, { success: false }).reason
    ).toBe("DECLINED");
  });
  it("enforces idea-only references and exact payloads at the final writer boundary", () => {
    const finish = (
      action: string,
      status: string,
      extra: Record<string, unknown>,
      entityType = "improvement_idea"
    ) => {
      const name = "improvementIdeas." + action;
      return createTimestampAudit({
        enabled: true,
        policies: {
          [name]: {
            category: "transaction",
            entityType,
            statuses: [status],
            reasons: ["INCOMPLETE"],
          },
        },
      })
        .begin(name, { actor: { kind: "user", role: "admin", id: 27 } })
        .finish({
          outcome: "success",
          entityId: 85,
          after: { status },
          ...extra,
        }).state;
    };
    const ref = { referenceNumber: idea.requestNumber };
    expect(finish("create", "created", ref)).toBe("ready");
    expect(finish("create", "created", ref, "ticket")).toBe("invalid");
    expect(finish("create", "created", {})).toBe("invalid");
    expect(
      finish("create", "created", { referenceNumber: "PR-2026-00085" })
    ).toBe("invalid");
    for (const extra of [
      ref,
      { before: { status: "delete_accepted" } },
      { after: undefined },
      { entityId: undefined },
      { after: { status: "delete_accepted", notes: "private" } },
      { outcome: "not_completed", reasonCode: "INCOMPLETE", after: undefined },
    ])
      expect(finish("delete", "delete_accepted", extra)).toBe("invalid");
    expect(
      finish("decide", "decision_accepted", {
        after: { status: "decision_accepted", decision: "other" },
      })
    ).toBe("invalid");
    expect(
      finish("linkToTicket", "ticket_link_accepted", {
        after: { status: "ticket_link_accepted", purchaseOrderId: 5 },
      })
    ).toBe("invalid");
  });
  it("skips reads and disabled recording and never retries a business action on writer failure", async () => {
    const api = caller();
    ideas.getImprovementIdeaById.mockResolvedValue({
      ...idea,
      submittedById: actor.id,
    });
    await api.getById({ id: 85 });
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "false");
    await api.classify(classifyInput);
    await tick();
    expect(storage.getDb).not.toHaveBeenCalled();
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    storage.execute.mockRejectedValueOnce(Error("private"));
    await expect(api.create(createInput)).resolves.toEqual({
      id: 85,
      requestNumber: idea.requestNumber,
    });
    await events(1);
    expect(ideas.createImprovementIdea).toHaveBeenCalledOnce();
    expect(ideas.classifyImprovementIdea).toHaveBeenCalledOnce();
  });
});
