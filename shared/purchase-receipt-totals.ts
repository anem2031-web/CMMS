// Match the stored decimal scales. Never round an entered invoice total into agreement.
type LineInput = { receivedQuantity: number; unitCost: string; taxRate: number };
type InvoiceLine = LineInput & { taxAmount: string; lineTotal: string };
type InvoiceHeader = { vatUnregistered?: boolean; subtotal?: number; invoiceDiscount?: number; taxAmount?: number; grandTotal?: number };
const maxAmount = BigInt("999999999999");
const hundred = BigInt(100);

function scaled(value: number | string | undefined, places: number): bigint | null {
  const text = String(value ?? "").trim();
  if (text.length > 32 || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  if (/[1-9]/.test(fraction.slice(places))) return null;
  const result = BigInt(whole + fraction.slice(0, places).padEnd(places, "0"));
  return result <= maxAmount ? result : null;
}

function money(halalas: bigint) {
  return String(halalas / hundred) + "." + String(halalas % hundred).padStart(2, "0");
}

function difference(a: bigint, b: bigint) {
  return money(a > b ? a - b : b - a);
}

function taxOn(net: bigint, rate: bigint) {
  return (net * rate + BigInt(5000)) / BigInt(10000);
}

export function riyadhInvoiceDay(now = Date.now()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Riyadh", calendar: "gregory", numberingSystem: "latn",
  }).format(now);
}

const RECEIPT_VAT_START = "2026-12-27";
export function receiptVatActive(now = Date.now()) {
  return now >= Date.parse(RECEIPT_VAT_START + "T00:00:00+03:00");
}

// Preserve the existing editable 15% suggestion on manual invoice entry.
export function suggestedInvoiceAmounts(subtotal?: number, enteredTax?: number) {
  const net = scaled(subtotal, 2);
  const tax = enteredTax === undefined && net != null ? taxOn(net, BigInt(1500)) : scaled(enteredTax, 2);
  return {
    taxAmount: enteredTax ?? (tax == null ? undefined : Number(tax) / 100),
    grandTotal: net == null || tax == null ? undefined : Number(net + tax) / 100,
  };
}

// Round each non-negative purchase line to halalas, then its tax. Issue conversion
// and the estimate on the purchase order do not affect the supplier invoice.
function lineAmounts(line: LineInput) {
  const quantity = scaled(line.receivedQuantity, 3);
  const price = scaled(line.unitCost, 4);
  const rate = scaled(line.taxRate, 2);
  if (!quantity || price == null || rate == null || rate > BigInt(10000)) return null;
  const net = (quantity * price + BigInt(50000)) / BigInt(100000);
  return { net, rate };
}

export function purchaseLineTotals(line: LineInput, discount = "0") {
  const amounts = lineAmounts(line);
  const share = scaled(discount, 2);
  if (!amounts || share == null || share > amounts.net) return null;
  const net = amounts.net - share;
  const tax = taxOn(net, amounts.rate);
  return { taxAmount: money(tax), lineTotal: money(net + tax) };
}

export function discountedSubtotal(before?: number, discount = 0) {
  const base = scaled(before, 2), amount = scaled(discount, 2);
  if (base == null || amount == null || amount > base) return undefined;
  return Number(base - amount) / 100;
}

