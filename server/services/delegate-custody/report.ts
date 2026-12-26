import type { readDocument } from "./archive.ts";
import { riyadhTime, utcTime } from "../timestamp-audit/clock.ts";
import { amountWords } from "./amount-words.ts";
import { tolanLogo } from "./tolan.ts";
import { style, paginate } from "./print-layout.ts";

export type Snapshot = Awaited<ReturnType<typeof readDocument>>;
type Invoice = Snapshot["invoices"][number];
type Refund = Snapshot["refunds"][number];
export type DocumentMode = "summary" | "detail" | "both";

const esc = (v: unknown) =>
  String(v ?? "—")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const num = (v: unknown) => "<bdi>" + esc(v) + "</bdi>";
const day = (s: string) => s.split("-").reverse().join("/");
const cash = (value: string) => {
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(value)) throw Error("Invalid amount");
  const n = Math.round(Number(value) * 100);
  if (!Number.isSafeInteger(n)) throw Error("Amount out of bounds");
  return n;
};
const amount = (n: number) =>
  num((n / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const money = (v: string) => amount(cash(v));
const columns = (widths: number[], names: string[]) =>
  "<colgroup>" +
  widths.map(w => '<col style="width:' + w + '%">').join("") +
  "</colgroup><thead><tr>" +
  names.map(n => "<th>" + n + "</th>").join("") +
  "</tr></thead>";
const sum = (values: string[]) => values.reduce((s, v) => s + cash(v), 0);

function check({ statement: s, invoices, refunds }: Snapshot) {
  if (
    !invoices.length ||
    invoices.length > 18 ||
    s.invoiceCount !== invoices.length ||
    s.returnCount !== refunds.length ||
    invoices.some(
      i =>
        !i.lines.length ||
        i.lines.length !== i.itemCount ||
        sum(i.lines.map(l => l.lineTotal)) !== cash(i.grandTotal) ||
        sum(i.lines.map(l => l.taxAmount)) !== cash(i.taxAmount) ||
        cash(i.subtotal) + cash(i.taxAmount) !== cash(i.grandTotal)
    ) ||
    (["subtotal", "taxAmount", "grandTotal"] as const).some(
      k => sum(invoices.map(i => i[k])) !== cash(s[k])
    ) ||
    refunds.some(r => cash(r.deductionAmount) >= 0) ||
    sum(refunds.map(r => r.deductionAmount)) !== cash(s.returnsTotal) ||
    cash(s.grandTotal) + cash(s.returnsTotal) !== cash(s.netTotal)
  )
    throw Error("Incomplete statement");
}

function heading(s: Snapshot["statement"], isDetail = false) {
  const date = num(s.statementDate.replaceAll("-", "/"));
  const issued = riyadhTime(s.issuedAt.split(".")[0].replace("T", " ") + ".000").slice(0, 16);
  return `<header><div>التاريخ ${date}م<br><b>الرقم ${num(s.statementCode)}</b>
 ${isDetail ? "<br>الصرف حتى " + num(issued) : ""}</div><h1>${isDetail ? "ملحق تفاصيل تصفية العهدة" : "كشف تصفية عهدة المصروفات"}
 <small>${esc(s.delegateName)}</small></h1><img width="128" height="43" alt="شركة تولان" src="${tolanLogo}"></header>`;
}
function centers(i: Invoice) {
  const totals = new Map<number, { name: string; value: number }>();
  for (const l of i.lines) {
    const row = totals.get(l.sectionId) ?? { name: l.sectionName, value: 0 };
    row.value += cash(l.lineTotal);
    totals.set(l.sectionId, row);
  }
  return Array.from(
    totals.values(),
    x => '<div class="split"><span>' + esc(x.name) + "</span><b>" + amount(x.value) + "</b></div>"
  ).join("");
}
function negative(r: Refund, prior: boolean) {
  return `<tr class="negative"><td>−</td><td colspan="3" class="right">مرتجع ${num(r.returnNumber)} · فاتورة ${num(r.invoiceNumber)}
 ${prior ? " · كشف " + num(r.statementCode) : ""}</td><td colspan="2">${esc(r.itemName)}</td><td><b>${money(r.deductionAmount)}</b></td><td>${esc(r.sectionName)}</td></tr>`;
}
function summary({ statement: s, invoices, refunds }: Snapshot) {
  const rows =
    invoices
      .map((i, n) => {
        const text = Array.from(new Set(i.lines.map(l => l.itemName))).join("، ");
        const brief =
          i.lines.length === 1
            ? ""
            : ' data-brief="' + esc(i.lines[0].itemName + " · " + i.lines.length + " بنود") + '"';
        const label =
          text.length <= 56
            ? text
            : i.lines.length > 1
              ? i.lines[0].itemName + " · " + i.lines.length + " بنود"
              : text;
        return (
          `<tr><td>${n + 1}</td><td>${num(i.invoiceNumber)}</td><td>${num(day(i.invoiceDate))}</td>
 <td class="name"${brief}>${esc(label)}</td><td>${money(i.subtotal)}</td><td>${money(i.taxAmount)}</td>
 <td><b>${money(i.grandTotal)}</b></td><td>${centers(i)}</td></tr>` +
          refunds
            .filter(r => r.originalInvoiceId === i.id)
            .map(r => negative(r, false))
            .join("")
        );
      })
      .join("") +
    refunds
      .filter(r => r.statementCode !== s.statementCode)
      .map(r => negative(r, true))
      .join("");
  return `<div id="summary">${heading(s)}
 <table>${columns([3, 10, 11, 23, 11, 9, 12, 21], ["م", "رقم الفاتورة", "تاريخ الفاتورة", "البيان", "مبلغ الفاتورة", "الضريبة", "إجمالي الفاتورة", "مركز التكلفة"])}
 <tbody>${rows}</tbody><tfoot><tr><td colspan="4" class="right">إجمالي الفواتير</td>
 <td>${money(s.subtotal)}</td><td>${money(s.taxAmount)}</td><td>${money(s.grandTotal)}</td><td></td></tr>
 ${refunds.length ? '<tr><td colspan="6" class="right">إجمالي المرتجعات</td><td>' + money(s.returnsTotal) + "</td><td></td></tr>" : ""}</tfoot></table>
 <div class="words"><b>الصافي &nbsp; ${money(s.netTotal)} ريال</b><span>${amountWords(cash(s.netTotal))}</span></div>
 <div class="notes">ملاحظات &nbsp; ${esc(s.notes ?? "")}<i></i></div>
 <div class="signatures"><div><b>إعداد</b><br>${esc(s.preparedByName)}</div><div><b>صاحب العهدة</b><br>${esc(s.delegateName)}</div>
 <b>الحسابات</b><b>المهندس / سعد الزكري</b></div>
 <div class="executive">الرئيس التنفيذي<i></i>المهندس / زكري بن عبدالله الزكري</div>
 <p class="warning">لا يُعتمد أي كشط أو تعديل أو كتابة بخط اليد خارج حقول الجدول، ويجب أن تستوفي المستندات كافة التوقيعات.</p></div>`;
}
function recipient(l: Invoice["lines"][number]) {
  const r = l.recipients;
  const names = r.people.map(p => esc(p.name) + " (" + num(p.quantity) + " " + esc(p.unit ?? "") + ")");
  return names.length
    ? names.join("<br>") + (r.incomplete ? "<br>بيانات جزئية" : "")
    : esc(r.label || "غير محدد");
}
function bill(i: Invoice, n: number) {
  const lines = i.lines
    .map(
      (l, k) => `<tr><td>${k + 1}</td><td><span dir="auto">${esc(l.itemName)}</span></td>
 <td>${num(Number(l.receivedQuantity))}</td><td>${esc(l.purchaseUnit)}</td>
 <td>${num(Number(l.unitCost).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 }))}</td>
 <td>${money(l.taxAmount)}</td><td><b>${money(l.lineTotal)}</b></td><td>${esc(l.sectionName)}</td>
 <td>${esc(l.requesterName)}</td><td>${recipient(l)}</td></tr>`
    )
    .join("");
  return `<article class="bill"><div class="bill-title"><b class="seq">${String(n + 1).padStart(2, "0")}</b>
 <b>فاتورة ${num(i.invoiceNumber)}</b><span>عدد البنود ${i.lines.length}</span><b class="end">الإجمالي ${money(i.grandTotal)} ريال</b></div>
 <div class="meta"><span class="supplier">المورّد <b>${esc(i.vendorName)}</b></span>
 <span>${i.vendorTaxNumber === null ? "مورد غير مسجل ضريبيًا" : `الرقم الضريبي <b>${num(i.vendorTaxNumber)}</b>`}</span><span>تاريخ الفاتورة ${num(day(i.invoiceDate))}</span>
 <span>سند الاستلام ${num(i.receiptNumber)}</span></div>
 <table>${columns([3, 21.5, 6, 6, 9, 7.5, 9.5, 10.5, 12, 15], ["م", "الصنف", "الكمية", "الوحدة", "سعر الوحدة", "الضريبة", "الإجمالي", "مركز التكلفة", "مقدم الطلب", "المستلم"])}
 <tbody>${lines}</tbody></table></article>`;
}
function notice(r: Refund) {
  return `<div class="refund"><span>مرتجع ${num(r.returnNumber)} · إشعار ${num(r.refundReference)} · فاتورة ${num(r.invoiceNumber)} · كشف ${num(r.statementCode)}
 · ${esc(r.itemName)} (${num(Number(r.returnedQuantity))} ${esc(r.returnedUnit ?? "")}) · ${esc(r.sectionName)}</span><strong>${money(r.deductionAmount)} ريال</strong></div>`;
}
function annex({ statement: s, invoices, refunds }: Snapshot) {
  const lines = invoices.flatMap(i => i.lines);
  const dates = invoices.map(i => i.invoiceDate).sort();
  const range =
    dates[0] === dates[dates.length - 1]
      ? num(day(dates[0]))
      : num(day(dates[0])) + " إلى " + num(day(dates[dates.length - 1]));
  return `<div id="detail"><div>${heading(s, true)}
 <div class="stats"><span>الفترة ${range}</span><b>الفواتير ${invoices.length}</b><span>البنود ${lines.length}</span>
 <span>مراكز التكلفة ${new Set(lines.map(l => l.sectionId)).size}</span><b>الصافي ${money(s.netTotal)} ريال</b></div></div>
 ${invoices
   .map(
     (i, n) =>
       bill(i, n) +
       refunds
         .filter(r => r.originalInvoiceId === i.id)
         .map(notice)
         .join("")
   )
   .join("")}
 ${refunds
   .filter(r => r.statementCode !== s.statementCode)
   .map(notice)
   .join("")}
 <div class="stats total"><span>قبل الضريبة ${money(s.subtotal)}</span><span>الضريبة ${money(s.taxAmount)}</span>
 <span>الفواتير ${money(s.grandTotal)}</span><span>المرتجعات ${money(s.returnsTotal)}</span><b>الصافي ${money(s.netTotal)} ريال</b></div></div>`;
}
export function reportHtml(data: Snapshot, mode: DocumentMode, printedAt: number) {
  check(data);
  const when = riyadhTime(utcTime(printedAt));
  const code = esc(data.statement.statementCode);
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>CMMS · ${code}</title>
 <style>${style}</style></head><body>
 <template id="foot"><footer><strong>CMMS</strong><span class="code">كشف ${num(code)}</span><span class="pages"></span>
 <span>وقت الطباعة &nbsp; ${num(day(when.slice(0, 10)) + " · " + when.slice(11, 19))}</span></footer></template>
 ${mode === "detail" ? "" : summary(data)}${mode === "summary" ? "" : annex(data)}
 <script>${paginate}</script></body></html>`;
}
