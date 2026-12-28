import { TRPCError } from "@trpc/server";
import { sql } from "drizzle-orm";
import { dispatchContext } from "../../../shared/operational-dispatch";
import { canCancelOperationalIssue, type OperationalActor, type OperationalLine } from "../../../shared/operational-issues";
import { executionRows as rows } from "./issue-reference";
import type { OperationalPorts } from "./service";

type Hold = { inventoryId: number; lotId: number; quantity: number };
function conflict(): never {
  throw new TRPCError({ code: "CONFLICT", message: "تغيّر المتاح أو الحجز، حدّث الطلب وراجع الكميات" });
}

// Current reads and conditional writes, including when the connection uses REPEATABLE READ.
export async function changeReservations(tx: any, lots: Hold[], action: "hold" | "release") {
  for (const lot of lots.slice().sort((a,b) => a.inventoryId - b.inventoryId || a.lotId - b.lotId)) {
    const qty = lot.quantity.toFixed(3);
    const [result] = await tx.execute(action === "hold"
      ? sql`UPDATE inventory_lot_balances SET operationalReserved=operationalReserved+${qty}
            WHERE inventoryId=${lot.inventoryId} AND lotId=${lot.lotId} AND quantity-operationalReserved>=${qty}`
      : sql`UPDATE inventory_lot_balances SET operationalReserved=operationalReserved-${qty}
            WHERE inventoryId=${lot.inventoryId} AND lotId=${lot.lotId} AND operationalReserved>=${qty}`);
    if (Number(result.affectedRows) !== 1) conflict();
  }
}

// The locked order owns exactly the allocation saved at creation. Older orders hold nothing.
export async function releaseOrderReservations(tx: any, lines: OperationalLine[]) {
  const lots = lines.flatMap(line => {
    const reserved = dispatchContext(line.dispatchContext)?.reservedLots;
    if (!reserved) return [];
    if (reserved.reduce((sum, lot) => sum + Math.round(lot.quantity * 1000), 0) !== Math.round(Number(line.quantity) * 1000)) conflict();
    return reserved;
  });
  await changeReservations(tx, lots, "release");
}

export async function cancelOperationalIssue(ports: OperationalPorts, actor: OperationalActor,
  input: { id: number; revision: number; reason: string }) {
  if (actor.isActive !== 1 || !canCancelOperationalIssue(actor.role)) throw new TRPCError({ code: "FORBIDDEN" });
  const reason = input.reason.trim();
  if (!reason || reason.length > 500) throw new TRPCError({ code: "BAD_REQUEST" });
  const db = await ports.database();
  return db.transaction(async (tx: any) => {
    const [current] = await rows(tx, sql`SELECT id,role,isActive FROM users WHERE id=${actor.id} FOR UPDATE`);
    if (current?.role !== actor.role || Number(current.isActive) !== 1) throw new TRPCError({ code: "FORBIDDEN" });
    const [order] = await rows(tx, sql`SELECT * FROM operational_issue_orders WHERE id=${input.id} FOR UPDATE`);
    if (!order) throw new TRPCError({ code: "NOT_FOUND" });
    if (!["pending", "approved"].includes(order.status) || Number(order.revision) !== input.revision)
      throw new TRPCError({ code: "CONFLICT", message: "تغيّرت حالة الطلب، حدّث الصفحة" });
    const deliveries = await rows(tx, sql`SELECT d.id FROM operational_issue_deliveries d
      JOIN operational_issue_items i ON i.id=d.orderItemId WHERE i.orderId=${input.id} LIMIT 1 FOR UPDATE`);
    if (deliveries.length) throw new TRPCError({ code: "CONFLICT", message: "لا يمكن إلغاء طلب سبق الصرف منه" });
    const lines = await rows(tx, sql`SELECT * FROM operational_issue_items WHERE orderId=${input.id} ORDER BY id FOR UPDATE`);
    await releaseOrderReservations(tx, lines);
    await tx.execute(sql`UPDATE operational_issue_orders SET status='cancelled',revision=revision+1,
      cancelledById=${actor.id},cancelledAt=CURRENT_TIMESTAMP,cancelReason=${reason} WHERE id=${input.id}`);
    await tx.execute(sql`INSERT INTO audit_logs (userId,action,entityType,entityId,oldValues,newValues)
      VALUES (${actor.id},'operational_issue_cancelled','operational_issue',${input.id},
      ${JSON.stringify({ status: order.status, revision: input.revision })},${JSON.stringify({ status: "cancelled", reason })})`);
    return { success: true };
  });
}
