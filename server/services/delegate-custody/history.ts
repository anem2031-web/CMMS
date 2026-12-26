import { CUSTODY_START } from "../../../shared/delegate-custody.ts";
import { sql } from "drizzle-orm";
import { readScopeChunks } from "../../_core/authz/read-batch.ts";
import { isDelegateRole } from "../../../shared/delegate-role.ts";
import { rows, type CustodyTx } from "./numbering.ts";
import { prepareCustodyInvoices } from "./prepare.ts";

type Invoice = Awaited<ReturnType<typeof prepareCustodyInvoices>>[number];
type PriorItem = {
  id: number;
  receiptId: number;
  receiptItemId: number;
  purchaseOrderItemId: number;
  purchasedById: number;
  lineTotal: string;
  sectionId: number;
};
const list = (ids: number[]) =>
  sql.join(
    ids.map(id => sql`${id}`),
    sql`,`
  );

export async function readIssuedHistory(tx: CustodyTx, ids: number[], lock = true) {
  const suffix = lock ? sql` FOR UPDATE` : sql``;
  const receipts = new Map<number, { statementNumber: string; delegateId: number }>();
  const returns = new Map<number, string>();
  const items = new Map<number, PriorItem>();
  const headers = await readScopeChunks(ids, chunk =>
    rows<{
      receiptId: number;
      statementCode: string;
      delegateId: number;
    }>(
      tx,
      sql`SELECT i.receiptId,s.statementCode,s.delegateId FROM custody_statement_invoices i
    JOIN custody_statements s ON i.statementId=s.id
    WHERE i.receiptId IN (${list(chunk)})${suffix}`
    )
  );
  for (const h of headers)
    receipts.set(h.receiptId, { statementNumber: h.statementCode, delegateId: h.delegateId });
  const issuedIds = Array.from(receipts.keys());
  const original = await readScopeChunks(issuedIds, chunk =>
    rows<PriorItem>(
      tx,
      sql`
    SELECT l.id,i.receiptId,l.receiptItemId,l.purchaseOrderItemId,l.purchasedById,l.lineTotal,l.sectionId
    FROM custody_statement_invoices i JOIN custody_statement_items l ON l.statementInvoiceId=i.id
    WHERE i.receiptId IN (${list(chunk)})${suffix}`
    )
  );
  for (const item of original) items.set(item.receiptItemId, item);
  const prior = await readScopeChunks(
    original.map(l => l.id),
    chunk =>
      rows<{
        returnId: number;
        statementCode: string;
      }>(
        tx,
        sql`SELECT r.returnId,s.statementCode FROM custody_statement_returns r
    JOIN custody_statements s ON s.id=r.statementId WHERE r.originalStatementItemId IN (${list(chunk)})${suffix}`
      )
  );
  for (const r of prior) returns.set(r.returnId, r.statementCode);
  return { receipts, returns, items };
}

// Timestamp events use UTC DATETIME(3); purchasedAt is a second-resolution TIMESTAMP.
// Match the purchase instant to the actual RPC window, not just the last role on file.
export const missingDelegateEvidence = "يلزم مراجعة الفاتورة لتعذّر إثبات صفة المندوب عند تأكيد الشراء.";
export async function purchaseProof(tx: CustodyTx, ids: number[]) {
  const evidence = await readScopeChunks(ids, chunk =>
    rows<{ id: number; purchasedById: number; roleSnapshot: string | null }>(
      tx,
      sql`
    SELECT i.id,i.purchasedById,e.roleSnapshot FROM purchase_order_items i JOIN timestamp_audit_events e
      ON e.userId=i.purchasedById AND e.entityId=i.id AND e.entityType='purchase_order_item'
      AND e.actionCode='purchaseOrders.confirmItemPurchase' AND e.outcome='success'
    WHERE i.id IN (${list(chunk)})
      AND TIMESTAMPDIFF(SECOND,'1970-01-01 00:00:00',e.receivedAt)<=UNIX_TIMESTAMP(i.purchasedAt)
      AND TIMESTAMPDIFF(SECOND,'1970-01-01 00:00:00',e.completedAt)>=UNIX_TIMESTAMP(i.purchasedAt)`
    )
  );
  // A contradictory record invalidates only this purchase, irrespective of row order.
  const verified = new Map<number, number | null>();
  for (const e of evidence) {
    const prev = verified.get(e.id);
    verified.set(
      e.id,
      isDelegateRole(e.roleSnapshot) && (prev === undefined || prev === e.purchasedById)
        ? e.purchasedById
        : null
    );
  }
  return (userId: number, itemId: number) => verified.get(itemId) === userId;
}

