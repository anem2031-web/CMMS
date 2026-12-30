import { purchaseReceiptReview, validSupplierVat } from "../../../shared/purchase-receipt-totals.ts";
import { loadCustodySource, type CustodySource, type Line, type Lot } from "./source.ts";
import { describeRecipients } from "./recipients.ts";

// Supplied by the statement reader, never by browser input. This projection
// cannot reserve an invoice or authorize issuance. A missing history is not an empty one.
export type IssuedCustody = {
  receipts: ReadonlyMap<number, { statementNumber: string; delegateId: number }>;
  returns: ReadonlyMap<number, string>;
};
type Data = Awaited<ReturnType<typeof loadCustodySource>>;
type Problem = { code: string; message: string; lineId?: number; returnId?: number; returnNumber?: string };
type Credit = {
  receiptId: number; invoiceNumber: string;
  returnId: number; returnNumber: string; refundId: number; reference: string;
  receiptItemId: number; sectionId: number; amountHalalas: number;
  previousStatement: string | null;
  returnedQuantity: string; returnedUnit: string | null; completedAt: string;
};

function cents(value: string | null) {
  const text = String(value ?? "");
  if (!/^\d{1,10}(?:\.\d{1,2}0*)?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  return Number(whole + fraction.padEnd(2, "0").slice(0, 2));
}

function matchingLots(data: Data, line: Line): Lot[] {
  return (data.lots.get(line.id) ?? []).filter(l => l.receiptId === line.receiptId &&
    l.purchaseOrderItemId === line.purchaseOrderItemId);
}

function supplierCredits(
  data: Data, receiptId: number, invoiceNumber: string | null, lines: Line[], delegateId: number | null, issued: IssuedCustody,
) {
  const previous = issued.receipts.get(receiptId);
  const byId = new Map(lines.map(l => [l.id, l]));
  const used = new Map<number, number>();
  const credits: Credit[] = [];
  const problems: Problem[] = [];
  for (const row of data.returns.get(receiptId) ?? []) {
    const reject = (message: string) => problems.push({ code: "supplier_return", returnId: row.id, returnNumber: row.returnNumber, message });
    const refunds = data.refunds.get(row.id) ?? [];
    if (refunds.length !== 1) {
      reject("يلزم التحقق من استرداد مالي واحد مؤكّد لهذا المرتجع.");
      continue;
    }
    const f = refunds[0];
    const line = byId.get(f.receiptItemId);
    const amount = cents(f.amount);
    if (!invoiceNumber || !line?.sectionId || !delegateId || f.delegateId !== delegateId || f.receiptId !== receiptId ||
        Number(f.returnedQuantity) !== row.returnedQuantity ||
        f.purchaseOrderItemId !== line.purchaseOrderItemId || row.purchaseOrderItemId !== f.purchaseOrderItemId ||
        !row.lotId || row.lotId !== f.lotId || !matchingLots(data, line).some(l => l.id === row.lotId) ||
        !f.referenceNumber?.trim() || !amount || !(row.returnedQuantity > 0)) {
      reject("راجع مصدر المرتجع والمندوب ومرجع الاسترداد ومبلغه بالهللة.");
      continue;
    }
    // Previously deducted credits count towards the limit but never appear twice.
    const total = (used.get(line.id) ?? 0) + amount;
    used.set(line.id, total);
    if (total > (cents(line.lineTotal) ?? 0)) {
      reject("تجاوز مجموع المرتجعات قيمة البند الأصلي.");
      continue;
    }
    if (issued.returns.has(row.id)) {
      if (!previous) reject("المرتجع مصفّى دون كشف للفاتورة الأصلية.");
      continue;
    }
    credits.push({ receiptId, invoiceNumber, returnId: row.id, returnNumber: row.returnNumber, refundId: f.refundId,
      reference: f.referenceNumber, receiptItemId: line.id, sectionId: line.sectionId,
      returnedQuantity: f.returnedQuantity, returnedUnit: f.returnedUnit, completedAt: f.completedAt,
      amountHalalas: -amount, previousStatement: previous?.statementNumber ?? null });
  }
  return { credits, problems };
}

function project(data: Data, header: Data["receipts"][number], issued: IssuedCustody) {
  const lines = data.lines.get(header.id) ?? [];
  const previous = issued.receipts.get(header.id);
  const problems: Problem[] = [];
  const flag = (code: string, message: string, lineId?: number) => problems.push({ code, message, lineId });
  if (header.duplicate) flag("duplicate", "الفاتورة مكررة للمورد نفسه.");
  if (header.replacement) flag("replacement", "استلام بديل مرتبط برصيد مرتجع. راجع المبلغ المدفوع قبل التصفية.");
  if (!header.invoiceNumber?.trim() || !header.invoiceDate || !header.vendorName?.trim() ||
      (!header.vatUnregistered && !validSupplierVat(header.vendorTaxNumber ?? "")))
    flag("header", "راجع بيانات الفاتورة والمورد والرقم الضريبي.");
  if (header.vatUnregistered && !header.unregisteredSupplierId)
    flag("header", "يلزم اعتماد المورد الجديد غير المسجل ضريبيًا في الكتالوج ومطابقة بياناته قبل التصفية.");
  if (!lines.length || lines.length !== header.totalItems || !lines.some(l => l.purchaseOrderId === header.purchaseOrderId))
    flag("missing_lines", "بنود سند الاستلام أو ارتباطها بطلب الشراء غير مكتملة.");

  const toAmount = (v: string | null) => cents(v) == null ? undefined : Number(v);
  const review = purchaseReceiptReview({
    vatUnregistered: !!header.vatUnregistered,
    invoiceDiscount: Number(header.invoiceDiscount ?? 0),
    subtotal: toAmount(header.subtotal), taxAmount: toAmount(header.taxAmount), grandTotal: toAmount(header.grandTotal),
  }, lines.map(l => ({ receivedQuantity: Number(l.receivedQuantity), unitCost: String(l.unitCost),
    taxRate: Number(l.taxRate), taxAmount: String(l.taxAmount), lineTotal: String(l.lineTotal) })));
  if (review.error) flag("totals", review.error);

  const owners = new Map<number, string>();
  const centers = new Map<number, { sectionId: number; name: string; grossHalalas: number }>();
  const details = lines.map(line => {
    const memberships = line.purchaseOrderItemId ? data.bundles.get(line.purchaseOrderItemId) ?? [] : [];
    if (!line.purchaseOrderId || !line.purchaseOrderItemId)
      flag("source", "لم يثبت ارتباط البند بطلب شراء.", line.id);
    if (memberships.length !== 1)
      flag("bundle", "تعذّر تحديد حزمة تسعير مرسلة واحدة للبند.", line.id);
    else if (!line.purchasedById || !line.buyerName?.trim() || memberships[0].delegateId !== line.purchasedById)
      flag("buyer", "تعذّرت مطابقة مؤكّد الشراء مع مرسل الحزمة.", line.id);
    else owners.set(line.purchasedById, line.buyerName);
    if (!line.sectionId || !line.sectionName?.trim()) {
      flag("section", "قسم بند الشراء غير محدد.", line.id);
    } else {
      const center = centers.get(line.sectionId) ?? { sectionId: line.sectionId, name: line.sectionName, grossHalalas: 0 };
      center.grossHalalas += cents(line.lineTotal) ?? 0;
      centers.set(line.sectionId, center);
    }
    const lots = matchingLots(data, line);
    return { ...line, bundleId: memberships.length === 1 ? memberships[0].bundleId : null,
      lots, recipients: describeRecipients(lots, data.deliveries) };
  });
  if (owners.size > 1) flag("multiple_owners", "لا يمكن جمع أكثر من مندوب في فاتورة واحدة.");
  const owner = owners.size === 1 && !problems.some(p => ["source", "bundle", "buyer", "missing_lines"].includes(p.code))
    ? Array.from(owners, ([id, name]) => ({ id, name }))[0] : null;
  if (previous && previous.delegateId !== owner?.id)
    flag("owner_changed", "تعذّرت مطابقة المندوب مع الكشف السابق.");

  const returns = supplierCredits(data, header.id, header.invoiceNumber, lines, owner?.id ?? null, issued);
  problems.push(...returns.problems);
  const status = previous ? "settled" : problems.length ? "review" : "available";
  const credits = problems.length ? [] : returns.credits;
  const base = previous ? 0 : cents(header.grandTotal);
  const pendingHalalas = problems.length || base == null ? null :
    credits.reduce((net, credit) => net + credit.amountHalalas, base);
  return {
    header, owner, status, problems, details, checks: review.rows,
    costCenters: review.error || problems.some(p => p.code === "section") ? [] : Array.from(centers.values()),
    previousStatement: previous?.statementNumber ?? null,
    credits, pendingHalalas,
  } as const;
}

/** Read-only preparation for complete receipts. No grouping by the supply screen's temporary invoice number. */
export async function prepareCustodyInvoices(source: CustodySource, receiptIds: number[], issued: IssuedCustody) {
  if (receiptIds.some(id => !Number.isSafeInteger(id) || id <= 0)) throw new Error("Invalid receipt scope");
  const data = await loadCustodySource(source, receiptIds);
  const byId = new Map(data.receipts.map(r => [r.id, r]));
  return Array.from(new Set(receiptIds)).flatMap(id => {
    const receipt = byId.get(id);
    return receipt ? [project(data, receipt, issued)] : [];
  });
}
