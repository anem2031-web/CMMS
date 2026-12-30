import { TRPCError } from "@trpc/server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import {
  auditLogs, inventoryTransactions, purchaseOrderItems, purchaseOrders, users,
  warehouseReceiptItems, warehouseReceipts,
} from "../../../drizzle/schema";
import { assertCanPerformItemStatusAction } from "../../_core/authz/engine";
import { managementProcedure } from "../_shared/procedures";

const id = z.number().int().positive();
const selection = z.object({
  invoiceNumber: z.string().max(100).nullable(),
  items: z.array(z.object({ itemId: id, purchaseOrderId: id })).min(1).max(500),
});
type Transaction = <T>(run: (tx: any) => Promise<T>) => Promise<T>;
type SyncTicket = (orderId: number, actorId: number, note: string, tx: any) => Promise<void>;

function stale(): never {
  throw new TRPCError({ code: "CONFLICT", message: "تغيّرت بيانات التوريد أو سبق استلام أحد الأصناف. حدّث الصفحة وراجع الأصناف." });
}

// Both buttons submit exact item/parent pairs. Never update by invoice number alone.
export function createUndoWarehouseDelivery(transaction: Transaction, syncTicket: SyncTicket) {
  return managementProcedure.input(selection).mutation(async ({ ctx, input }) => {
    const account = ctx.authenticatedUser ?? ctx.user;
    if (account.id !== ctx.user.id || account.role !== ctx.user.role || Number(account.isActive) !== 1 ||
        !["senior_management", "admin", "owner"].includes(account.role)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "ليس لديك صلاحية التراجع عن التوريد" });
    }
    const expected = new Map(input.items.map(row => [row.itemId, row.purchaseOrderId]));
    const itemIds = Array.from(expected.keys()).sort((a, b) => a - b);
    const orderIds = Array.from(new Set(Array.from(expected.values()))).sort((a, b) => a - b);
    if (expected.size !== input.items.length || (!input.invoiceNumber && orderIds.length > 1)) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "تحديد أصناف التوريد غير صالح" });
    }

    return transaction(async tx => {
      const [actor] = await tx.select({ id: users.id, role: users.role, isActive: users.isActive })
        .from(users).where(eq(users.id, ctx.user.id)).for("update");
      if (!actor || actor.id !== ctx.user.id || actor.isActive !== 1 || actor.role !== ctx.user.role) {
        throw new TRPCError({ code: "FORBIDDEN", message: "تغيّرت صلاحية الحساب" });
      }
      const orders: { id: number; status: string; ticketId: number | null }[] = await tx.select({
        id: purchaseOrders.id, status: purchaseOrders.status, ticketId: purchaseOrders.ticketId,
      }).from(purchaseOrders).where(inArray(purchaseOrders.id, orderIds)).orderBy(asc(purchaseOrders.id)).for("update");
      if (orders.length !== orderIds.length || orders.some((po, i) =>
        po.id !== orderIds[i] || ["closed", "rejected", "draft"].includes(po.status))) stale();

      // The receipt writer also locks these items before checking confirmed receipts.
      const rows = await tx.select({
        id: purchaseOrderItems.id, purchaseOrderId: purchaseOrderItems.purchaseOrderId,
        status: purchaseOrderItems.status, supplierInvoiceNumber: purchaseOrderItems.supplierInvoiceNumber,
        receivedById: purchaseOrderItems.receivedById, receivedAt: purchaseOrderItems.receivedAt,
        receivedQuantity: purchaseOrderItems.receivedQuantity, deliveredAt: purchaseOrderItems.deliveredAt,
        deliveredQuantity: purchaseOrderItems.deliveredQuantity,
      }).from(purchaseOrderItems).where(inArray(purchaseOrderItems.id, itemIds))
        .orderBy(asc(purchaseOrderItems.id)).for("update");
      if (rows.length !== itemIds.length) stale();
      for (const row of rows) {
        if (row.purchaseOrderId !== expected.get(row.id) || row.status !== "delivered_to_warehouse" ||
            row.supplierInvoiceNumber !== input.invoiceNumber || row.deliveredAt || Number(row.deliveredQuantity) > 0) stale();
        assertCanPerformItemStatusAction("undoWarehouseDelivery", { role: actor.role, userId: actor.id }, row.status);
      }
      const confirmed = await tx.select({ id: warehouseReceiptItems.id }).from(warehouseReceiptItems)
        .innerJoin(warehouseReceipts, eq(warehouseReceipts.id, warehouseReceiptItems.receiptId))
        .where(and(inArray(warehouseReceiptItems.purchaseOrderItemId, itemIds), eq(warehouseReceipts.status, "confirmed")))
        .limit(1).for("update");
      if (confirmed.length) stale();
      // Legacy receipts can have a posted stock movement without a confirmed receipt row.
      const posted = await tx.select({ id: inventoryTransactions.id }).from(inventoryTransactions)
        .where(and(inArray(inventoryTransactions.purchaseOrderItemId, itemIds), eq(inventoryTransactions.type, "in")))
        .limit(1).for("update");
      if (posted.length) stale();

      // Keep purchase data and the warehouse photo for re-confirmation.
      const reset = { status: "purchased", supplierInvoiceNumber: null, receivedAt: null, receivedById: null, receivedQuantity: null } as const;
      await tx.update(purchaseOrderItems).set(reset).where(inArray(purchaseOrderItems.id, itemIds));
      const receivedOrders = orders.filter(po => po.status === "received").map(po => po.id);
      if (receivedOrders.length) {
        await tx.update(purchaseOrders).set({ status: "purchased" }).where(inArray(purchaseOrders.id, receivedOrders));
      }
      const logs = [];
      for (const row of rows) {
        logs.push({
          userId: actor.id, action: "undo_warehouse_delivery", entityType: "po_item", entityId: row.id,
          oldValues: row, newValues: { ...reset, purchaseOrderId: row.purchaseOrderId, groupSize: rows.length },
        });
      }
      await tx.insert(auditLogs).values(logs);
      for (const po of orders) {
        if (po.ticketId) await syncTicket(po.id, actor.id, "إعادة أصناف إلى التوريد للمستودع قبل إدخال المخزون", tx);
      }
      return { itemIds, orderIds };
    });
  });
}
