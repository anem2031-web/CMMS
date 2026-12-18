import { setImmediate as tick } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { router } from "../_core/trpc";
import { gateSecurityResourcePort } from "../_core/authz/gate-security-guard";
import { mediaAccessPort } from "../_core/authz/media-access";
import type { TrpcContext } from "../_core/context";
import { externalMaintenanceRouter } from "../routers/external-maintenance/external-maintenance.router";
import { createTransactionObserver } from "../services/timestamp-audit/observer";

const writer = vi.hoisted(() => ({ getDb: vi.fn(), execute: vi.fn() }));
const db = vi.hoisted(() => ({
  getUserById: vi.fn(),
  getUsersByRole: vi.fn(),
  getTicketById: vi.fn(),
  getTicketItemById: vi.fn(),
  getExternalMaintenanceJobById: vi.fn(),
  prepareExternalMaintenanceJob: vi.fn(),
  decideExternalMaintenanceDelegateReceipt: vi.fn(),
  approveExternalMaintenanceGateExit: vi.fn(),
  approveExternalMaintenanceGateEntry: vi.fn(),
  receiveExternalMaintenanceAsset: vi.fn(),
  handoverExternalMaintenanceAsset: vi.fn(),
  createAuditLog: vi.fn(),
  createNotification: vi.fn(),
}));
const review = vi.hoisted(() => ({
  returnExternalRoute: vi.fn(),
  decideExternalRoute: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: writer.getDb }));
vi.mock("../_core/db", () => db);
vi.mock("../services/external-route-review", () => review);
vi.mock("../_core/authz/external-delegate-access", () => ({
  requireExternalDelegateJobs: vi.fn(),
}));
vi.mock("../services/translation/translationEngine", () => ({
  queueTranslation: vi.fn(),
}));
vi.mock("../services/translation/translation", () => ({
  detectLanguage: async () => "ar",
}));

