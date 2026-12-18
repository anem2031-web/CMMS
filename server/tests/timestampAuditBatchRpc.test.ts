import { it, expect, vi, beforeEach, afterEach } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { setImmediate as tick } from "node:timers/promises";
// Exercise the actual handlers and middleware, with in-memory substitutes for all I/O.
const port = vi.hoisted(() => ({
  write: vi.fn(),
  transfer: vi.fn(),
  legacy: vi.fn(),
  send: vi.fn(),
  archive: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({
  getDb: async () => ({ execute: port.write }),
}));
vi.mock("../_core/env", () => ({ ENV: {} }));
vi.mock("../_core/inventory-lots", () => ({
  isInventoryLotsEnabled: () => false,
}));
vi.mock("../_core/db", () => ({
  createAuditLog: port.legacy,
  createWarehouseTransferBatch: port.transfer,
  getPurchasePackageById: async () => ({
    id: 23,
    packageNumber: "PB-2026-00023",
  }),
  getPurchaseOrdersByPackage: async () => [
    { id: 1, poNumber: "PR-2026-000001" },
    { id: 2, poNumber: "PR-2026-000002" },
  ],
  createPurchasePackageSubmission: async () => ({ id: 34, subNumber: 1 }),
  createAttachment: port.archive,
}));
vi.mock("../_core/authz/guard", () => ({
  filterVisiblePurchaseOrders: async (_: unknown, orders: unknown[]) => orders,
}));
vi.mock("../routers/purchase/purchase-orders.router", () => ({
  submitPricedBatchForPO: port.send,
}));
vi.mock("../routers/purchase/ticket-purchase-workflow", () => ({}));
vi.mock("../routers/_shared/router-helpers", () => ({}));
vi.mock("../services/export/exportService", () => ({
  generatePurchaseRequestPDF: async () => Buffer.from("mock"),
}));
vi.mock("../services/pdf/accountingSignature", () => ({}));
vi.mock("../_core/storage", () => ({
  storagePut: async () => ({ key: "mock" }),
}));
vi.mock("../routers/purchase/translation-queue", () => ({}));
vi.mock("../services/translation/localizedMasterData", () => ({}));
vi.mock("../_core/authz/purchase-document", () => ({}));
vi.mock("../_core/db/document-list", () => ({}));
vi.mock("../services/delegate-pricing-bundles/unified-feature", () => ({}));
import { router } from "../_core/trpc";
import type { TrpcContext } from "../_core/context";
import { transfersRouter } from "../routers/inventory/transfers.router";
import { purchasePackagesRouter } from "../routers/purchase/purchase-packages.router";
const api = router({
  transfers: transfersRouter,
  purchasePackages: purchasePackagesRouter,
});
function caller(role: string) {
  return api.createCaller({
    user: { id: 14, role, isActive: 1 },
    req: { headers: {} },
    res: {},
  } as unknown as TrpcContext);
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
  vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "false");
  port.write.mockResolvedValue([
    { affectedRows: 1, warningStatus: 0 },
    undefined,
  ]);
});
afterEach(async () => {
  await tick();
  vi.unstubAllEnvs();
});
async function event() {
  await vi.waitFor(() => expect(port.write).toHaveBeenCalledOnce());
  const { sql, params } = new MySqlDialect().sqlToQuery(
    port.write.mock.calls[0][0]
  );
  const cols = /INSERT INTO timestamp_audit_events\s*\(([^)]+)\)/.exec(
    sql
  )![1]!;
  return Object.fromEntries(
    cols.split(",").map((c, i) => [c.trim(), params[i]])
  );
}
const input = {
  fromWarehouseId: 1,
  toWarehouseId: 2,
  items: [
    { fromInventoryId: 4, quantity: 1 },
    { fromInventoryId: 5, quantity: 2 },
  ],
};
const mixed = {
  batchId: 8,
  batchNumber: "TRB-2026-000008",
  results: [
    { success: true, fromInventoryId: 4 },
    { success: false, fromInventoryId: 5, message: "private" },
  ],
};
it.each([true, false])(
  "actual transfer procedure, enabled=%s",
  async enabled => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", enabled ? "true" : undefined);
    port.transfer.mockResolvedValue(mixed);
    await expect(
      caller("warehouse").transfers.createBatch(input)
    ).resolves.toEqual(mixed);
    expect(port.transfer).toHaveBeenCalledOnce();
    expect(port.legacy).toHaveBeenCalledOnce();
    await tick();
    if (!enabled) {
      expect(port.write).not.toHaveBeenCalled();
      return;
    }
    expect(await event()).toMatchObject({
      outcome: "not_completed",
      reasonCode: "PARTIAL",
      entityId: 8,
      afterJson: '{"totalItems":2,"succeededItems":1,"failedItems":1}',
    });
  }
);
it.each([true, false])(
  "actual package submission, enabled=%s",
  async enabled => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", enabled ? "true" : undefined);
    port.send
      .mockResolvedValueOnce({ batchId: 8, itemCount: 3 })
      .mockRejectedValueOnce(new Error("private problem"));
    const r = await caller("delegate").purchasePackages.submitPackageBatch({
      packageId: 23,
    });
    expect(r).toEqual({
      success: true,
      submissionNumber: "PB-2026-00023-1",
      subNumber: 1,
      pricingDocumentArchived: true,
      sent: [{ poNumber: "PR-2026-000001", batchId: 8, itemCount: 3 }],
      skipped: [{ poNumber: "PR-2026-000002", reason: "private problem" }],
    });
    expect(port.send).toHaveBeenCalledTimes(2);
    expect(port.archive).toHaveBeenCalledOnce();
    await tick();
    if (!enabled) {
      expect(port.write).not.toHaveBeenCalled();
      return;
    }
    expect(await event()).toMatchObject({
      outcome: "not_completed",
      reasonCode: "PARTIAL",
      entityId: 23,
      afterJson: '{"totalOrders":2,"sentOrders":1,"skippedOrders":1}',
    });
  }
);
it("actual all skipped reply is an error and never invents counts", async () => {
  port.send.mockRejectedValue(new Error("not ready"));
  await expect(
    caller("delegate").purchasePackages.submitPackageBatch({ packageId: 23 })
  ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(port.send).toHaveBeenCalledTimes(2);
  expect(port.archive).not.toHaveBeenCalled();
  expect(await event()).toMatchObject({
    outcome: "failure",
    reasonCode: "BAD_REQUEST",
    entityId: null,
    afterJson: null,
  });
});
it("still denies a warehouse user access to delegate submission", async () => {
  await expect(
    caller("warehouse").purchasePackages.submitPackageBatch({ packageId: 23 })
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(port.send).not.toHaveBeenCalled();
  expect(await event()).toMatchObject({
    outcome: "denied",
    entityId: null,
    afterJson: null,
  });
});
