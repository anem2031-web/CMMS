import { sql } from "drizzle-orm";
import { CUSTODY_START } from "../../../shared/delegate-custody.ts";
import { rows, type CustodyTx } from "./numbering.ts";
import { authorize, denied, type Actor } from "./access.ts";
import { filters } from "./browse.ts";
import type { describeRecipients } from "./recipients.ts";

type Statement = {
  id: number;
  statementCode: string;
  statementDate: string;
  delegateId: number;
  delegateName: string;
  preparedByName: string;
  invoiceCount: number;
  returnCount: number;
  subtotal: string;
  taxAmount: string;
  grandTotal: string;
  returnsTotal: string;
  netTotal: string;
  notes: string | null;
};
const fields = sql`s.id,s.statementCode,CAST(s.statementDate AS CHAR) AS statementDate,s.delegateId,s.delegateName,
  s.preparedByName,s.invoiceCount,s.returnCount,s.subtotal,s.taxAmount,s.grandTotal,s.returnsTotal,s.netTotal,s.notes`;
const visible = sql`EXISTS (SELECT 1 FROM custody_statement_invoices v WHERE v.statementId=s.id)
  AND NOT EXISTS (SELECT 1 FROM custody_statement_invoices v WHERE v.statementId=s.id AND v.invoiceDate<${CUSTODY_START})`;
export async function archive(tx: CustodyTx, actor: Actor, raw: unknown) {
  const scope = await authorize(tx, actor, "archive");
  const f = filters.parse(raw);
  if (scope === "own" && f.delegateId && f.delegateId !== actor.id) denied();
  const delegate = scope === "own" ? actor.id : f.delegateId;
  const list = await rows<Statement>(
    tx,
    sql`SELECT ${fields} FROM custody_statements s
    WHERE ${visible}
    ${delegate ? sql`AND s.delegateId=${delegate}` : sql``}
    ${f.from ? sql`AND s.statementDate>=${f.from}` : sql``}
    ${f.until ? sql`AND s.statementDate<=${f.until}` : sql``}
    ${f.search ? sql`AND s.statementCode LIKE ${"%" + f.search + "%"}` : sql``}
    ORDER BY s.statementDate DESC,s.id DESC LIMIT 21 OFFSET ${f.page * 20}`
  );
  return { statements: list.slice(0, 20), more: list.length > 20 };
}