export async function loadForIssue(
  tx: CustodyTx,
  delegate: { id: number; role: string },
  receiptIds: number[],
  lateReceiptIds: number[]
) {
  // A client cannot omit a newly confirmed refund belonging to an earlier statement.
  // Return no details about unselected receipts; require a fresh scoped preview.
  const late = await outstandingRefunds(tx, delegate.id, true);
  const selected = new Set(lateReceiptIds);
  if (late.some(r => !selected.has(r.receiptId)))
    throw new Error("يوجد مرتجع مسترد من كشف سابق. حدّث المعاينة وأرفق إشعار المرتجع.");
  return validateSelection(tx, delegate, receiptIds, lateReceiptIds);
}

export async function outstandingRefunds(tx: CustodyTx, delegateId: number, lock = false) {
  return rows<{ receiptId: number }>(
    tx,
    sql`
    SELECT i.receiptId FROM custody_statements s
    JOIN custody_statement_invoices i ON i.statementId=s.id
    JOIN warehouse_returns r ON r.receiptId=i.receiptId AND r.sourceDeliveryDocumentId IS NULL
    JOIN supplier_return_cases c ON c.returnId=r.id AND c.receiptId=i.receiptId
    JOIN supplier_return_settlements f ON f.caseId=c.id AND f.type='cash_refund' AND f.status='completed'
    LEFT JOIN custody_statement_returns used ON used.returnId=r.id
    WHERE s.delegateId=${delegateId} AND i.invoiceDate >= ${CUSTODY_START} AND c.resolution='refund' AND used.id IS NULL${lock ? sql` FOR UPDATE` : sql``}`
  );
}

async function validateSelection(
  tx: CustodyTx,
  delegate: { id: number; role: string },
  receiptIds: number[],
  lateReceiptIds: number[]
) {
  const ids = [...receiptIds, ...lateReceiptIds];
  const issued = await readIssuedHistory(tx, ids);
  if (receiptIds.some(id => issued.receipts.has(id))) throw new Error("سبق تصفية إحدى الفواتير.");
  if (lateReceiptIds.some(id => issued.receipts.get(id)?.delegateId !== delegate.id))
    throw new Error("لم يثبت كشف الفاتورة السابقة للمندوب نفسه.");

  const invoices = await prepareCustodyInvoices(
    {
      supplierFollowup: true,
      select: query => rows(tx, sql`${query} FOR UPDATE`),
    },
    ids,
    issued
  );
  if (invoices.length !== ids.length) throw new Error("توجد فاتورة غير مؤكدة أو غير متاحة.");
  for (const invoice of invoices) {
    if (invoice.owner?.id !== delegate.id) throw new Error("يجب أن تخص جميع الفواتير المندوب نفسه.");
    if (invoice.problems.length || invoice.pendingHalalas == null)
      throw new Error(invoice.problems[0]?.message ?? "إحدى الفواتير تحتاج إلى مراجعة.");
    if (invoice.status === "settled") {
      if (!invoice.credits.length) throw new Error("لا يوجد مرتجع جديد لهذه الفاتورة السابقة.");
      for (const c of invoice.credits) {
        const prior = issued.items.get(c.receiptItemId);
        const line = invoice.details.find(l => l.id === c.receiptItemId);
        if (
          !prior ||
          !line ||
          prior.receiptId !== c.receiptId ||
          prior.purchasedById !== delegate.id ||
          prior.purchaseOrderItemId !== line.purchaseOrderItemId ||
          prior.sectionId !== line.sectionId ||
          Number(prior.lineTotal) !== Number(line.lineTotal)
        )
          throw new Error("بند المرتجع لا يطابق البند المحفوظ في الكشف السابق.");
      }
    }
  }
  const fresh = invoices.filter(i => i.status === "available");
  if (!isDelegateRole(delegate.role) && fresh.length) {
    const itemIds = fresh.flatMap(i => i.details.map(l => l.purchaseOrderItemId!));
    const verified = await purchaseProof(tx, itemIds);
    if (!itemIds.every(id => verified(delegate.id, id))) throw new Error(missingDelegateEvidence);
  }
  return { fresh, credits: invoices.flatMap(i => i.credits), originalItems: issued.items };
}

export type { Invoice };
