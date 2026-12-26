import { TRPCError } from "@trpc/server";
import { sql } from "drizzle-orm";
import { custodyScope, CUSTODY_START } from "../../../shared/delegate-custody.ts";
import { rows, type CustodyTx } from "./numbering.ts";
import { readScopeChunks } from "../../_core/authz/read-batch.ts";

export type Actor = { id: number; role: string };
export const custodyEnabled = () => process.env.CUSTODY_CENTER_ENABLED === "true";
export function denied(): never {
  throw new TRPCError({ code: "FORBIDDEN", message: "لا تملك صلاحية الوصول إلى هذه البيانات." });
}
export async function authorize(tx: CustodyTx, actor: Actor, operation: "browse" | "archive" | "issue") {
  const scope = custodyScope(actor.role);
  if (
    scope === "none" ||
    (operation === "issue" && scope !== "issue") ||
    (operation === "browse" && scope === "own")
  )
    denied();
  const [fresh] = await rows<Actor>(tx, sql`SELECT id,role FROM users WHERE id=${actor.id} AND isActive=1`);
  if (!fresh || fresh.role !== actor.role) denied();
  return scope;
}

// The writer locks both users separately and checks the full bundle, line and return
// history again before insertion. This first pass also guards access to staged files.
export async function issueScope(tx: CustodyTx, actor: Actor, delegateId: number, ids: number[]) {
  if (custodyScope(actor.role) !== "issue" || !ids.length) return false;
  const found = await readScopeChunks(ids, chunk =>
    rows<{ id: number }>(
      tx,
      sql`
    SELECT r.id FROM warehouse_receipts r
    WHERE r.id IN (${sql.join(
      chunk.map(id => sql`${id}`),
      sql`,`
    )}) AND r.status='confirmed'
      AND r.purchaseOrderId IS NOT NULL AND r.invoiceDate>=${CUSTODY_START}
      AND EXISTS (SELECT 1 FROM warehouse_receipt_items l WHERE l.receiptId=r.id)
      AND NOT EXISTS (SELECT 1 FROM warehouse_receipt_items l
        LEFT JOIN purchase_order_items p ON p.id=l.purchaseOrderItemId
        WHERE l.receiptId=r.id AND (p.purchasedById IS NULL OR p.purchasedById<>${delegateId}))`
    )
  );
  const parents = new Set(found.map(r => r.id));
  return ids.every(id => parents.has(id));
}
