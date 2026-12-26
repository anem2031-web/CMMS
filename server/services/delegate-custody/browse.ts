import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { CUSTODY_START } from "../../../shared/delegate-custody.ts";
import { isDelegateRole } from "../../../shared/delegate-role.ts";
import { readScopeChunks } from "../../_core/authz/read-batch.ts";
import { rows, type CustodyTx } from "./numbering.ts";
import {
  outstandingRefunds,
  readIssuedHistory,
  missingDelegateEvidence,
  purchaseProof,
  type Invoice,
  type loadForIssue,
} from "./history.ts";
import { prepareCustodyInvoices } from "./prepare.ts";
import { authorize, denied, type Actor } from "./access.ts";

export const id = z.number().int().positive().max(2147483647);
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    d =>
      d >= CUSTODY_START && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d
  );
export const filters = z
  .object({
    delegateId: id.optional(),
    from: day.optional(),
    until: day.optional(),
    search: z.string().trim().max(100).default(""),
    page: z.number().int().min(0).max(100000).default(0),
  })
  .strict();
export const candidateInput = filters.extend({ mode: z.enum(["prepare", "review", "returns"]) });
export type Filters = z.output<typeof filters>;
const eligible = sql`r.status='confirmed' AND r.purchaseOrderId IS NOT NULL AND r.invoiceDate>=${CUSTODY_START}`;
export async function delegates(tx: CustodyTx, actor: Actor) {
  await authorize(tx, actor, "browse");
  return rows<{ id: number; name: string }>(
    tx,
    sql`SELECT DISTINCT u.id,u.name FROM users u
    WHERE u.name IS NOT NULL AND (EXISTS (SELECT 1 FROM warehouse_receipts r
      JOIN warehouse_receipt_items l ON l.receiptId=r.id JOIN purchase_order_items p ON l.purchaseOrderItemId=p.id
      WHERE ${eligible} AND p.purchasedById=u.id)
    OR EXISTS (SELECT 1 FROM custody_statements s WHERE s.delegateId=u.id))
    ORDER BY u.name,u.id`
  );
}

function revision(i: Invoice) {
  return createHash("sha256")
    .update(JSON.stringify([i.header, i.owner, i.details, i.credits]))
    .digest("hex");
}
export function checkPreview(
  data: Awaited<ReturnType<typeof loadForIssue>>,
  versions: Record<string, string>
) {
  if (
    data.fresh.some(i => versions[i.header.id] !== revision(i)) ||
    data.credits.some(c => versions["return-" + c.returnId] !== creditVersion(c))
  )
    throw new Error("تغيّرت بيانات الفاتورة أو المرتجع. أعد تحميل الفواتير وراجع الكشف قبل الإصدار.");
}
function creditVersion(c: Invoice["credits"][number]) {
  return createHash("sha256").update(JSON.stringify(c)).digest("hex");
}
async function project(tx: CustodyTx, ids: number[]) {
  const issued = await readIssuedHistory(tx, ids, false);
  const data = await prepareCustodyInvoices(
    { supplierFollowup: true, select: q => rows(tx, q) },
    ids,
    issued
  );
  // Use a fresh, request-scoped set for both browsing and upload. A previously
  // issued return needs an active owner but no repeat proof of the original role.
  const owners = await readScopeChunks(
    data.flatMap(i => (i.owner ? [i.owner.id] : [])),
    chunk =>
      rows<{ id: number; role: string }>(
        tx,
        sql`SELECT id,role FROM users WHERE isActive=1 AND id IN (${sql.join(
          chunk.map(id => sql`${id}`),
          sql`,`
        )})`
      )
  );
  const roles = new Map(owners.map(o => [o.id, o.role]));
  const former = (i: Invoice) =>
    !!i.owner &&
    i.status === "available" &&
    roles.has(i.owner.id) &&
    !isDelegateRole(roles.get(i.owner.id));
  const verified = await purchaseProof(
    tx,
    data.filter(former).flatMap(i => i.details.map(l => l.purchaseOrderItemId!))
  );
  return data.map(invoice => {
    const {
      header,
      owner,
      status: originalStatus,
      problems: originalProblems,
      previousStatement,
      details,
      credits,
      costCenters,
      pendingHalalas,
    } = invoice;
    const problems = [...originalProblems];
    if (owner && !roles.has(owner.id) && (originalStatus !== "settled" || credits.length)) {
      problems.push({
        code: "inactive_owner",
        message: "حساب صاحب العهدة غير نشط. يلزم مراجعته قبل التصفية.",
      });
    } else if (owner && former(invoice)) {
      const line = details.find(l => !verified(owner.id, l.purchaseOrderItemId!));
      if (line) problems.push({ code: "purchase_role", lineId: line.id, message: missingDelegateEvidence });
    }
    const status = problems.length && originalStatus === "available" ? ("review" as const) : originalStatus;
    return {
      header,
      owner,
      status,
      problems,
      previousStatement,
      credits: credits.map(c => ({ ...c, version: creditVersion(c) })),
      costCenters,
      pendingHalalas: problems.length ? null : pendingHalalas,
      version: revision(invoice),
      details: details.map(
        ({
          id,
          itemName,
          receivedQuantity,
          purchaseUnit,
          unitCost,
          taxAmount,
          lineTotal,
          sectionName,
          requester,
          recipients,
        }) => ({
          id,
          itemName,
          receivedQuantity,
          purchaseUnit,
          unitCost,
          taxAmount,
          lineTotal,
          sectionName,
          requester,
          recipients,
        })
      ),
    };
  });
}

