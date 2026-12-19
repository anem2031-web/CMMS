import { deletedOrderNumber, deletedOrderReply } from "../services/timestamp-audit/purchase-deletion";
import { readFileSync } from "node:fs";
import { setImmediate as tick } from "node:timers/promises";
import type { SQL } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bindings } from "../services/timestamp-audit/bindings";
import { createAuditWriter } from "../services/timestamp-audit/writer";
import { createTransactionObserver } from "../services/timestamp-audit/observer";
import {
  createTimestampAudit,
  type AuditEvent,
} from "../services/timestamp-audit/service";

const db = vi.hoisted(() => ({
  getDb: vi.fn(),
  execute: vi.fn(),
  updatePOItem: vi.fn(),
  createAuditLog: vi.fn(),
  getAllWarehouses: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: db.getDb }));
vi.mock("../_core/db", () => db);
import { router } from "../_core/trpc";
import { warehouseRouter } from "../routers/inventory/warehouse.router";
import { createOperationalIssuesRouter } from "../routers/operational-issues/router";

const actor = { id: 27, role: "warehouse" as const, isActive: 1 };
const dialect = new MySqlDialect();
function event(statement: SQL) {
  const { sql, params } = dialect.sqlToQuery(statement);
  const match = /INSERT INTO timestamp_audit_events\s*\(([^)]+)\)/.exec(sql);
  if (!match) throw Error("unexpected query");
  const row = Object.fromEntries(
    match[1]!.split(",").map((k, i) => [k.trim(), params[i]])
  );
  return {
    ...row,
    action: row.actionCode,
    module: row.moduleCode,
  } as AuditEvent;
}
function fixture() {
  const events: AuditEvent[] = [];
  const warn = vi.fn();
  let ms = 0;
  const begin = createTransactionObserver(
    {
      warn,
      enqueue(entry) {
        void entry.appendTo({
          async execute(statement) {
            events.push(event(statement));
          },
        });
      },
    },
    { now: () => 1_800_000_000_000 + ms, elapsed: () => ms }
  );
  function submit(path: string, input: unknown, data: unknown) {
    const a = begin(path, actor)!;
    a.capture?.(input);
    ms += 531;
    a.finish({ ok: true, data });
    a.finish({ ok: false });
    return events.at(-1);
  }
  return { begin, submit, events, warn };
}
// Real result shapes, including void operations and actions without a numeric ID.
const date = "2026-12-15";
const rule = {
  roleKey: "warehouse",
  isActive: true,
  slaMinutes: 60,
  reminderMinutes: 30,
};
const item = { taskId: 7, taskItemId: 23 };
const visit = {
  ...item,
  visitId: 58,
  itemStatus: "in_progress",
  visitCreated: true,
  joinedVisit: true,
};
const request = {
  ...item,
  routeDecisionActionId: 73,
  route: "material_request",
  materialRequestCreated: true,
  requestId: 92,
  materialRequestItemId: 53,
};
const delivery = {
  deliveryDocumentId: 34,
  deliveryNumber: "DLV-2026-0034",
  executionSource: "operational",
  executionId: 23,
};
const returned = {
  returnId: 46,
  returnNumber: "RTN-2026-0046",
  returnType: "recipient_to_warehouse",
  sourceDeliveryDocumentId: 34,
};
const receipt = {
  status: "created",
  receiptId: 55,
  receiptNumber: "RCV-2026-0055",
};
const samples: Record<string, [object | number, unknown]> = {
  "operationalIssues.issue": [{ orderId: 23, itemId: 7 }, delivery],
  "operationalIssues.issuePrepared": [
    { orderId: 23 },
    { orderId: 23, documents: [delivery] },
  ],
  "operationalIssues.returnMaterial": [
    { orderId: 23, deliveryDocumentId: 34 },
    returned,
  ],
  "invoiceDraft.createDraft": [{ purchaseOrderId: 23 }, { drafts: [receipt] }],
  "catalog.items.create": [{ nameAr: "A", nameEn: "B" }, 45],
  "catalog.items.update": [{ id: 23, nameAr: "A" }, undefined],
  "catalog.items.reactivate": [23, undefined],
  "catalog.nodes.create": [{ nameAr: "A", nameEn: "B" }, 45],
  "catalog.nodes.update": [{ id: 23, nameAr: "A" }, undefined],
  "catalog.nodes.reactivate": [23, undefined],
  "catalog.units.create": [{ nameAr: "A", nameEn: "B" }, 45],
  "catalog.units.update": [{ id: 23, nameAr: "A" }, undefined],
  "catalog.units.reactivate": [23, undefined],
  "catalog.suppliers.create": [{ nameAr: "A", nameEn: "B" }, 45],
  "catalog.suppliers.update": [{ id: 23, nameAr: "A" }, { success: true }],
  "catalog.itemCandidates.linkExisting": [
    { candidateId: 23, catalogItemId: 45 },
    { success: true, catalogItemId: 45 },
  ],
  "catalog.suppliers.candidates.linkExisting": [
    { candidateId: 23, supplierId: 45 },
    { success: true, supplierId: 45 },
  ],
  "catalog.itemSuppliers.assign": [
    { itemId: 23, supplierId: 49, price: 10 },
    { id: 45, action: "created" },
  ],
  "catalog.itemSuppliers.remove": [
    { itemId: 23, supplierId: 49 },
    { success: true },
  ],
  "catalog.itemSuppliers.setPreferred": [
    { itemId: 23, supplierId: 49 },
    { success: true },
  ],
  "catalog.items.delete": [23, undefined],
  "catalog.nodes.delete": [23, undefined],
  "catalog.units.delete": [23, undefined],
  "catalog.suppliers.delete": [23, { success: true }],
  "catalog.nodes.moveSubtree": [
    { nodeId: 23, targetParentId: null },
    {
      batchId: "taxonomy-move-1797400000000-27",
      blockers: [],
      plan: {
        nodeId: 23,
        oldParentId: 8,
        targetParentId: null,
        subtreeNodeIds: [23],
        nodeChanges: [{ id: 23, oldParentId: 8, newParentId: null }],
        itemChanges: [],
      },
    },
  ],
  "catalog.itemCandidates.approveNew": [
    { candidateId: 23 },
    { success: true, catalogItemId: 45 },
  ],
  "catalog.suppliers.candidates.approveNew": [
    { candidateId: 23 },
    { success: true, supplierId: 45 },
  ],
  "catalog.itemCandidates.markSameItem": [
    { candidateId: 23, otherCandidateId: 45, primaryCandidateId: 45 },
    { success: true, primaryCandidateId: 45, secondaryCandidateId: 23 },
  ],
  "catalog.itemCandidates.markNotSameItem": [
    { candidateId: 23, otherCandidateId: 45 },
    { success: true },
  ],
  "catalog.importExport.importCommit": [
    { parsed: { taxonomyNodes: [{}], items: [] } },
    { success: true, taxonomyCount: 1, itemsCount: 0 },
  ],
  "centerCategories.create": [{ name: "A" }, { id: 45 }],
  "centerCategories.update": [{ id: 23, name: "A" }, { id: 23 }],
  "centerCategories.delete": [{ id: 23 }, { success: true }],
  "pmv2.organization.specialties.create": [
    { code: "S1", name: "A", managerUserId: 23 },
    { id: 45 },
  ],
  "pmv2.organization.specialties.update": [
    { id: 23, managerUserId: null },
    { success: true },
  ],
  "pmv2.checklists.create": [{ name: "A" }, { id: 45 }],
  "pmv2.checklists.update": [{ id: 23, isActive: false }, { success: true }],
  "pmv2.checklists.items.create": [
    { checklistId: 23, title: "A", frequency: "daily" },
    { id: 45 },
  ],
  "pmv2.checklists.items.update": [{ id: 23, sortOrder: 0 }, { success: true }],
  "pmv2.monitoring.runAlertSweep": [
    {},
    { checkedTasks: 2, delivered: 5, generatedAt: "2026-12-16T08:00:00.123Z" },
  ],
  "pmv2.simplified.create": [{ teamId: 23 }, { id: 45 }],
  "pmv2.simplified.addItem": [{ planId: 23 }, { id: 45 }],
  "pmv2.simplified.updateItem": [{ planId: 23, itemId: 45 }, { id: 45 }],
  "pmv2.simplified.updatePlan": [{ planId: 45 }, { id: 45 }],
  "pmv2.organization.teams.create": [{ warehouseId: 23 }, { id: 45 }],
  "pmv2.organization.teams.update": [
    { id: 23, isActive: false },
    { success: true },
  ],
  "pmv2.programs.create": [{ teamId: 23 }, { id: 45 }],
  "pmv2.programs.update": [{ id: 23, title: null }, { success: true }],
  "pmv2.programs.targets.add": [
    { programId: 23, type: "site", siteId: 9 },
    { id: 45 },
  ],
  "pmv2.monitoring.updateSlaRule": [rule, [{ ...rule, configured: true }]],
  "pmv2.reports.markReviewed": [
    { date, teamId: 5 },
    { id: 45, reportDate: date, teamId: 5, reviewedById: 27 },
  ],
  "pmv2.reports.clearReview": [{ date, teamId: 5 }, { ok: true }],
  "pmv2.scheduler.runForDate": [
    { date },
    {
      date,
      createdTasks: 1,
      existingTasks: 0,
      createdTaskItems: 2,
      errors: [],
    },
  ],
  "pmv2.organization.teams.members.add": [
    { teamId: 23, userId: 3 },
    { id: 45, reactivated: true },
  ],
  "pmv2.organization.teams.members.deactivate": [{ id: 23 }, { success: true }],
  "pmv2.simplified.activate": [{ planId: 23 }, undefined],
  "pmv2.simplified.pause": [{ planId: 23 }, undefined],
  "pmv2.simplified.resume": [{ planId: 23 }, { occurrences: [] }],
  "pmv2.simplified.deletePlan": [
    { planId: 23 },
    { kind: "deleted", cancelledFutureTasks: 0 },
  ],
  "pmv2.simplified.disableItem": [{ planId: 23, itemId: 45 }, { id: 45 }],
  "pmv2.technician.startItem": [item, visit],
  "pmv2.technician.resumeItem": [
    item,
    { ...visit, continuationOfSameTask: true },
  ],
  "pmv2.technician.endVisit": [
    { taskId: 23 },
    { taskId: 23, visitId: 45, endedAt: "2026-12-15 02:45:12" },
  ],
  "pmv2.technician.submitBasicResult": [
    item,
    {
      ...visit,
      itemStatus: "completed",
      result: "fixed",
      pendingReturnQuantity: 0,
    },
  ],
  "pmv2.technician.submitDependencyResult": [
    item,
    { ...visit, itemStatus: "waiting_ticket", result: "needs_ticket" },
  ],
  "pmv2.technician.submitMaterialNeed": [item, request],
  "pmv2.technician.submitAndReceiveMaterialNeed": [
    item,
    { ...request, issue: null, receivedFromTeamWarehouse: false },
  ],
  "pmv2.technician.receiveReadyMaterial": [
    { routeDecisionActionId: 23 },
    {
      completed: true,
      partial: false,
      posted: [{}],
      recipientUserId: 27,
      issuedQuantity: 1,
    },
  ],
  "assetCategories.create": [{ name: "A" }, { id: 45, name: "A" }],
  "assetCategories.update": [
    { id: 23, name: "B" },
    { id: 23, name: "B" },
  ],
  "assetCategories.delete": [{ id: 23 }, { id: 23 }],
  "assets.create": [{ name: "A" }, { id: 45 }],
  "assets.update": [
    { id: 23, name: "B" },
    { id: 23, name: "B" },
  ],
  "assets.delete": [{ id: 23 }, { success: true }],
  "assets.updateRfid": [{ id: 23, rfidTag: "A" }, { success: true }],
  "assets.linkRfidTag": [{ assetId: 23, rfidTag: "A" }, { success: true }],
  "assetDocuments.updateRfid": [{ id: 23, rfidTag: "A" }, { success: true }],
  "assetDocuments.linkRfidTag": [
    { assetId: 23, rfidTag: "A" },
    { success: true },
  ],
  "assetDocuments.renamePhoto": [
    { assetId: 23, oldKey: "A", newKey: "B" },
    { url: "/api/media?key=B" },
  ],
  "assets.addSparePart": [{ assetId: 23, inventoryItemId: 19 }, { id: 45 }],
  "assets.removeSparePart": [{ id: 23 }, { success: true }],
  "assets.calculateMetrics": [{ assetId: 23 }, { id: 45, assetId: 23 }],
  "attachments.add": [{ entityType: "ticket", entityId: 23 }, { id: 45 }],
  "attachments.delete": [{ id: 23 }, { success: true }],
  "maintenanceTeams.create": [{ name: "A", warehouseId: 12 }, { id: 45 }],
  "maintenanceTeams.save": [
    {
      teamId: 23,
      name: "A",
      warehouseId: 12,
      memberIds: [7],
      expected: { name: "Old", warehouseId: 12, memberIds: [7], active: true },
    },
    { changed: true },
  ],
  "maintenanceTeams.setActive": [
    { teamId: 23, active: false },
    { changed: true },
  ],
  "maintenanceTeams.setMembership": [
    { teamId: 23, userId: 7, active: true },
    { changed: true },
  ],
  "sections.create": [{ siteId: 12, name: "A" }, { id: 45 }],
  "sections.update": [{ id: 23, isActive: false }, { success: true }],
  "sections.delete": [{ id: 23 }, { success: true }],
  "sites.create": [{ name: "A" }, { id: 45 }],
  "sites.update": [{ id: 23, address: "new" }, { success: true }],
  "sites.delete": [{ id: 23 }, { success: true }],
  "technicians.create": [{ name: "A" }, { id: 45 }],
  "technicians.update": [{ id: 23, status: "inactive" }, { success: true }],
  "technicians.delete": [{ id: 23 }, { success: true }],
  "users.updateSpecialty": [{ userId: 23, specialty: "A" }, { success: true }],
  "improvementIdeas.create": [
    { title: "A" },
    { id: 45, requestNumber: "IMP-2026-00045" },
  ],
  "improvementIdeas.classify": [
    { id: 23, category: "A", groupCategory: "B", priority: "medium" },
    undefined,
  ],
  "improvementIdeas.saveCostStudy": [
    {
      id: 23,
      estimatedMaterialsCost: 0,
      estimatedLaborCost: 1,
      estimatedServicesCost: 2,
      costStudyNotes: "A",
    },
    undefined,
  ],
  "improvementIdeas.savePlan": [
    {
      id: 23,
      implementationOwner: "A",
      implementationDueDate: "2026-12-30",
      implementationProgress: 0,
    },
    undefined,
  ],
  "improvementIdeas.decide": [{ id: 23, decision: "approved" }, undefined],
  "improvementIdeas.linkToTicket": [{ id: 23, ticketId: 51 }, undefined],
  "improvementIdeas.linkToPurchaseOrder": [
    { id: 23, purchaseOrderId: 52 },
    undefined,
  ],
  "improvementIdeas.complete": [{ id: 23 }, undefined],
  "improvementIdeas.delete": [{ id: 23 }, undefined],
  "ticketTeamExecution.prepareSupply": [
    { assignmentId: 23, needId: 45, kind: "purchase" },
    { assignmentId: 23, needId: 45, catalogItemId: 72, quantity: 1 },
  ],
  "translation.manualOverride": [
    {
      entityType: "TICKET",
      entityId: 23,
      fieldName: "title",
      languageCode: "en",
      translatedText: "sample",
    },
    { success: true },
  ],
  "pscmDraftPricing.price": [
    { id: 23, revision: 1, key: "a".repeat(64), unitCost: 12 },
    { saved: true },
  ],
  "pscmFulfillment.issue": [
    {
      purchaseOrderItemId: 23,
      lotId: 31,
      quantity: 1,
      deliveredToId: 6,
      operationKey: "00000000-0000-4000-8000-000000000001",
    },
    { deliveryNumber: "DLV-2026-0001" },
  ],
  "transfers.createBatch": [
    { items: [{ fromInventoryId: 7, quantity: 2 }] },
    {
      batchId: 45,
      batchNumber: "TRB-2026-000045",
      results: [{ fromInventoryId: 7, success: true }],
    },
  ],
  "purchasePackages.submitPackageBatch": [
    { packageId: 23 },
    {
      success: true,
      submissionNumber: "PB-2026-00023-1",
      sent: [{ poNumber: "PR-2026-000007", batchId: 34, itemCount: 3 }],
      skipped: [],
      pricingDocumentArchived: false,
    },
  ],
};
describe("reviewed transaction targets", () => {
  it("tracks only classified transaction mutations and detects new entries in covered families", () => {
    const reviewed = readFileSync("tools/timestamp-audit/coverage.txt", "utf8")
      .split(/\r?\n/)
      .filter(line => line.startsWith("transaction mutation "))
      .map(line => line.split(" ")[2]!);
    const families =
      /^(externalMaintenance|operationalIssues|inventory|inventoryCount|warehouse|warehouseIssueBatches|transfers|disposal|warehouseReceipts|warehouseReceiptsV2|invoiceDraft|warehouseReturns|supplierReturns|delegatePricingBundles|purchasePackages|purchaseSpecifications|purchaseSupplyWait|purchaseCategories|centerCategories|purchaseOrders|pmv2|catalog|assets|assetDocuments|assetCategories|attachments|maintenanceTeams|technicians|sections|sites|improvementIdeas|pscmDraftPricing|pscmFulfillment)\./;
    // Legacy paths that explicitly reject all calls, even from administrators.
    const blockedTickets = new Set([
      "tickets.approveGateEntry",
      "tickets.approveGateExit",
      "tickets.approvePurchase",
      "tickets.assignForInspection",
      "tickets.assignTechnician",
      "tickets.completePurchase",
      "tickets.executePurchase",
      "tickets.markExternalRepairDone",
      "tickets.receiveInWarehouse",
      "tickets.startWork",
      "tickets.submitEstimate",
      "tickets.submitToAccounting",
      "tickets.submitToManagement",
    ]);
    expect(reviewed.filter(name => blockedTickets.has(name))).toHaveLength(13);
    const team = [
      "issue",
      "transferFromForm",
      "prepareSupply",
      "beginMaterialNeed",
      "endVisit",
      "outcome",
      "provide",
      "registerMaterialNeed",
      "request",
      "resolve",
      "resumeItem",
      "review",
      "startItem",
      "receive",
      "purchaseReceipt",
      "returnMaterial",
    ].map(name => "ticketTeamExecution." + name);
    expect(Object.keys(bindings).sort()).toEqual(
      reviewed
        .filter(
          path =>
            families.test(path) ||
            team.includes(path) ||
            Object.hasOwn(samples, path) ||
            (path.startsWith("tickets.") && !blockedTickets.has(path)) ||
            path === "ticketTeamAssignments.assign"
        )
        .sort()
    );
  });
  it("validates every configured action, does not confuse input and result keys, enqueues once", () => {
    const { submit, warn, events } = fixture();
    for (const [path, b] of Object.entries(bindings)) {
      const sample = samples[path];
      const row = sample
        ? submit(path, sample[0], sample[1])
        : submit(
            path,
            {
              [b.key]: 23,
              ...(path.startsWith("externalMaintenance.")
                ? { path: "C", actualRecipientId: 88 }
                : {}),
            },
            {
              [b.key]: 45,
              ...(path.startsWith("externalMaintenance.")
                ? {
                    success: true,
                    delegateId: 75,
                    preparationRevision: 1,
                    status: "waiting_gate_exit",
                    purchaseOrderId: 90,
                    poNumber: "PR-2026-0045",
                    exitDocumentNumber: "EXT-OUT-2026-00045",
                    returnDocumentNumber: "EXT-RET-2026-00023",
                    handoverDocumentNumber: "EXT-HND-2026-00023",
                  }
                : {}),
              ...(path.startsWith("tickets.")
                ? { success: true, departmentsCreated: 1, subTicketCount: 1 }
                : {}),
            }
          );
      expect(row, path).toMatchObject({
        action: path,
        entityId:
          b.source === "keyed" || b.source === "aggregate"
            ? null
            : b.source === "input"
              ? 23
              : 45,
        entityType: b.entityType,
        durationMs: 531,
        eventAt: null,
        userId: 27,
        roleSnapshot: "warehouse",
        outcome: "success",
      });
    }
    expect(warn).not.toHaveBeenCalled();
    expect(events).toHaveLength(Object.keys(bindings).length);
    expect(new Set(events.map(x => x.eventId)).size).toBe(events.length);
  });
  it("binds only the deleted order's verified number to the same actor and reply", () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED","true");
    const {submit,begin,events}=fixture();
    const reply=deletedOrderReply(27,4080005,{id:4080005,poNumber:"PR-2026-480475"});
    expect(JSON.stringify(reply)).toBe('{"success":true}');
    expect(deletedOrderNumber(reply,28)).toBeUndefined();
    expect(submit("purchaseOrders.delete",{id:4080005},reply)).toMatchObject({entityId:4080005,referenceNumber:"PR-2026-480475"});
    expect(submit("purchaseOrders.delete",{id:1},reply)?.referenceNumber).toBeNull();
    expect(submit("purchaseOrders.delete",{id:1,poNumber:"PR-2026-99"},{success:true,poNumber:"PR-2026-99"})?.referenceNumber).toBeNull();
    const denied=begin("purchaseOrders.delete",actor)!;
    denied.capture?.({id:4080005});
    denied.finish({ok:false,error:{code:"FORBIDDEN"}});
    expect(events.at(-1)).toMatchObject({outcome:"denied",referenceNumber:null,entityId:null});
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED","false");
    expect(deletedOrderNumber(deletedOrderReply(27,1,{id:1,poNumber:"PR-2026-123"}),27)).toBeUndefined();
  });
  it("records only verified output references, no personal data, notes, form bodies or amounts", () => {
    const { submit, events } = fixture();
    const input = {
      id: 123,
      itemId: 4,
      userId: 999,
      orderNumber: "PR-2026-000004",
      notes: "secret",
      token: "secret",
    };
    const data = {
      id: 12,
      poNumber: "PR-2026-390225",
      notes: "secret",
      actualCost: 438.97,
    };
    expect(submit("purchaseOrders.create", input, data)).toMatchObject({
      entityId: 12,
      referenceNumber: data.poNumber,
    });
    expect(
      submit("purchaseOrders.confirmItemPurchase", input, {
        itemStatus: "purchased",
        arbitrary: "secret",
      })
    ).toMatchObject({
      entityId: 4,
      afterJson: '{"status":"purchased"}',
      referenceNumber: null,
    });
    expect(
      submit("warehouseReceiptsV2.receiveFromPurchaseV2", input, {
        receiptId: 51,
        receiptNumber: "secret",
      })
    ).toMatchObject({ entityId: 51, referenceNumber: null });
    expect(
      submit("purchaseOrders.resolveDelegateChange", input, { delegateId: 72 })
    ).toMatchObject({ entityId: 4, afterJson: '{"assigneeId":72}' });
    expect(JSON.stringify(events)).not.toMatch(/secret|438\.97|PR-2026-000004/);
  });
  it("distinguishes count, draft, settlement without stock adjustments and approval with a settlement", () => {
    const { submit } = fixture();
    expect(
      submit(
        "inventoryCount.scanItem",
        { operationId: 6 },
        { countItemId: 8, countedQuantity: 0 }
      )
    ).toMatchObject({ entityId: 8, afterJson: '{"quantity":0}' });
    expect(
      submit(
        "inventoryCount.approveSettlementDraft",
        { draftId: 6 },
        { draftId: 6, version: 2, noAdjustment: true }
      )
    ).toMatchObject({
      entityId: 6,
      referenceNumber: null,
      afterJson: '{"status":"no_adjustment","revision":2}',
    });
    expect(
      submit(
        "inventoryCount.approveSettlementDraft",
        { draftId: 6 },
        {
          draftId: 6,
          settlementId: 21,
          settlementNumber: "SET-2026-000021",
          version: 3,
        }
      )
    ).toMatchObject({
      entityId: 6,
      referenceNumber: "SET-2026-000021",
      afterJson: '{"status":"applied","revision":3}',
    });
    expect(
      submit(
        "inventoryCount.applySettlement",
        { sourceCountOperationId: 7 },
        { settlementId: 21 }
      )
    ).toMatchObject({ entityId: 21, entityType: "settlement" });
    expect(
      submit(
        "purchaseSpecifications.decide",
        { id: 4 },
        { id: 4, revision: 1, status: "partial" }
      )
    ).toMatchObject({
      outcome: "success",
      afterJson: '{"status":"partial","revision":1}',
    });
  });
  it.each([
    ["delegatePricingBundles.retrySync", false, "PENDING_EFFECTS"],
    [
      "delegatePricingBundles.approveAccounting",
      { success: true, effectsDone: false },
      "PENDING_EFFECTS",
    ],
    ["purchaseOrders.approveManagement", { success: false }, "DECLINED"],
    [
      "invoiceDraft.createDraft",
      { drafts: [{ status: "duplicate" }] },
      "NO_NEW_DRAFT",
    ],
    [
      "pmv2.warehouse.issueReadyRequirement",
      { completed: false, partial: true },
      "PARTIAL",
    ],
    [
      "pmv2.warehouse.issueReadyRequirement",
      {
        completed: false,
        partial: true,
        requiresRelink: true,
        pendingDeliveryNumber: "DLV-2026-000123",
      },
      "RELINK_REQUIRED",
    ],
  ] as const)(
    "distinguishes pending work in %s (%s)",
    (path, data, reasonCode) => {
      const { submit } = fixture();
      expect(
        submit(
          path,
          { id: 7, purchaseOrderId: 2, routeDecisionActionId: 8 },
          data
        )
      ).toMatchObject({
        outcome: "not_completed",
        reasonCode,
        afterJson: null,
        referenceNumber:
          reasonCode === "RELINK_REQUIRED" ? "DLV-2026-000123" : null,
      });
    }
  );
  it("groups retries by actor and operation without storing a key or coalescing attempts", () => {
    const { events, begin, submit } = fixture();
    const operationKey = "1aa27e0d-9a54-4b31-a02b-6ca28b99269d";
    const path = "operationalIssues.createPrepared";
    const attempt = begin(path, actor)!;
    attempt.capture?.({ operationKey });
    attempt.finish({ ok: false, error: { code: "CONFLICT" } });
    submit(path, { operationKey }, { id: 28 });
    submit("operationalIssues.create", { operationKey }, { id: 28 });
    const second = begin(path, { ...actor, id: 29 })!;
    second.capture?.({ operationKey });
    second.finish({ ok: true, data: { id: 28 } });
    submit(path, { operationKey: "untrusted text" }, { id: 28 });
    expect(events).toHaveLength(5);
    expect(new Set(events.map(e => e.eventId)).size).toBe(5);
    expect(events[0]!.correlationId).toBe(events[1]!.correlationId);
    expect(new Set(events.map(e => e.correlationId)).size).toBe(4);
    expect(events[4]!.eventId).toBe(events[4]!.correlationId);
    expect(JSON.stringify(events)).not.toContain(operationKey);
    expect(JSON.stringify(events)).not.toContain("untrusted text");
  });
  it("does not assume the state of an edited settlement draft", () => {
    const { submit } = fixture();
    const row = submit(
      "inventoryCount.saveSettlementDraft",
      { draftId: 6 },
      { draftId: 6, version: 4 }
    );
    expect(row?.afterJson).toBe('{"revision":4}');
  });
  it("drops ambiguous success safely and never accesses getters, unknown paths or inactive accounts", () => {
    const { begin, submit, warn, events } = fixture();
    const getter = vi.fn(() => 42);
    const body = Object.defineProperty({}, "id", { get: getter });
    expect(begin("inventory.list", actor)).toBeUndefined();
    expect(begin("toString", actor)).toBeUndefined();
    expect(begin("inventory.delete", null)).toBeUndefined();
    expect(
      begin("inventory.delete", { ...actor, isActive: 0 })
    ).toBeUndefined();
    submit("inventory.delete", body, { id: 98 });
    submit("inventory.create", { id: 98 }, { id: "untrusted" });
    expect(getter).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith("unlinked");
    expect(events).toHaveLength(0);
  });
});
const execute = vi.fn();
const transaction =
  vi.fn<
    (
      work: (tx: { execute: typeof execute }) => Promise<unknown>
    ) => Promise<unknown>
  >();