const app = router({ externalMaintenance: externalMaintenanceRouter });
const dialect = new MySqlDialect();
const warehouse = { id: 20, role: "warehouse", isActive: 1 } as const;
const delegate = { id: 36, role: "delegate", isActive: 1 };
const guard = { id: 51, role: "gate_security", isActive: 1 };
const technician = {
  id: 62,
  role: "technician",
  isActive: 1,
  name: "private technician",
};
const ticket = { id: 72, assignedToId: 15, ticketNumber: "MT-2026-00072" };
const item = {
  id: 88,
  ticketId: ticket.id,
  status: "work_approved",
  maintenancePath: "C",
};
const job = {
  id: 19,
  ticketId: ticket.id,
  delegateId: delegate.id,
  status: "waiting_technician_handover",
};
const prepared = {
  jobId: job.id,
  ticketId: ticket.id,
  ticketItemId: item.id,
  delegateId: delegate.id,
  preparationRevision: 2,
  exitDocumentNumber: "EXT-OUT-2026-00019",
};
const handover = {
  jobId: job.id,
  actualRecipientId: technician.id,
  notes: "private notes",
};
const delivered = { ticket, handoverDocumentNumber: "EXT-HND-2026-00019" };
function caller(
  user: { id: number; role: string; isActive: number } = warehouse
) {
  return app.createCaller({
    user,
    authenticatedUser: user,
    req: { headers: {} },
    res: {},
  } as unknown as TrpcContext).externalMaintenance;
}
function decode(statement: SQL) {
  const { sql, params } = dialect.sqlToQuery(statement);
  const match = /INSERT INTO timestamp_audit_events\s*\(([^)]+)\)/.exec(sql);
  if (!match) throw Error("Unexpected statement");
  const row = Object.fromEntries(
    match[1]!.split(",").map((k, i) => [k.trim(), params[i]])
  );
  return {
    ...row,
    entityType: row.entityType,
    entityId: row.entityId,
    userId: row.userId,
    referenceNumber: row.referenceNumber,
    eventId: row.eventId,
    after: typeof row.afterJson === "string" ? JSON.parse(row.afterJson) : null,
  };
}
async function events(count: number) {
  await vi.waitFor(() => expect(writer.execute).toHaveBeenCalledTimes(count));
  const rows = writer.execute.mock.calls.map(([query]) => decode(query));
  expect(JSON.stringify(rows)).not.toContain("private");
  return rows;
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
  vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "false");
  writer.getDb.mockResolvedValue({ execute: writer.execute });
  writer.execute.mockResolvedValue([
    { affectedRows: 1, warningStatus: 0 },
    undefined,
  ]);
  vi.spyOn(mediaAccessPort, "references").mockResolvedValue([]);
  db.getUserById.mockImplementation(async id =>
    [warehouse, delegate, technician, guard].find(u => u.id === id)
  );
  db.getUsersByRole.mockResolvedValue([]);
  db.getTicketById.mockResolvedValue(ticket);
  db.getTicketItemById.mockResolvedValue(item);
  db.getExternalMaintenanceJobById.mockResolvedValue(job);
  db.handoverExternalMaintenanceAsset.mockResolvedValue(delivered);
  review.returnExternalRoute.mockResolvedValue({ success: true });
  review.decideExternalRoute.mockResolvedValue({ success: true });
});
afterEach(async () => {
  await tick();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("external maintenance timing via original tRPC procedures with isolated ports", () => {
  it("logs the returned item and the exact route review separately", async () => {
    const input = {
      ticketId: ticket.id,
      ticketItemId: item.id,
      reason: "private route reason",
    };
    await caller().returnForRouteReview(input);
    for (const path of ["A", "B", "C"] as const)
      await caller({ id: 2, role: "admin", isActive: 1 }).decideRouteReview({
        ...input,
        path,
        returnId: 901,
      });
    const [first, ...decisions] = await events(4);
    expect(first).toMatchObject({
      actionCode: "externalMaintenance.returnForRouteReview",
      entityType: "ticket_item",
      entityId: item.id,
      after: { status: "under_inspection" },
    });
    expect(
      decisions.map(r => [r.entityType, r.entityId, r.after.status])
    ).toEqual(
      ["A", "B", "C"].map(code => [
        "external_route_review",
        901,
        "route_" + code,
      ])
    );
  });
  it("separates a valid rejection from acceptance on a new preparation revision", async () => {
    db.prepareExternalMaintenanceJob.mockResolvedValue(prepared);
    db.decideExternalMaintenanceDelegateReceipt
      .mockResolvedValueOnce({
        ...prepared,
        status: "waiting_warehouse_preparation",
      })
      .mockResolvedValueOnce({
        ...prepared,
        preparationRevision: 3,
        status: "waiting_gate_exit",
      });
    await caller().prepareByWarehouse({
      ticketId: ticket.id,
      ticketItemId: item.id,
      jobId: job.id,
      expectedRevision: 1,
      delegateId: delegate.id,
      assetName: "private asset",
      purchaseTitle: "private title",
      assetBeforeCondition: "private condition",
      assetBeforePhotoUrl: "cmms/uploads/u-20/private.jpg",
    });
    await caller(delegate).decideDelegateReceipt({
      jobId: job.id,
      decision: "reject",
      reason: "private rejection",
      expectedRevision: 2,
    });
    await caller(delegate).decideDelegateReceipt({
      jobId: job.id,
      decision: "accept",
      expectedRevision: 3,
    });
    const rows = await events(3);
    for (const row of rows)
      expect(row).toMatchObject({
        outcome: "success",
        entityType: "external_maintenance_job",
        entityId: job.id,
        referenceNumber: prepared.exitDocumentNumber,
        after: { assigneeId: delegate.id },
      });
    expect(rows.map(r => [r.userId, r.after.revision, r.after.status])).toEqual(
      [
        [20, 2, "waiting_delegate_receipt"],
        [36, 2, "waiting_warehouse_preparation"],
        [36, 3, "waiting_gate_exit"],
      ]
    );
  });
  it("keeps the PO reference at exit and separates gate entry from warehouse receipt", async () => {
    const exit = {
      ...job,
      ticketMaintenancePath: "C",
      ticketItemId: item.id,
      itemTicketId: ticket.id,
      itemMaintenancePath: "C",
      status: "waiting_gate_exit",
      purchaseTitle: "private title",
      preparationRevision: 2,
      delegateReceiptStatus: "accepted",
      delegateReceiptById: delegate.id,
      warehousePreparedAt: "2026-10-15T10:00:00Z",
      delegateReceiptAt: "2026-10-15T10:01:00Z",
    };
    const entry = { ...exit, status: "waiting_gate_entry" };
    vi.spyOn(gateSecurityResourcePort, "jobs")
      .mockResolvedValueOnce([exit])
      .mockResolvedValueOnce([entry]);
    db.getExternalMaintenanceJobById
      .mockResolvedValueOnce(exit)
      .mockResolvedValueOnce(entry)
      .mockResolvedValueOnce({ ...job, status: "waiting_warehouse_receipt" });
    db.approveExternalMaintenanceGateExit.mockResolvedValue({
      job,
      ticket,
      purchaseOrderId: 600,
      poNumber: "PR-2026-00884",
    });
    db.approveExternalMaintenanceGateEntry.mockResolvedValue(job);
    db.receiveExternalMaintenanceAsset.mockResolvedValue({
      job,
      returnDocumentNumber: "EXT-RET-2026-00019",
    });
    const gate = { jobId: job.id, carrierName: "private carrier" };
    await caller(guard).approveGateExit(gate);
    await caller(guard).approveGateEntry(gate);
    await caller().receiveByWarehouse({
      jobId: job.id,
      returnCondition: "private condition",
      assetAfterReturnPhotoUrl: "cmms/uploads/u-20/private.jpg",
    });
    const rows = await events(3);
    expect(
      rows.map(r => [r.userId, r.entityId, r.after.status, r.referenceNumber])
    ).toEqual([
      [51, 19, "purchase_cycle", "PR-2026-00884"],
      [51, 19, "waiting_warehouse_receipt", null],
      [20, 19, "waiting_technician_handover", "EXT-RET-2026-00019"],
    ]);
  });
  it("records the outside-team prompt without delivery evidence, then exactly one actual handover", async () => {
    db.handoverExternalMaintenanceAsset.mockRejectedValueOnce(
      new Error("EXTERNAL_HANDOVER_OUTSIDE_TEAM_CONFIRMATION_REQUIRED")
    );
    await expect(caller().handoverByWarehouse(handover)).resolves.toEqual({
      success: false,
      confirmationRequired: true,
    });
    expect(db.createAuditLog).not.toHaveBeenCalled();
    expect(db.createNotification).not.toHaveBeenCalled();
    await expect(
      caller().handoverByWarehouse({ ...handover, confirmOutsideTeam: true })
    ).resolves.toEqual({
      success: true,
      handoverDocumentNumber: delivered.handoverDocumentNumber,
    });
    const [prompt, complete] = await events(2);
    expect(prompt).toMatchObject({
      entityId: 19,
      outcome: "not_completed",
      reasonCode: "CONFIRMATION_REQUIRED",
      referenceNumber: null,
      after: null,
    });
    expect(complete).toMatchObject({
      entityId: 19,
      outcome: "success",
      referenceNumber: delivered.handoverDocumentNumber,
      after: { status: "delivered_for_reinstall", recipientId: 62 },
    });
    expect(complete!.eventId).not.toBe(prompt!.eventId);
    expect(db.createAuditLog).toHaveBeenCalledOnce();
    expect(db.handoverExternalMaintenanceAsset).toHaveBeenCalledTimes(2);
  });
  it("reports a stale preparation and an unauthorized writer without a claimed job or recipient", async () => {
    db.decideExternalMaintenanceDelegateReceipt.mockRejectedValueOnce(
      new Error("EXTERNAL_DELEGATE_RECEIPT_CONFLICT")
    );
    await expect(
      caller(delegate).decideDelegateReceipt({
        jobId: 19,
        expectedRevision: 1,
        decision: "accept",
      })
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(
      caller({
        id: 15,
        role: "senior_management",
        isActive: 1,
      }).handoverByWarehouse(handover)
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(db.handoverExternalMaintenanceAsset).not.toHaveBeenCalled();
    expect(await events(2)).toMatchObject([
      {
        outcome: "failure",
        reasonCode: "CONFLICT",
        entityId: null,
        after: null,
      },
      { outcome: "denied", entityId: null, referenceNumber: null, after: null },
    ]);
  });
  it("keeps the original handover and business log when the audit flag is absent", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", undefined);
    expect(await caller().handoverByWarehouse(handover)).toEqual({
      success: true,
      handoverDocumentNumber: delivered.handoverDocumentNumber,
    });
    await tick();
    expect(db.createAuditLog).toHaveBeenCalledOnce();
    expect(db.handoverExternalMaintenanceAsset).toHaveBeenCalledOnce();
    expect(writer.getDb).not.toHaveBeenCalled();
  });
  it("does not replay the handover if the audit write fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    writer.execute.mockRejectedValueOnce(new Error("private write error"));
    await expect(caller().handoverByWarehouse(handover)).resolves.toMatchObject(
      { success: true }
    );
    await vi.waitFor(() => expect(writer.execute).toHaveBeenCalledOnce());
    expect(db.handoverExternalMaintenanceAsset).toHaveBeenCalledOnce();
    expect(db.createAuditLog).toHaveBeenCalledOnce();
    expect(JSON.stringify(warn.mock.calls)).not.toContain("private");
  });
});
function record(name: string, input: unknown, data: unknown) {
  const save = vi.fn(),
    warn = vi.fn();
  const attempt = createTransactionObserver({
    warn,
    enqueue(entry) {
      void entry.appendTo({
        async execute(statement) {
          save(decode(statement));
        },
      });
    },
  })("externalMaintenance." + name, warehouse)!;
  attempt.capture?.(input);
  attempt.finish({ ok: true, data });
  attempt.finish({ ok: false });
  expect(save.mock.calls.length + warn.mock.calls.length).toBe(1);
  return { row: save.mock.calls[0]?.[0], warning: warn.mock.calls[0]?.[0] };
}
describe("external job evidence validation", () => {
  it("never links a preparation to a job supplied by the browser", () => {
    expect(
      record("prepareByWarehouse", { jobId: 44 }, prepared).row.entityId
    ).toBe(job.id);
    expect(
      record("prepareByWarehouse", { jobId: 44 }, { ...prepared, jobId: null })
        .warning
    ).toBe("unlinked");
    expect(
      record(
        "decideDelegateReceipt",
        { jobId: 44 },
        { ...prepared, status: "waiting_gate_exit", exitDocumentNumber: null }
      ).row
    ).toMatchObject({
      entityId: 19,
      outcome: "success",
      referenceNumber: null,
    });
  });
  it("does not attribute delivery to a missing, wrong-kind or different job document", () => {
    for (const handoverDocumentNumber of [
      undefined,
      "private",
      "EXT-RET-2026-00019",
      "EXT-HND-2026-00020",
      "PR-2026-0019",
    ]) {
      expect(
        record("handoverByWarehouse", handover, {
          success: true,
          handoverDocumentNumber,
        }).row
      ).toMatchObject({
        outcome: "not_completed",
        after: null,
        referenceNumber: null,
      });
    }
    expect(
      record("handoverByWarehouse", handover, {
        success: false,
        confirmationRequired: true,
        handoverDocumentNumber: delivered.handoverDocumentNumber,
      }).row
    ).toMatchObject({
      outcome: "not_completed",
      reasonCode: "CONFIRMATION_REQUIRED",
      after: null,
      referenceNumber: null,
    });
  });
  it("requires a reviewed route, exact server states, recipient, revision and evidence of purchase", () => {
    for (const [path, input, result] of [
      [
        "decideRouteReview",
        { returnId: 99, path: "private" },
        { success: true },
      ],
      [
        "approveGateExit",
        { jobId: 19 },
        { success: true, poNumber: "PR-2026-0001" },
      ],
      ["approveGateEntry", { jobId: 19 }, {}],
      [
        "prepareByWarehouse",
        { ticketId: 72 },
        { ...prepared, preparationRevision: 0 },
      ],
      [
        "decideDelegateReceipt",
        { jobId: 19 },
        { ...prepared, status: "private" },
      ],
      [
        "handoverByWarehouse",
        { jobId: 19, actualRecipientId: -1 },
        { ...delivered, success: true },
      ],
    ] as const) {
      const { row } = record(path, input, result);
      expect(row, path).toMatchObject({
        outcome: "not_completed",
        reasonCode: "INCOMPLETE",
        after: null,
        referenceNumber: null,
      });
      expect(JSON.stringify(row)).not.toContain("private");
    }
  });
});
