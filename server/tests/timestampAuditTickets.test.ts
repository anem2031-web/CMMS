import { setImmediate as tick } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { router } from "../_core/trpc";
import type { TrpcContext } from "../_core/context";
import { ticketsClosureRouter } from "../routers/tickets/tickets.closure";
import { createTransactionObserver } from "../services/timestamp-audit/observer";
import { bindings } from "../services/timestamp-audit/bindings";
import { MAINTENANCE_INSPECTION_WORKFLOW_STATUS as inspection } from "../../shared/roles";

const port = vi.hoisted(() => ({ execute: vi.fn(), getDb: vi.fn() }));
const db = vi.hoisted(() => ({
  getTicketById: vi.fn(),
  getTicketTasks: vi.fn(),
  getTicketItems: vi.fn(),
  getSubTicketsByParent: vi.fn(),
  getTicketDepartments: vi.fn(),
  withTransaction: vi.fn(),
  updateTicket: vi.fn(),
  syncSingleTicketItem: vi.fn(),
  addTicketStatusHistory: vi.fn(),
  createAuditLog: vi.fn(),
  createNotification: vi.fn(),
  getTicketWorkflowManagerUsers: vi.fn(),
  createTicketConfirmation: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: port.getDb }));
vi.mock("../_core/db", () => db);
vi.mock("../pmv2/tickets/closure-sync-service", () => ({
  pmv2TicketClosureSyncService: { syncClosedTicketWithDb: vi.fn() },
}));
vi.mock("../services/translation/translation", () => ({
  detectLanguage: vi.fn(),
}));
vi.mock("../services/translation/translationEngine", () => ({
  queueTranslation: vi.fn(),
}));
vi.mock("../routers/_shared/router-helpers", () => ({
  notifyTicketSupervisor: vi.fn(),
}));
vi.mock("../routers/purchase/ticket-purchase-workflow", () => ({
  assertPathBMaterialsDeliveredToTechnician: vi.fn(),
}));