export async function candidates(tx: CustodyTx, actor: Actor, raw: unknown) {
  await authorize(tx, actor, "browse");
  const f = candidateInput.parse(raw);
  const parents = await rows<{ id: number }>(
    tx,
    sql`SELECT r.id FROM warehouse_receipts r
    WHERE ${eligible} AND r.invoiceDate>=${f.from ?? CUSTODY_START}
    ${f.until ? sql`AND r.invoiceDate<=${f.until}` : sql``}
    ${f.search ? sql`AND (r.invoiceNumber LIKE ${"%" + f.search + "%"} OR r.receiptNumber LIKE ${"%" + f.search + "%"})` : sql``}
    ${
      f.delegateId
        ? sql`AND EXISTS (SELECT 1 FROM warehouse_receipt_items l JOIN purchase_order_items p
      ON p.id=l.purchaseOrderItemId WHERE l.receiptId=r.id AND p.purchasedById=${f.delegateId})`
        : sql``
    }
    ${
      f.mode === "returns"
        ? sql`AND EXISTS (SELECT 1 FROM warehouse_returns w
      WHERE w.receiptId=r.id AND w.sourceDeliveryDocumentId IS NULL)`
        : f.mode === "prepare"
          ? sql`
      AND NOT EXISTS (SELECT 1 FROM custody_statement_invoices i WHERE i.receiptId=r.id)`
          : sql``
    }
    ORDER BY r.invoiceDate DESC,r.id DESC LIMIT 21 OFFSET ${20 * f.page}`
  );
  // Each page is a bounded window of complete receipts, not a page of line items.
  const ids = parents.slice(0, 20).map(r => r.id);
  const data = await project(tx, ids);
  return {
    more: parents.length > 20,
    scanned: ids.length,
    invoices: data.filter(
      i =>
        f.mode === "returns" ||
        (f.mode === "review"
          ? i.problems.length > 0
          : i.status === "available" && (!f.delegateId || i.owner?.id === f.delegateId))
    ),
  };
}

export async function late(tx: CustodyTx, actor: Actor, delegateId: number) {
  await authorize(tx, actor, "browse");
  const ids = Array.from(new Set((await outstandingRefunds(tx, delegateId)).map(r => r.receiptId)));
  const data = await project(tx, ids);
  if (
    data.length !== ids.length ||
    data.some(i => i.owner?.id !== delegateId || !i.credits.length || i.problems.length)
  )
    throw new Error("يوجد مرتجع من كشف سابق يحتاج مراجعة قبل الإصدار.");
  return data;
}

export const uploadTarget = z
  .object({ delegateId: id, receiptId: id, kind: z.enum(["invoice", "return_notice"]), sourceId: id })
  .strict();
export async function checkTarget(tx: CustodyTx, actor: Actor, target: z.infer<typeof uploadTarget>) {
  await authorize(tx, actor, "issue");
  const [invoice] = await project(tx, [target.receiptId]);
  if (
    !invoice ||
    invoice.owner?.id !== target.delegateId ||
    invoice.problems.length ||
    (target.kind === "invoice"
      ? invoice.status !== "available" || target.sourceId !== target.receiptId
      : !invoice.credits.some(c => c.returnId === target.sourceId))
  )
    denied();
}