// Allocate whole halalas by largest remainder. Receipt order breaks ties, including
// on reprint and custody review. Never derive net amounts from rounded unit prices.
export function allocatePurchaseDiscount(lines: LineInput[], discount = 0) {
  const amount = scaled(discount, 2);
  const zero = BigInt(0);
  const shares = lines.map(() => "0.00");
  if (amount === zero) return { shares, error: null };
  if (amount == null) return { shares, error: "أدخل خصم الفاتورة بقيمة غير سالبة وبمنزلتين عشريتين كحد أقصى." };
  if (new Set(lines.map(line => line.taxRate)).size > 1)
    return { shares, error: "توزيع خصم الفاتورة يتطلب نسبة ضريبة واحدة لجميع البنود." };
  const bases: bigint[] = [];
  for (const line of lines) {
    const base = lineAmounts(line);
    if (!base) return { shares, error: "أكمل كميات وأسعار البنود لتوزيع الخصم." };
    bases.push(base.net);
  }
  const total = bases.reduce((sum, base) => sum + base, zero);
  if (total < amount) return { shares, error: "خصم الفاتورة يتجاوز إجمالي الأصناف قبل الخصم." };
  let remaining = amount;
  const parts = bases.map((base, index) => {
    const weighted = base * amount;
    const share = weighted / total;
    remaining -= share;
    return { index, share, remainder: weighted % total };
  });
  parts.sort((a, b) => a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1);
  parts.forEach((part, i) => {
    shares[part.index] = money(part.share + (i < Number(remaining) ? BigInt(1) : zero));
  });
  return { shares, error: null };
}

// Only item VAT is rounded on entry. Header totals and RPC amounts must already be exact.
export function roundItemVat(value: string | number): string | null {
  const text = String(value).trim()
    .replace(/[٠-٩]/g, c => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)))
    .replace(/[۰-۹]/g, c => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)))
    .replace(/[٫,]/g, ".");
  if (text.length > 32 || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  const cents = BigInt(whole + fraction.slice(0, 2).padEnd(2, "0")) + BigInt(fraction[2] >= "5" ? 1 : 0);
  return cents <= maxAmount ? money(cents) : null;
}

export function lineWithVat(line: LineInput, value: string, discount = "0") {
  const amounts = lineAmounts(line);
  const share = scaled(discount, 2);
  const taxAmount = roundItemVat(value);
  const tax = scaled(taxAmount ?? undefined, 2);
  return {
    taxAmount: taxAmount ?? value,
    lineTotal: amounts && tax != null && share != null && share <= amounts.net ? money(amounts.net - share + tax) : "",
  };
}

export function normalizeSupplierVat(value: string) {
  return value.trim()
    .replace(/[٠-٩]/g, c => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)))
    .replace(/[۰-۹]/g, c => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)));
}

// ZATCA BR-KSA-40 checks format only, not the supplier's registration status.
export function validSupplierVat(value: string) {
  return /^3\d{13}3$/.test(normalizeSupplierVat(value));
}

export function purchaseHeaderError(header: InvoiceHeader & {
  vendorName?: string; vendorTaxNumber?: string; invoiceDate?: string; invoiceNumber?: string;
  catalogSupplierId?: number; isNewSupplier?: boolean;
}) {
  if (!header.vendorName?.trim()) return "أدخل اسم المورد.";
  if (header.vatUnregistered) {
    if (!receiptVatActive()) return "يُتاح خيار المورد غير المسجل ضريبيًا من 27 ديسمبر 2026 بتوقيت الرياض.";
    if (!header.isNewSupplier || header.catalogSupplierId || header.vendorTaxNumber?.trim())
      return "خيار عدم التسجيل الضريبي متاح لمورد جديد دون رقم ضريبي فقط.";
    if (header.taxAmount !== 0) return "يجب أن تكون ضريبة المورد غير المسجل صفرًا.";
  } else if (!validSupplierVat(header.vendorTaxNumber ?? "")) return "أدخل رقمًا ضريبيًا من 15 رقمًا يبدأ وينتهي بالرقم 3.";
  if (!!header.catalogSupplierId === !!header.isNewSupplier) return "اختر المورد المسجل أو حدد موردًا جديدًا.";
  if (!header.invoiceNumber?.trim()) return "أدخل رقم الفاتورة.";
  const date = header.invoiceDate || "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date) return "أدخل تاريخ الفاتورة الصحيح.";
  if (receiptVatActive() && date > riyadhInvoiceDay()) return "لا يمكن أن يكون تاريخ الفاتورة بعد تاريخ اليوم بتوقيت الرياض.";
  const net = scaled(header.subtotal, 2), tax = scaled(header.taxAmount, 2), gross = scaled(header.grandTotal, 2);
  const discount = scaled(header.invoiceDiscount ?? 0, 2);
  if (discount == null || (net != null && net + discount > maxAmount))
    return "راجع مبلغ خصم الفاتورة والإجمالي قبل الخصم.";
  if (net == null || tax == null || gross == null) return "أكمل مبالغ الفاتورة بقيم غير سالبة وبمنزلتين عشريتين كحد أقصى.";
  if (net + tax !== gross) return `الإجمالي لا يطابق المبلغ قبل الضريبة مع الضريبة. الفرق ${difference(net + tax, gross)} ريال.`;
  return null;
}