const dialect = new MySqlDialect();
function decode(statement: SQL) {
  const { sql, params } = dialect.sqlToQuery(statement);
  const match = /INSERT INTO timestamp_audit_events\s*\(([^)]+)\)/.exec(sql);
  if (!match) throw Error("Unexpected database call");
  return Object.fromEntries(
    match[1]!.split(",").map((name, i) => [name.trim(), params[i]])
  );
}
const actor = { id: 20, role: "admin" as const, isActive: 1 };
const app = router({ tickets: ticketsClosureRouter });
function caller(id = 20, role = "admin") {
  const user = { ...actor, id, role };
  return app.createCaller({
    user,
    authenticatedUser: user,
    req: { headers: {} },
    res: {},
  } as unknown as TrpcContext).tickets;
}
const confirmation = {
  id: 31,
  note: "private confirmation",
  photoUrls: ["private-file"],
};
function rows() {
  return port.execute.mock.calls.map(([q]) => decode(q));
}
describe("ticket closure via the original tRPC procedures and isolated storage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "false");
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
    port.getDb.mockResolvedValue({ execute: port.execute });
    port.execute.mockResolvedValue([
      { affectedRows: 1, warningStatus: 0 },
      undefined,
    ]);
    db.withTransaction.mockImplementation(async work => work({}));
    for (const lookup of [
      db.getTicketTasks,
      db.getTicketItems,
      db.getTicketDepartments,
      db.getTicketWorkflowManagerUsers,
    ])
      lookup.mockResolvedValue([]);
    db.getTicketById.mockResolvedValue({
      id: 31,
      status: "closed",
      reportedById: 14,
    });
  });
  afterEach(async () => {
    await tick();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });
  it("separates closing a child, closing its parent and confirming completion", async () => {
    const child = {
      id: 32,
      parentTicketId: 31,
      workflowModel: "sub_ticket",
      status: "ready_for_closure",
      maintenancePath: "B",
      repairNotes: "private repair",
    };
    const parent = {
      id: 31,
      workflowModel: "department_tasks",
      status: "department_planning",
      reportedById: 14,
    };
    db.getTicketById.mockResolvedValueOnce(child).mockResolvedValueOnce(parent);
    db.getSubTicketsByParent.mockResolvedValue([
      { ...child, status: "closed" },
    ]);
    // The existing closure guard verifies a completed team assignment.
    port.getDb.mockResolvedValueOnce({
      execute: vi.fn().mockResolvedValue([[{ id: 22, stage: "closed" }]]),
    });
    expect(await caller().close({ id: 32 })).toEqual({ success: true });
    expect(await caller().closeParentTicket({ id: 31 })).toEqual({
      success: true,
      subTicketCount: 1,
    });
    expect(
      await caller(14, "supervisor").confirmCompletion(confirmation)
    ).toEqual({ success: true });
    await vi.waitFor(() => expect(rows()).toHaveLength(3));
    expect(rows()).toMatchObject([
      {
        actionCode: "tickets.close",
        userId: 20,
        entityId: 32,
        outcome: "success",
        afterJson: '{"status":"closed"}',
      },
      {
        actionCode: "tickets.closeParentTicket",
        userId: 20,
        entityId: 31,
        outcome: "success",
        afterJson: '{"status":"closed"}',
      },
      {
        actionCode: "tickets.confirmCompletion",
        userId: 14,
        entityId: 31,
        outcome: "success",
        afterJson: '{"status":"requester_confirmed"}',
      },
    ]);
    expect(db.updateTicket).toHaveBeenCalledTimes(3);
    expect(db.createAuditLog).toHaveBeenCalledTimes(3);
    expect(db.createTicketConfirmation).toHaveBeenCalledOnce();
    expect(JSON.stringify(rows())).not.toContain("private");
  });
  it("keeps the parent open with an unfinished child", async () => {
    db.getTicketById.mockResolvedValueOnce({
      id: 31,
      workflowModel: "department_tasks",
      status: "department_planning",
    });
    db.getSubTicketsByParent.mockResolvedValue([
      { id: 32, status: "in_progress" },
    ]);
    await expect(caller().closeParentTicket({ id: 31 })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(db.updateTicket).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(rows()).toHaveLength(1));
    expect(rows()[0]).toMatchObject({
      actionCode: "tickets.closeParentTicket",
      entityId: null,
      outcome: "failure",
      reasonCode: "BAD_REQUEST",
      afterJson: null,
    });
  });
  it("keeps a different user from confirming and rejects invalid inputs without recording their claims", async () => {
    await expect(
      caller(99, "supervisor").confirmCompletion(confirmation)
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      caller().confirmCompletion({ ...confirmation, note: "" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await vi.waitFor(() => expect(rows()).toHaveLength(2));
    expect(rows()).toMatchObject([
      { outcome: "denied", entityId: null, reasonCode: "FORBIDDEN" },
      { outcome: "failure", entityId: null, reasonCode: "BAD_REQUEST" },
    ]);
    expect(db.createTicketConfirmation).not.toHaveBeenCalled();
    expect(db.updateTicket).not.toHaveBeenCalled();
  });
  it("does not contact the new writer by default and preserves the original log", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", undefined);
    expect(
      await caller(14, "supervisor").confirmCompletion(confirmation)
    ).toEqual({ success: true });
    await tick();
    expect(port.getDb).not.toHaveBeenCalled();
    expect(db.createAuditLog).toHaveBeenCalledOnce();
    expect(db.createTicketConfirmation).toHaveBeenCalledOnce();
  });
  it("never retries business code on audit storage failure", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    port.execute.mockRejectedValueOnce(new Error("private SQL"));
    await expect(
      caller(14, "supervisor").confirmCompletion(confirmation)
    ).resolves.toEqual({ success: true });
    await vi.waitFor(() => expect(port.execute).toHaveBeenCalledOnce());
    expect(db.createTicketConfirmation).toHaveBeenCalledOnce();
    expect(db.createAuditLog).toHaveBeenCalledOnce();
    expect(JSON.stringify(warn.mock.calls)).not.toContain("private");
  });
});

