import { setImmediate as tick } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { router } from "../_core/trpc";
import type { TrpcContext } from "../_core/context";
import { createTransactionObserver } from "../services/timestamp-audit/observer";
import { createTimestampAudit } from "../services/timestamp-audit/service";
import { pscmDraftPricingRouter } from "../routers/pscm-draft-pricing";
import { pscmFulfillmentRouter } from "../routers/purchase/pscm-fulfillment.router";
import { pscmEvidence } from "../services/timestamp-audit/pscm-result";

const port = vi.hoisted(() => ({
  execute: vi.fn(),
  getDb: vi.fn(),
  transaction: vi.fn(),
  issue: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({
  getDb: port.getDb,
  withTransaction: port.transaction,
}));
vi.mock("../_core/db", () => ({}));
vi.mock("../_core/db/warehouse-returns", () => ({ issueDelivery: port.issue }));
vi.mock("../_core/inventory-lots", () => ({
  isInventoryLotsEnabled: () => true,
}));
vi.mock("../_core/catalog-unit-governance", () => ({
  getActiveCatalogUnitCanonicalName: async (v: string) => v,
}));
vi.mock("../services/pscm/fulfillment-read", () => ({
  listPscmReady: vi.fn(),
}));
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

const app = router({
  pscmDraftPricing: pscmDraftPricingRouter,
  pscmFulfillment: pscmFulfillmentRouter,
});
const api = (role: string, id = 8) => app.createCaller(identity(id, role));
const pricePath = "pscmDraftPricing.price",
  issuePath = "pscmFulfillment.issue";
const price = { id: 23, revision: 2, key: "a".repeat(64), unitCost: 127.45 };
const issue = {
  purchaseOrderItemId: 73,
  lotId: 31,
  quantity: 1,
  deliveredToId: 6,
  operationKey: "ab123456-0000-4000-8000-000000000001",
};
const deliveryNumber = "DLV-2026-330124";
const draftNumber = "MR-26-11-0008";
const pricingStatus = "draft_price_acknowledged",
  issueStatus = "delivery_acknowledged";
const draft = () => ({
  id: price.id,
  number: draftNumber,
  revision: 2,
  payload: { items: [{ key: price.key }] },
  quotes: [],
});
let record = draft();
const legacyAudit = vi.fn(),
  update = vi.fn(),
  execute = vi.fn();
const pricingTx = {
  select: () => ({
    from: () => ({ where: () => ({ for: async () => [record] }) }),
  }),
  update: () => ({
    set: (values: object) => ({
      where: async () => {
        update(values);
        Object.assign(record, values);
      },
    }),
  }),
  insert: () => ({ values: legacyAudit }),
};
const transaction = vi.fn();
function warehouseRows(replay?: object) {
  const rows = [
    { id: 8, role: "warehouse", isActive: 1 },
    {
      purchaseOrderId: 10,
      status: "delivered_to_warehouse",
      reviewRole: "construction_procurement_manager",
      requestedQuantity: 2,
      orderUnit: "Piece",
      orderStatus: "received",
      siteId: 1,
      sectionId: 2,
    },
    replay,
  ];
  if (!replay)
    rows.push(
      { id: 6 },
      { inventoryId: 22 },
      { quantity: 6, isFrozen: 0 },
      {
        balance: 6,
        remainingQuantity: 6,
        trackingToken: "private token",
        specificationStatus: "approved",
        purchaseUnit: "Piece",
        issueUnit: "Piece",
        conversionFactor: 1,
      },
      { total: 0, fromLot: 0 },
      undefined
    );
  for (const row of rows) execute.mockResolvedValueOnce([row ? [row] : []]);
}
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
  record = draft();
  transaction.mockImplementation(work => work(pricingTx));
  port.getDb.mockResolvedValue({ execute: port.execute, transaction });
  port.execute.mockResolvedValue([
    { affectedRows: 1, warningStatus: 0 },
    undefined,
  ]);
  port.transaction.mockImplementation(work => work({ execute }));
  port.issue.mockResolvedValue({ deliveryDocumentId: 55, deliveryNumber });
});
afterEach(async () => {
  await tick();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
const after = (e: Record<string, unknown>) => JSON.parse(String(e.afterJson));
const waitForEntries = async (n: number) => {
  await vi.waitFor(() => expect(entries()).toHaveLength(n));
  return entries();
};
describe("CMMS timestamps for PSCM", () => {
  it("captures the actual draft number, revision and actor without modifying the price reply or writing another quote on replay", async () => {
    const first = await api("delegate_manager").pscmDraftPricing.price(price);
    expect(first).toEqual({ saved: true });
    expect(Reflect.ownKeys(first)).toEqual(["saved"]);
    await expect(
      api("owner", 9).pscmDraftPricing.price(price)
    ).resolves.toEqual(first);
    expect(update).toHaveBeenCalledOnce();
    expect(legacyAudit).toHaveBeenCalledOnce();
    expect(legacyAudit.mock.calls[0]![0].newValues).toMatchObject({
      unitCost: price.unitCost,
      key: price.key,
    });
    const events = await waitForEntries(2);
    expect(events.map(e => e.userId)).toEqual([8, 9]);
    events.forEach((e, index) => {
      expect(e).toMatchObject({
        actionCode: pricePath,
        entityType: "pscm_draft_pricing",
        entityId: price.id,
        referenceNumber: draftNumber,
        outcome: "success",
      });
      expect(after(e)).toEqual({
        status: pricingStatus,
        revision: 2,
        replayed: index === 1,
      });
    });
    expect(events[0]!.eventId).not.toBe(events[1]!.eventId);
    for (const value of [
      price.key,
      String(price.unitCost),
      "private manager",
      "pricedAt",
    ])
      expect(JSON.stringify(events)).not.toContain(value);
  });
  it("keeps the id but drops unreviewed draft text and never reads a second time for the reference", async () => {
    record.number = "private draft";
    await api("admin").pscmDraftPricing.price(price);
    const [event] = await waitForEntries(1);
    expect(event).toMatchObject({
      entityId: price.id,
      referenceNumber: null,
      outcome: "success",
    });
    expect(JSON.stringify(event)).not.toContain("private");
    expect(transaction).toHaveBeenCalledOnce();
  });
  it("uses the actual item and delivery, grouping retries without a second issue or a raw operation key", async () => {
    warehouseRows();
    warehouseRows({ ...issue, deliveryNumber });
    const caller = api("warehouse").pscmFulfillment;
    const first = await caller.issue(issue);
    expect(first).toEqual({ deliveryNumber });
    expect(Reflect.ownKeys(first)).toEqual(["deliveryNumber"]);
    await expect(
      caller.issue({ ...issue, operationKey: issue.operationKey.toUpperCase() })
    ).resolves.toEqual(first);
    expect(port.issue).toHaveBeenCalledOnce();
    const events = await waitForEntries(2);
    events.forEach((e, index) => {
      expect(e).toMatchObject({
        actionCode: issuePath,
        userId: 8,
        entityType: "purchase_order_item",
        entityId: issue.purchaseOrderItemId,
        referenceNumber: deliveryNumber,
        outcome: "success",
      });
      expect(after(e)).toEqual({ status: issueStatus, replayed: index === 1 });
    });
    expect(events[0]!.eventId).not.toBe(events[1]!.eventId);
    expect(events[0]!.correlationId).toBe(events[1]!.correlationId);
    for (const value of [
      issue.operationKey,
      issue.operationKey.toUpperCase(),
      "private token",
      "deliveredToId",
      "lotId",
      "quantity",
    ])
      expect(JSON.stringify(events)).not.toContain(value);
  });
  it("preserves conflicts and authorization and never identifies a failed item as successful", async () => {
    await expect(
      api("warehouse").pscmDraftPricing.price(price)
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      api("delegate_manager").pscmFulfillment.issue(issue)
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      api("admin").pscmDraftPricing.price({ ...price, revision: 3 })
    ).rejects.toMatchObject({ code: "CONFLICT" });
    Object.assign(record, { quotes: [{ key: price.key, unitCost: 1 }] });
    await expect(
      api("admin").pscmDraftPricing.price(price)
    ).rejects.toMatchObject({ code: "CONFLICT" });
    warehouseRows({ ...issue, quantity: 99, deliveryNumber });
    await expect(
      api("warehouse").pscmFulfillment.issue(issue)
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(update).not.toHaveBeenCalled();
    expect(port.issue).not.toHaveBeenCalled();
    const events = await waitForEntries(5);
    for (let index = 0; index < events.length; index++)
      expect(events[index]).toMatchObject({
        outcome: index < 2 ? "denied" : "failure",
        entityId: null,
        referenceNumber: null,
        afterJson: null,
      });
    expect(events.map(e => e.reasonCode)).toEqual([
      "FORBIDDEN",
      "FORBIDDEN",
      "CONFLICT",
      "CONFLICT",
      "CONFLICT",
    ]);
  });
  it("does not claim success when the transaction fails after the result was prepared", async () => {
    transaction.mockImplementationOnce(async work => {
      await work(pricingTx);
      throw Error("private rollback");
    });
    await expect(api("owner").pscmDraftPricing.price(price)).rejects.toThrow();
    const [event] = await waitForEntries(1);
    expect(event).toMatchObject({
      outcome: "failure",
      entityId: null,
      referenceNumber: null,
      afterJson: null,
    });
    expect(JSON.stringify(event)).not.toContain("private");
  });
  it("requires proof of completion, ignores injected flags and excludes queries", () => {
    for (const [path, args, data] of [
      [pricePath, price, { saved: false }],
      [pricePath, price, { saved: true, partial: true }],
      [pricePath, {}, { saved: true }],
      [issuePath, issue, {}],
      [issuePath, issue, { deliveryNumber: "private" }],
      [issuePath, issue, { deliveryNumber, success: false }],
      [
        pricePath,
        price,
        { saved: true, replayed: true, draftNumber, revision: 2 },
      ],
      [issuePath, issue, { deliveryNumber, replayed: false }],
    ] as const) {
      const a = begin(path, actor)!;
      a.capture!(args);
      a.finish({ ok: true, data });
      a.finish({ ok: false });
    }
    const events = entries();
    expect(events).toHaveLength(8);
    for (const e of events.slice(0, 6))
      expect(e).toMatchObject({
        outcome: "not_completed",
        entityId: null,
        referenceNumber: null,
        afterJson: null,
      });
    expect(events[6]!.referenceNumber).toBeNull();
    expect(after(events[6]!)).toEqual({ status: pricingStatus });
    expect(after(events[7]!)).toEqual({ status: issueStatus });
    for (const name of [
      "pscmDraftPricing.list",
      "pscmDraftPricing.detail",
      "pscmFulfillment.ready",
      "pscmFulfillment.recipients",
    ])
      expect(begin(name, actor)).toBeUndefined();
  });
  it("validates targets, references and typed fields again at the writer", () => {
    for (const [path, type, status, referenceNumber] of [
      [pricePath, "pscm_draft_pricing", pricingStatus, draftNumber],
      [issuePath, "purchase_order_item", issueStatus, deliveryNumber],
    ] as const) {
      const finish = (
        extra: Record<string, unknown>,
        entityType: string = type
      ) =>
        createTimestampAudit({
          enabled: true,
          policies: {
            [path]: {
              category: "transaction",
              entityType,
              statuses: [status],
              reasons: ["CONFLICT"],
            },
          },
        })
          .begin(path, { actor: { kind: "user", id: 8, role: "admin" } })
          .finish({
            outcome: "success",
            entityId: 23,
            referenceNumber,
            after: { status },
            ...extra,
          }).state;
      expect(finish({})).toBe("ready");
      expect(finish({}, "ticket")).toBe("invalid");
      for (const extra of [
        { entityId: undefined },
        { after: undefined },
        { before: { status } },
        { after: { status, unitCost: 1 } },
        { after: { status, lotId: 31 } },
        { after: { status, replayed: "true" } },
        { referenceNumber: path === pricePath ? deliveryNumber : draftNumber },
        {
          outcome: "failure",
          reasonCode: "CONFLICT",
          entityId: undefined,
          after: undefined,
        },
      ])
        expect(finish(extra)).toBe("invalid");
      if (path === issuePath)
        expect(finish({ referenceNumber: undefined })).toBe("invalid");
    }
  });
  it("leaves both replies unmarked by default and never retries a delivery on audit failure", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", undefined);
    const result = await api("admin").pscmDraftPricing.price(price);
    warehouseRows();
    const receipt = await api("warehouse").pscmFulfillment.issue(issue);
    expect(pscmEvidence(result)).toBeUndefined();
    expect(pscmEvidence(receipt)).toBeUndefined();
    await tick();
    expect(port.execute).not.toHaveBeenCalled();
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    port.execute.mockRejectedValueOnce(Error("private"));
    warehouseRows();
    await expect(
      api("warehouse").pscmFulfillment.issue({
        ...issue,
        operationKey: "ab123456-0000-4000-8000-000000000002",
      })
    ).resolves.toEqual({ deliveryNumber });
    await vi.waitFor(() => expect(port.execute).toHaveBeenCalledOnce());
    expect(port.issue).toHaveBeenCalledTimes(2);
  });
});