type Invoice = {
  id: number;
  subtotal: string;
  taxAmount: string;
  itemCount: number;
  invoiceNumber: string;
  receiptNumber: string;
  invoiceDate: string;
  vendorName: string;
  vendorTaxNumber: string | null;
  grandTotal: string;
  attachmentId: number;
};
type Line = {
  sectionId: number;
  statementInvoiceId: number;
  itemName: string;
  receivedQuantity: string;
  purchaseUnit: string | null;
  unitCost: string;
  lineTotal: string;
  taxAmount: string;
  sectionName: string;
  requesterName: string | null;
  recipientsSnapshot: ReturnType<typeof describeRecipients> | string;
};
type Refund = {
  id: number;
  itemName: string;
  sectionName: string;
  returnedUnit: string | null;
  returnedQuantity: string;
  refundReference: string;
  returnNumber: string;
  deductionAmount: string;
  statementCode: string;
  originalInvoiceId: number;
  invoiceNumber: string;
  attachmentId: number;
};
export async function readDocument(tx: CustodyTx, actor: Actor, id: number) {
  const scope = await authorize(tx, actor, "archive");
  const [statement] = await rows<Statement & { issuedAt: string }>(
    tx,
    sql`SELECT ${fields},CAST(s.issuedAt AS CHAR) AS issuedAt FROM custody_statements s
    WHERE s.id=${id} AND ${visible} ${scope === "own" ? sql`AND s.delegateId=${actor.id}` : sql``}`
  );
  if (!statement) denied();
  const invoices = await rows<Invoice>(
    tx,
    sql`SELECT i.id,i.invoiceNumber,i.receiptNumber,CAST(i.invoiceDate AS CHAR) AS invoiceDate,
    i.vendorName,i.vendorTaxNumber,i.grandTotal,i.subtotal,i.taxAmount,i.itemCount,a.id AS attachmentId FROM custody_statement_invoices i
    JOIN custody_statement_attachments a ON a.statementInvoiceId=i.id AND a.attachmentType='invoice' AND a.statementReturnId IS NULL
    WHERE i.statementId=${id} ORDER BY i.sequenceNumber`
  );
  const lines = await rows<Line>(
    tx,
    sql`SELECT l.statementInvoiceId,l.itemName,l.receivedQuantity,l.purchaseUnit,l.unitCost,
    l.lineTotal,l.taxAmount,l.sectionId,l.sectionName,l.requesterName,l.recipientsSnapshot FROM custody_statement_items l
    JOIN custody_statement_invoices i ON i.id=l.statementInvoiceId WHERE i.statementId=${id} ORDER BY i.sequenceNumber,l.sequenceNumber`
  );
  const refunds = await rows<Refund>(
    tx,
    sql`SELECT r.id,r.returnNumber,r.deductionAmount,old.statementCode,i.id AS originalInvoiceId,i.invoiceNumber,a.id AS attachmentId,
    l.itemName,l.sectionName,r.returnedUnit,r.returnedQuantity,r.refundReference
    FROM custody_statement_returns r JOIN custody_statement_items l ON l.id=r.originalStatementItemId
    JOIN custody_statement_invoices i ON i.id=l.statementInvoiceId JOIN custody_statements old ON old.id=i.statementId
    JOIN custody_statement_attachments a ON a.statementReturnId=r.id AND a.attachmentType='return_notice' AND a.statementInvoiceId IS NULL
    WHERE r.statementId=${id} AND old.delegateId=${statement.delegateId} AND i.invoiceDate>=${CUSTODY_START} ORDER BY r.id`
  );
  if (
    invoices.length !== statement.invoiceCount ||
    refunds.length !== statement.returnCount ||
    new Set(invoices.map(i => i.id)).size !== statement.invoiceCount ||
    new Set(refunds.map(r => r.id)).size !== statement.returnCount ||
    invoices.some(
      i => !i.itemCount || lines.filter(l => l.statementInvoiceId === i.id).length !== i.itemCount
    )
  )
    denied();
  return {
    statement,
    refunds,
    invoices: invoices.map(i => ({
      ...i,
      lines: lines
        .filter(l => l.statementInvoiceId === i.id)
        .map(({ recipientsSnapshot, ...l }) => ({
          ...l,
          recipients: (typeof recipientsSnapshot === "string"
            ? JSON.parse(recipientsSnapshot)
            : recipientsSnapshot) as ReturnType<typeof describeRecipients>,
        })),
    })),
  };
}

// Keep the original archive RPC shape. Exports load the full snapshot independently.
export async function detail(tx: CustodyTx, actor: Actor, id: number) {
  const data = await readDocument(tx, actor, id);
  const { issuedAt, ...statement } = data.statement;
  return {
    statement,
    invoices: data.invoices.map(({ subtotal, taxAmount, itemCount, lines, ...i }) => ({
      ...i,
      lines: lines.map(({ sectionId, ...l }) => l),
    })),
    refunds: data.refunds.map(
      ({ id, itemName, sectionName, returnedUnit, returnedQuantity, refundReference, ...r }) => r
    ),
  };
}

export async function attachment(tx: CustodyTx, actor: Actor, id: number) {
  const scope = await authorize(tx, actor, "archive");
  const [photo] = await rows<{ fileKey: string; mimeType: string; fileName: string }>(
    tx,
    sql`SELECT a.fileKey,a.mimeType,a.fileName
    FROM custody_statement_attachments a
    LEFT JOIN custody_statement_invoices i ON a.statementInvoiceId=i.id
    LEFT JOIN custody_statement_returns r ON a.statementReturnId=r.id
    JOIN custody_statements s ON s.id=COALESCE(i.statementId,r.statementId)
    WHERE a.id=${id} AND ${visible} ${scope === "own" ? sql`AND s.delegateId=${actor.id}` : sql``}
    AND ((a.attachmentType='invoice' AND i.id IS NOT NULL AND a.statementReturnId IS NULL)
      OR (a.attachmentType='return_notice' AND r.id IS NOT NULL AND a.statementInvoiceId IS NULL
        AND EXISTS (SELECT 1 FROM custody_statement_items l JOIN custody_statement_invoices oi ON oi.id=l.statementInvoiceId
          JOIN custody_statements os ON os.id=oi.statementId WHERE l.id=r.originalStatementItemId
          AND os.delegateId=s.delegateId AND oi.invoiceDate>=${CUSTODY_START})))`
  );
  if (!photo || !photo.fileKey.startsWith("custody-v1/")) denied();
  return photo;
}