function record(name: string, input: unknown, data: unknown) {
  const save = vi.fn();
  const warn = vi.fn();
  const attempt = createTransactionObserver({
    warn,
    enqueue(entry) {
      void entry.appendTo({
        async execute(q) {
          save(decode(q));
        },
      });
    },
  })("tickets." + name, actor)!;
  attempt.capture?.(input);
  attempt.finish({ ok: true, data });
  attempt.finish({ ok: false });
  expect(save.mock.calls.length + warn.mock.calls.length).toBe(1);
  return { row: save.mock.calls[0]?.[0], warning: warn.mock.calls[0]?.[0] };
}
describe("reviewed ticket targets", () => {
  it("maps all 41 names to an independent target even with conflicting IDs", () => {
    const groups: [string, string, number][] = [
      [
        "approve approveWork assign close closeBySupervisor closeParentTicket completeRepair completeWithParts confirmCompletion delete finalClose inspectTicket markReadyForClosure markRepaired markVerified requestPurchase reviewInspection startRepair submitForTriage transferItTicket triage triageMulti triageTicket update",
        "ticket",
        31,
      ],
      [
        "claimItTicket handoverItTicket recordItExecutionOutcome routeGeneralTicketToIt startItExecution submitItPurchaseNeed",
        "ticket",
        32,
      ],
      [
        "approveWorkForItem closeTicketItem completeRepairForItem startRepairForItem",
        "ticket_item",
        33,
      ],
      ["assignDepartmentTask", "ticket_task", 34],
      ["createDepartmentTask", "ticket_task", 44],
      ["returnItPurchaseNeed", "it_purchase_need", 31],
      ["requestItMaterials", "ticket_team_assignment", 45],
      ["create createTicket", "ticket", 41],
      ["promoteDepartmentTask", "ticket", 42],
    ];
    const expected = groups.flatMap(([names]) =>
      names.split(" ").map(n => "tickets." + n)
    );
    expect(expected).toHaveLength(41);
    expect(
      Object.keys(bindings)
        .filter(n => n.startsWith("tickets."))
        .sort()
    ).toEqual(expected.sort());
    for (const [names, entityType, entityId] of groups)
      for (const name of names.split(" ")) {
        const { row } = record(
          name,
          {
            id: 31,
            ticketId: 32,
            ticketItemId: 33,
            taskId: 34,
            assignmentId: 35,
            note: "private",
            ticketNumber: "MT-2026-00001",
          },
          {
            success: true,
            id: 41,
            ticketId: 42,
            ticketItemId: 43,
            taskId: 44,
            assignmentId: 45,
            resultId: 46,
            departmentsCreated: 1,
            subTicketCount: 1,
          }
        );
        expect(row, name).toMatchObject({
          entityType,
          entityId,
          actionCode: "tickets." + name,
          outcome: "success",
          referenceNumber: null,
        });
        expect(JSON.stringify(row)).not.toContain("private");
      }
  });
  it("accepts a bare numeric insert ID only on the alternate creation procedure", () => {
    expect(record("createTicket", { id: 22 }, 45).row.entityId).toBe(45);
    for (const value of [
      0,
      -3,
      1.1,
      Number.MAX_SAFE_INTEGER + 1,
      "8",
      null,
      {},
    ])
      expect(record("createTicket", { id: 22 }, value).warning).toBe(
        "unlinked"
      );
    expect(record("create", { id: 22 }, 45).warning).toBe("unlinked");
    expect(
      record("create", { id: 22 }, { id: 35, ticketNumber: "MT-2026-00456" })
        .row.referenceNumber
    ).toBe("MT-2026-00456");
  });
  it("does not claim a second creation on promotion or fall back to the parent", () => {
    const child = {
      success: true,
      ticketId: 72,
      ticketNumber: "MT-2026-00456-01",
    };
    for (let i = 0; i < 2; i++)
      expect(
        record("promoteDepartmentTask", { ticketId: 31, taskId: 8 }, child).row
      ).toMatchObject({
        entityId: 72,
        referenceNumber: child.ticketNumber,
        afterJson: null,
      });
    expect(
      record("promoteDepartmentTask", { ticketId: 31 }, { success: true })
        .warning
    ).toBe("unlinked");
    expect(
      record(
        "promoteDepartmentTask",
        { ticketId: 31 },
        { ...child, ticketNumber: "private" }
      ).row.referenceNumber
    ).toBeNull();
  });
  it("does not assume completion with missing proof, a declined request or zero departments", () => {
    for (const [name, data] of [
      ["close", {}],
      ["closeParentTicket", { success: true, subTicketCount: 0 }],
      ["triageMulti", { departmentsCreated: 0 }],
      ["confirmCompletion", { success: false }],
    ] as const)
      expect(record(name, { id: 11 }, data).row).toMatchObject({
        outcome: "not_completed",
        afterJson: null,
      });
    expect(
      record("triageMulti", { id: 11 }, { departmentsCreated: 2 }).row.outcome
    ).toBe("success");
  });
  it("keeps draft, submission, automatic approval and review decisions distinct", () => {
    const result = {
      success: true,
      workflowStatus: inspection.SUBMITTED_FOR_REVIEW,
      resultId: 52,
    };
    const check = (
      name: string,
      fields: object,
      data: object,
      status: string | null
    ) => {
      const row = record(
        name,
        { id: 22, reason: "private", ...fields },
        data
      ).row;
      expect(row).toMatchObject({
        entityId: 22,
        afterJson: status ? JSON.stringify({ status }) : null,
      });
      expect(JSON.stringify(row)).not.toContain("private");
    };
    check("inspectTicket", { submissionMode: "save_draft" }, result, "draft");
    check("inspectTicket", {}, result, inspection.SUBMITTED_FOR_REVIEW);
    check(
      "inspectTicket",
      {},
      { ...result, workflowStatus: inspection.APPROVED, autoApproved: true },
      inspection.APPROVED
    );
    check(
      "reviewInspection",
      { action: "approve" },
      { success: true },
      inspection.APPROVED
    );
    check(
      "reviewInspection",
      { action: "return_for_correction" },
      { success: true },
      inspection.RETURNED_FOR_CORRECTION
    );
    check("reviewInspection", { action: "private" }, { success: true }, null);
    check("inspectTicket", {}, { ...result, workflowStatus: "private" }, null);
  });
  it("retains only validated IT codes and server assignments", () => {
    const result = {
      success: true,
      managerId: 72,
      autoAssignedToId: 83,
      status: "private",
      reason: "private",
    };
    expect(
      record("transferItTicket", { id: 13, managerId: 31 }, result).row
        .afterJson
    ).toBe('{"assigneeId":72}');
    expect(
      record(
        "createDepartmentTask",
        { ticketId: 11 },
        { ...result, taskId: 39 }
      ).row.afterJson
    ).toBe('{"assigneeId":83}');
    expect(
      record("recordItExecutionOutcome", { ticketId: 14 }, result).row.afterJson
    ).toBeNull();
    for (const status of ["closed", "work_approved", "in_progress"])
      expect(
        record(
          "recordItExecutionOutcome",
          { ticketId: 14 },
          { ...result, status }
        ).row.afterJson
      ).toBe(JSON.stringify({ status }));
    expect(
      record(
        "requestItMaterials",
        { ticketId: 14 },
        { ...result, assignmentId: 1, stage: "closed", revision: 3 }
      ).row.afterJson
    ).toBeNull();
  });
});