const api = router({
  warehouse: warehouseRouter,
  operationalIssues: createOperationalIssuesRouter(
    {
      database: async () => ({ transaction }),
      issue: vi.fn(),
      resolveLot: vi.fn(),
      returnDelivery: vi.fn(),
    },
    () => true
  ),
});
function caller(role = "warehouse") {
  return api.createCaller({
    user: { ...actor, role },
    req: { headers: {} },
    res: {},
  } as unknown as Parameters<typeof api.createCaller>[0]);
}
beforeEach(() => {
  vi.resetAllMocks();
  transaction.mockImplementation(async work => work({ execute }));
  vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "false");
  vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
  db.getDb.mockResolvedValue({ execute: db.execute });
  db.execute.mockResolvedValue([
    { affectedRows: 1, warningStatus: 0 },
    undefined,
  ]);
  execute
    .mockResolvedValueOnce([[{ id: 47, status: "pending", revision: 2 }]])
    .mockResolvedValue([[]]);
});
afterEach(async () => {
  await tick();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
describe("real middleware, warehouse and operational procedures with isolated ports", () => {
  it.each([undefined, "false", "1", "TRUE"])(
    "preserves the original action and audit with flag %s",
    async flag => {
      vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", flag);
      vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "true");
      await expect(
        caller().warehouse.confirmDeliveryToWarehouse({ itemId: 13 })
      ).resolves.toEqual({ success: true });
      await tick();
      expect(db.updatePOItem).toHaveBeenCalledTimes(1);
      expect(db.createAuditLog).toHaveBeenCalledTimes(1);
      expect(db.getDb).not.toHaveBeenCalled();
    }
  );
  it("skips reads even with recording enabled", async () => {
    db.getAllWarehouses.mockResolvedValue([]);
    await caller("owner").warehouse.list();
    await tick();
    expect(db.getDb).not.toHaveBeenCalled();
  });
  it("returns a warehouse confirmation without waiting for a blocked audit store", async () => {
    let release!: () => void;
    db.execute.mockReturnValueOnce(
      new Promise(resolve => {
        release = () =>
          resolve([{ affectedRows: 1, warningStatus: 0 }, undefined]);
      })
    );
    try {
      const result = await caller().warehouse.confirmDeliveryToRequester({
        itemId: 42,
      });
      expect(result).toEqual({ success: true });
      await vi.waitFor(() => expect(db.execute).toHaveBeenCalledTimes(1));
      expect(event(db.execute.mock.calls[0]![0])).toMatchObject({
        action: "warehouse.confirmDeliveryToRequester",
        outcome: "success",
        entityId: 42,
        roleSnapshot: "warehouse",
      });
      expect(db.createAuditLog).toHaveBeenCalledOnce();
    } finally {
      release();
    }
  });
  it("keeps concurrent targets isolated and records an authorization denial without trusting the target", async () => {
    const manager = caller("owner").warehouse;
    await Promise.all([
      manager.confirmDeliveryToWarehouse({ itemId: 112 }),
      manager.confirmDeliveryToWarehouse({ itemId: 113 }),
    ]);
    await expect(
      caller("observer").warehouse.confirmDeliveryToWarehouse({ itemId: 999 })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await vi.waitFor(() => expect(db.execute).toHaveBeenCalledTimes(3));
    const rows = db.execute.mock.calls.map(([s]) => event(s));
    expect(
      rows
        .filter(r => r.outcome === "success")
        .map(r => r.entityId)
        .sort()
    ).toEqual([112, 113]);
    expect(rows.find(r => r.outcome === "denied")).toMatchObject({
      entityId: null,
      roleSnapshot: "observer",
      reasonCode: "FORBIDDEN",
    });
    expect(db.updatePOItem).toHaveBeenCalledTimes(2);
  });
  it("records a version conflict or validation failure without replaying or changing the error", async () => {
    await expect(
      caller().operationalIssues.approve({ id: 47, revision: 1 })
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(
      caller().operationalIssues.approve({ id: -1, revision: 1 })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await vi.waitFor(() => expect(db.execute).toHaveBeenCalledTimes(2));
    expect(db.execute.mock.calls.map(([s]) => event(s).reasonCode)).toEqual([
      "CONFLICT",
      "BAD_REQUEST",
    ]);
    expect(transaction).toHaveBeenCalledOnce();
    expect(execute).toHaveBeenCalledOnce();
  });
  it("does not roll back, retry or leak messages when the audit database fails", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    db.execute.mockRejectedValueOnce(new Error("hidden-db-error"));
    await expect(
      caller().operationalIssues.approve({ id: 47, revision: 2 })
    ).resolves.toEqual({ success: true });
    await vi.waitFor(() =>
      expect(warning).toHaveBeenCalledWith("[TimestampAudit]", "unavailable")
    );
    expect(transaction).toHaveBeenCalledOnce();
    expect(execute).toHaveBeenCalledTimes(3);
    expect(db.execute).toHaveBeenCalledOnce();
    expect(event(db.execute.mock.calls[0]![0])).toMatchObject({
      action: "operationalIssues.approve",
      outcome: "success",
      entityId: 47,
    });
    expect(JSON.stringify(warning.mock.calls)).not.toContain("hidden-db-error");
  });
});
describe("bounded delivery", () => {
  it("bounds pending events including the active write, recovers and never retries an unknown error", async () => {
    let release!: () => void;
    const blocked = new Promise<void>(resolve => {
      release = resolve;
    });
    const warn = vi.fn();
    const queue = createAuditWriter(async () => ({ execute: vi.fn() }), warn);
    const appendTo = vi
      .fn(async () => "inserted" as const)
      .mockImplementationOnce(async () => {
        await blocked;
        throw Error("hidden");
      });
    queue.enqueue({ appendTo });
    await tick();
    for (let i = 0; i < 256; i++) queue.enqueue({ appendTo });
    expect(appendTo).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith("full");
    release();
    await tick();
    expect(appendTo).toHaveBeenCalledTimes(256);
    expect(warn).toHaveBeenCalledWith("unavailable");
    queue.enqueue({ appendTo });
    await tick();
    expect(appendTo).toHaveBeenCalledTimes(257);
  });
  it("tolerates rejected imports, duplicate keys and a throwing logger", async () => {
    const connect = vi
      .fn()
      .mockRejectedValueOnce(Error("hidden"))
      .mockRejectedValueOnce(Error("secret"))
      .mockResolvedValue({});
    const warn = vi.fn(() => {
      throw Error("logger");
    });
    const queue = createAuditWriter(connect, warn);
    const appendTo = vi.fn(async () => "duplicate" as const);
    for (let i = 0; i < 3; i++) queue.enqueue({ appendTo });
    await tick();
    expect(appendTo).toHaveBeenCalledOnce();
    expect(warn.mock.calls).toEqual([
      ["unavailable"],
      ["unavailable"],
      ["duplicate"],
    ]);
  });
});

describe("batch outcomes from returned rows", () => {
  const transfer = "transfers.createBatch";
  const purchase = "purchasePackages.submitPackageBatch";
  const target = { batchId: 45, batchNumber: "TRB-2026-000045" };
  const pack = { packageId: 23 };
  const sentOrder = { poNumber: "PR-2026-000007", batchId: 34, itemCount: 7 };
  const skippedOrder = {
    poNumber: "PR-2026-000008",
    reason: "private error description",
  };
  const reply = {
    success: true,
    submissionNumber: "PB-2026-00023-1",
    sent: [sentOrder],
    skipped: [],
    pricingDocumentArchived: false,
  };
  const transferInput = (count: number) => ({
    items: Array.from({ length: count }, () => ({
      fromInventoryId: 7,
      quantity: 3,
      lotTrackingToken: "private-token",
    })),
  });
  it.each([
    [10, 10, "success", null],
    [10, 7, "not_completed", "PARTIAL"],
    [10, 0, "failure", "ALL_ITEMS_FAILED"],
    [20, 1, "not_completed", "PARTIAL"],
  ] as const)(
    "counts %i transfer rows with %i successes, independent of units and warnings",
    (total, ok, outcome, reasonCode) => {
      const { submit, events, warn } = fixture();
      const results = Array.from({ length: total }, (_, i) => ({
        fromInventoryId: 7,
        success: i < ok,
        categoryMismatch: i === 0,
        message: "private message",
        lotCode: "private lot",
      }));
      const row = submit(transfer, transferInput(total), {
        ...target,
        results,
      });
      expect(row).toMatchObject({
        entityId: 45,
        referenceNumber: target.batchNumber,
        outcome,
        reasonCode,
        beforeJson: null,
      });
      expect(JSON.parse(row!.afterJson!)).toEqual({
        totalItems: total,
        succeededItems: ok,
        failedItems: total - ok,
      });
      expect(events).toHaveLength(1);
      expect(JSON.stringify(events)).not.toContain("private");
      expect(warn).not.toHaveBeenCalled();
    }
  );
  it.each([0, 2])(
    "counts visible orders, not items, even with archive warning and %i skips",
    skips => {
      const { submit, events } = fixture();
      const sent = Array.from({ length: 3 }, (_, index) => ({
        ...sentOrder,
        batchId: 34 + index,
        poNumber: "PR-2026-10000" + index,
      }));
      const skipped = Array.from({ length: skips }, (_, index) => ({
        ...skippedOrder,
        poNumber: "PR-2026-20000" + index,
      }));
      const row = submit(purchase, pack, { ...reply, sent, skipped });
      expect(row).toMatchObject({
        entityId: 23,
        referenceNumber: reply.submissionNumber,
        outcome: skips ? "not_completed" : "success",
        reasonCode: skips ? "PARTIAL" : null,
      });
      expect(JSON.parse(row!.afterJson!)).toEqual({
        totalOrders: 3 + skips,
        sentOrders: 3,
        skippedOrders: skips,
      });
      expect(events).toHaveLength(1);
      expect(JSON.stringify(events)).not.toMatch(
        /private|PR-2026|itemCount|batchId|pricingDocumentArchived/
      );
    }
  );
  it("requires complete transfer evidence without invoking getters", () => {
    const getter = vi.fn(() => true);
    const good = { success: true };
    const hidden = Object.defineProperty({}, "success", { get: getter });
    const cases: [unknown, unknown][] = [
      [transferInput(0), []],
      [transferInput(2), [good]],
      [transferInput(1), [good, good]],
      [transferInput(21), Array(21).fill(good)],
      [transferInput(1), new Array(1)],
      [transferInput(1), [{ success: 1 }]],
      [transferInput(1), [hidden]],
      [{}, [good]],
      [transferInput(1), undefined],
      [transferInput(1), Object.defineProperty([], "0", { get: getter })],
    ];
    for (const [input, results] of cases) {
      const { submit, events } = fixture();
      expect(submit(transfer, input, { ...target, results })).toMatchObject({
        outcome: "not_completed",
        reasonCode: "INCOMPLETE",
        afterJson: null,
      });
      expect(events).toHaveLength(1);
    }
    expect(getter).not.toHaveBeenCalled();
  });
  it("does not label ambiguous package results as sent", () => {
    for (const patch of [
      { sent: [] },
      { sent: [], skipped: [skippedOrder] },
      { sent: [{ ...sentOrder, batchId: null }] },
      { sent: [{ ...sentOrder, itemCount: 0 }] },
      { sent: new Array(1) },
      { skipped: [null] },
      { skipped: undefined },
      { success: false },
    ]) {
      const { submit, events } = fixture();
      expect(submit(purchase, pack, { ...reply, ...patch })).toMatchObject({
        outcome: "not_completed",
        reasonCode: "INCOMPLETE",
        afterJson: null,
      });
      expect(events).toHaveLength(1);
    }
  });
  it("keeps thrown errors and denied requests free of ids, row counts and unverified references", () => {
    const { begin, events } = fixture();
    for (const path of [transfer, purchase]) {
      for (const code of [
        "BAD_REQUEST",
        "FORBIDDEN",
        "INTERNAL_SERVER_ERROR",
      ]) {
        const a = begin(path, actor)!;
        a.capture!({ ...pack, ...transferInput(1) });
        a.finish({ ok: false, error: { code } });
        expect(events.at(-1)).toMatchObject({
          outcome: code === "FORBIDDEN" ? "denied" : "failure",
          reasonCode: code === "INTERNAL_SERVER_ERROR" ? "RPC_ERROR" : code,
          entityId: null,
          referenceNumber: null,
          afterJson: null,
        });
      }
    }
    expect(events).toHaveLength(6);
  });
  it("keeps concurrent transfer attempts independent and requires an actual batch id", () => {
    const { begin, events } = fixture(),
      a = begin(transfer, actor)!,
      b = begin(transfer, actor)!;
    a.capture!(transferInput(2));
    b.capture!(transferInput(1));
    b.finish({ ok: true, data: { ...target, results: [{ success: true }] } });
    a.finish({
      ok: true,
      data: {
        ...target,
        batchId: null,
        results: [{ success: true }, { success: false }],
      },
    });
    expect(events[0]).toMatchObject({ outcome: "success", entityId: 45 });
    expect(events[1]).toMatchObject({
      outcome: "not_completed",
      reasonCode: "INCOMPLETE",
      entityId: null,
      afterJson: null,
    });
    expect(events).toHaveLength(2);
  });
});

describe("strict batch count validation", () => {
  const transfer = "transfers.createBatch",
    purchase = "purchasePackages.submitPackageBatch";
  const policy = {
    category: "transaction" as const,
    reasons: [
      "PARTIAL",
      "ALL_ITEMS_FAILED",
      "INCOMPLETE",
      "RPC_ERROR",
      "FORBIDDEN",
    ],
  };
  const audit = createTimestampAudit({
    enabled: true,
    policies: {
      [transfer]: { ...policy, entityType: "transfer_batch" },
      [purchase]: { ...policy, entityType: "purchase_package" },
      "ticketTeamExecution.transferFromForm": {
        ...policy,
        entityType: "transfer_batch",
      },
    },
  });
  const principal = {
    actor: { kind: "user" as const, id: 27, role: "warehouse" as const },
  };
  const rows = { totalItems: 2, succeededItems: 1, failedItems: 1 };
  const orders = { totalOrders: 2, sentOrders: 1, skippedOrders: 1 };
  const partial = {
    outcome: "not_completed" as const,
    reasonCode: "PARTIAL",
    entityId: 4,
  };
  function state(action: string, input: unknown) {
    return audit.begin(action, principal).finish(input as never).state;
  }
  it("accepts only verified per-action counts without broadening general snapshots", () => {
    expect(state(transfer, { ...partial, batchCounts: rows })).toBe("ready");
    expect(state(purchase, { ...partial, batchCounts: orders })).toBe("ready");
    for (const [path, counts, wrong] of [
      [transfer, rows, orders],
      [purchase, orders, rows],
    ] as const) {
      for (const invalid of [
        { ...partial, batchCounts: wrong },
        { ...partial, batchCounts: { ...counts, reason: "private" } },
        { ...partial, batchCounts: counts, after: { quantity: 1 } },
        { ...partial, batchCounts: counts, before: { status: "partial" } },
        { ...partial, batchCounts: counts, entityId: undefined },
        { ...partial, reasonCode: "INCOMPLETE", batchCounts: counts },
        { outcome: "success", entityId: 4, batchCounts: counts },
        { outcome: "success", entityId: 4 },
        { outcome: "denied", reasonCode: "FORBIDDEN", batchCounts: counts },
        { outcome: "failure", reasonCode: "RPC_ERROR", batchCounts: counts },
      ])
        expect(state(path, invalid)).toBe("invalid");
    }
    expect(
      state("ticketTeamExecution.transferFromForm", {
        ...partial,
        batchCounts: rows,
      })
    ).toBe("invalid");
    expect(
      state("ticketTeamExecution.transferFromForm", { ...partial, after: rows })
    ).toBe("invalid");
  });
  it("rejects inconsistent totals and fabricated complete failures", () => {
    for (const batchCounts of [
      { ...rows, failedItems: 2 },
      { ...rows, succeededItems: 0.5, failedItems: 1.5 },
      { ...rows, totalItems: 21, failedItems: 20 },
      { ...rows, failedItems: -1, totalItems: 0 },
    ])
      expect(state(transfer, { ...partial, batchCounts })).toBe("invalid");
    for (const batchCounts of [
      { ...orders, totalOrders: 3 },
      { ...orders, sentOrders: 0, skippedOrders: 2 },
    ]) {
      expect(state(purchase, { ...partial, batchCounts })).toBe("invalid");
    }
    const failed = {
      outcome: "failure",
      entityId: 4,
      reasonCode: "ALL_ITEMS_FAILED",
    };
    expect(state(transfer, { ...failed, batchCounts: rows })).toBe("invalid");
    expect(state(transfer, failed)).toBe("invalid");
    expect(state(purchase, { ...failed, batchCounts: orders })).toBe("invalid");
  });
});

describe("isolated warehouse confirmation during a temporary audit failure", () => {
  it("retries only the frozen stamp without replaying the RPC, stock update or legacy audit", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      db.execute.mockRejectedValueOnce({
        cause: { code: "ECONNRESET", message: "secret" },
      });
      await expect(
        caller().warehouse.confirmDeliveryToWarehouse({ itemId: 13 })
      ).resolves.toEqual({ success: true });
      await tick();
      expect(db.execute).toHaveBeenCalledOnce();
      await vi.advanceTimersByTimeAsync(250);
      expect(db.execute).toHaveBeenCalledTimes(2);
      const [first, retry] = db.execute.mock.calls.map(([s]) => event(s));
      expect(first).toMatchObject({
        entityId: 13,
        outcome: "success",
        eventId: expect.any(String),
      });
      expect(retry).toEqual(first);
      expect(db.updatePOItem).toHaveBeenCalledOnce();
      expect(db.createAuditLog).toHaveBeenCalledOnce();
      expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("warehouse evidence on the existing timestamp", () => {
  it("keeps the order ID and a single returned document, including repeated delivery results", () => {
    const { submit, events } = fixture();
    for (const [path, ref] of [
      ["operationalIssues.issue", delivery.deliveryNumber],
      ["operationalIssues.issuePrepared", delivery.deliveryNumber],
      ["operationalIssues.returnMaterial", returned.returnNumber],
      ["invoiceDraft.createDraft", receipt.receiptNumber],
    ] as const) {
      const [input, data] = samples[path]!;
      if (typeof input !== "object") throw Error("expected a document request");
      expect(
        submit(path, { ...input, referenceNumber: "PR-2026-0001" }, data)
      ).toMatchObject({
        entityId: 23,
        outcome: "success",
        referenceNumber: ref,
      });
    }
    const old = {
      deliveryDocumentId: 34,
      deliveryNumber: delivery.deliveryNumber,
      orderItemId: 7,
      notes: "private",
    };
    expect(
      submit("operationalIssues.issue", { orderId: 23, itemId: 7 }, old)
    ).toMatchObject({ entityId: 23, referenceNumber: delivery.deliveryNumber });
    expect(
      submit(
        "operationalIssues.issue",
        { orderId: 23, itemId: 7 },
        { orderId: 23, itemId: 7, documents: [delivery] }
      )
    ).toMatchObject({ referenceNumber: delivery.deliveryNumber });
    expect(JSON.stringify(events)).not.toMatch(/private|PR-2026-0001/);
  });
  it("does not attach the first receipt or delivery to a whole group", () => {
    const { submit } = fixture();
    const other = {
      ...delivery,
      deliveryDocumentId: 35,
      deliveryNumber: "DLV-2026-0035",
    };
    for (const path of [
      "operationalIssues.issue",
      "operationalIssues.issuePrepared",
    ]) {
      expect(
        submit(
          path,
          { orderId: 23, itemId: 7 },
          { orderId: 23, itemId: 7, documents: [delivery, other] }
        )
      ).toMatchObject({
        entityId: 23,
        outcome: "success",
        referenceNumber: null,
      });
    }
    expect(
      submit(
        "invoiceDraft.createDraft",
        { purchaseOrderId: 23 },
        {
          drafts: [
            receipt,
            { ...receipt, receiptId: 56, receiptNumber: "RCV-2026-0056" },
          ],
        }
      )
    ).toMatchObject({
      entityId: 23,
      outcome: "success",
      referenceNumber: null,
    });
  });
  it("separates skipped duplicate invoices from new receipts without recording their contents", () => {
    const { submit, events } = fixture();
    const duplicate = {
      status: "duplicate",
      existingId: 7,
      invoiceNumber: "private",
    };
    const created = {
      ...receipt,
      vendorName: "private",
      invoiceNumber: "private",
    };
    for (const drafts of [
      [duplicate, created],
      [created, duplicate],
      [duplicate],
    ]) {
      expect(
        submit("invoiceDraft.createDraft", { purchaseOrderId: 23 }, { drafts })
      ).toMatchObject({
        entityId: 23,
        outcome: "not_completed",
        reasonCode: drafts.length === 1 ? "NO_NEW_DRAFT" : "PARTIAL",
        referenceNumber: null,
      });
    }
    expect(JSON.stringify(events)).not.toContain("private");
  });
  it("requires reliable evidence for every draft and never invokes a getter", () => {
    const { submit } = fixture();
    const get = vi.fn(() => receipt);
    for (const drafts of [
      undefined,
      [],
      new Array(2),
      Object.defineProperty([], "0", { get }),
      [receipt, {}],
      [{ ...receipt, receiptNumber: "PR-2026-0099" }],
      [{ ...receipt, receiptId: 0 }],
      [{ status: "created" }],
      [receipt, receipt],
    ]) {
      expect(
        submit("invoiceDraft.createDraft", { purchaseOrderId: 23 }, { drafts })
      ).toMatchObject({
        outcome: "not_completed",
        reasonCode: "INCOMPLETE",
        referenceNumber: null,
      });
    }
    expect(get).not.toHaveBeenCalled();
  });
  it("keeps incomplete deliveries, wrong orders and unrelated return documents unconfirmed", () => {
    const { submit } = fixture();
    for (const data of [
      {},
      delivery,
      { orderId: 23, documents: [] },
      { orderId: 99, documents: [delivery] },
      { orderId: 23, documents: [delivery, delivery] },
      { orderId: 23, documents: [delivery, {}] },
      { orderId: 23, documents: [{ ...delivery, executionId: 99 }] },
    ]) {
      expect(
        submit("operationalIssues.issuePrepared", { orderId: 23 }, data)
      ).toMatchObject({
        outcome: "not_completed",
        reasonCode: "INCOMPLETE",
        referenceNumber: null,
      });
    }
    for (const data of [
      {},
      { ...delivery, deliveryNumber: "RTN-2026-0001" },
      { ...delivery, executionSource: "ticket" },
      { ...delivery, deliveryDocumentId: -1 },
      { ...delivery, documents: null },
    ]) {
      expect(
        submit("operationalIssues.issue", { orderId: 23, itemId: 7 }, data)
      ).toMatchObject({
        outcome: "not_completed",
        reasonCode: "INCOMPLETE",
        referenceNumber: null,
      });
    }
    for (const data of [
      {},
      { ...returned, sourceDeliveryDocumentId: 98 },
      { ...returned, returnType: "supplier" },
      { ...returned, returnNumber: "DLV-2026-0034" },
    ]) {
      expect(
        submit(
          "operationalIssues.returnMaterial",
          { orderId: 23, deliveryDocumentId: 34 },
          data
        )
      ).toMatchObject({
        outcome: "not_completed",
        reasonCode: "INCOMPLETE",
        referenceNumber: null,
      });
    }
    expect(
      submit(
        "operationalIssues.issue",
        { orderId: 23, itemId: 7 },
        { ...delivery, success: false }
      )
    ).toMatchObject({
      outcome: "not_completed",
      reasonCode: "DECLINED",
      referenceNumber: null,
    });
  });
});