export function purchaseReceiptReview(header: InvoiceHeader, lines: InvoiceLine[]) {
  let net = BigInt(0), tax = BigInt(0);
  const allocation = allocatePurchaseDiscount(lines, header.invoiceDiscount);
  const netAmounts: string[] = [];
  let error: string | null = lines.length ? allocation.error : "لا توجد أصناف للاستلام.";
  const enforceRates = receiptVatActive();
  const adjustments = lines.map((line, index) => {
    const amounts = lineAmounts(line);
    const givenTax = scaled(line.taxAmount, 2), givenGross = scaled(line.lineTotal, 2);
    if (!amounts || amounts.net > maxAmount || givenTax == null || givenGross == null) {
      error ??= `راجع البند ${index + 1}. الكمية حتى 3 منازل، وسعر الوحدة حتى 4، والضريبة والإجمالي حتى منزلتين.`;
      return null;
    }
    if (enforceRates && line.taxRate !== 0 && line.taxRate !== 15)
      error ??= `نسبة الضريبة في البند ${index + 1} يجب أن تكون 15% أو 0%.`;
    if (header.vatUnregistered && line.taxRate !== 0)
      error ??= `يجب أن تكون نسبة الضريبة صفرًا للبند ${index + 1} لأن المورد غير مسجل.`;
    if (enforceRates && line.taxRate === 0 && givenTax !== BigInt(0))
      error ??= `يجب أن تكون ضريبة البند ${index + 1} صفرًا.`;
    const lineNet = amounts.net - scaled(allocation.shares[index], 2)!;
    netAmounts[index] = money(lineNet);
    const expected = lineNet + givenTax;
    if (givenGross !== expected) {
      error ??= `يوجد اختلاف في البند ${index + 1}. الإجمالي المحسوب ${money(expected)} ريال، والفرق ${difference(givenGross, expected)} ريال.`;
    }
    net += lineNet;
    tax += givenTax;
    return difference(givenTax, taxOn(lineNet, amounts.rate));
  });
  const invalid = error !== null;
  const checks = [
    ["قبل الضريبة", header.subtotal, net],
    ["الضريبة", header.taxAmount, tax],
    ["الإجمالي شامل الضريبة", header.grandTotal, net + tax],
  ] as const;
  const rows = checks.map(([label, value, expected]) => {
    const actual = scaled(value, 2);
    const delta = actual == null || invalid ? null : expected - actual;
    if (actual == null) error ??= `أدخل ${label} بمنزلتين عشريتين كحد أقصى.`;
    if (delta != null && delta !== BigInt(0)) {
      error ??= `إجمالي الأصناف ${label} ${delta > 0 ? "يزيد عن" : "يقل عن"} مبلغ الفاتورة بمقدار ${difference(expected, actual!)} ريال. صحح الفرق قبل التأكيد.`;
    }
    return {
      label, invoice: actual == null ? "—" : money(actual), items: invalid ? "—" : money(expected),
      gap: delta == null ? "—" : (delta < 0 ? "-" : delta > 0 ? "+" : "") + difference(expected, actual!),
      matches: delta === BigInt(0),
    };
  });
  return { rows, error, invalid, adjustments, discounts: allocation.shares, netAmounts };
}

export function purchaseReceiptError(header: InvoiceHeader, lines: InvoiceLine[]) {
  return purchaseReceiptReview(header, lines).error;
}
