import { eq, or, sql } from "drizzle-orm";
import { normalizeSupplierName } from "../../_core/catalog-supplier-matching";
import { catalogSupplierAliases as aliases, catalogSuppliers as suppliers } from "../../../drizzle/schema";
import { normalizeSupplierVat, validSupplierVat } from "../../../shared/purchase-receipt-totals";
import type { getDb } from "../../_core/db";

type Reader = Pick<NonNullable<Awaited<ReturnType<typeof getDb>>>, "select">;

// A missing VAT number alone never proves non-registration. Do not accept
// an existing supplier as new under its catalogue name or an invoice alias.
export async function reviewNewUntaxedSupplier(reader: Reader, name: string) {
  const normalized = normalizeSupplierName(name);
  if (!normalized) return { selected: null, error: "أدخل اسم المورد الجديد الكامل." };
  const [match] = await reader.select({ existingSupplierId: suppliers.id })
    .from(suppliers).where(or(
      sql`TRIM(${suppliers.nameAr}) = ${name.trim()}`,
      sql`TRIM(${suppliers.nameEn}) = ${name.trim()}`,
      sql`EXISTS (SELECT 1 FROM ${aliases} WHERE ${aliases.supplierId} = ${suppliers.id}
        AND ${aliases.normalizedAlias} = ${normalized})`
    )).limit(1);
  return { selected: null, error: match
    ? "هذا المورد موجود في الكتالوج. لا يمكن تسجيله كمورد جديد دون ضريبة." : null };
}

// A catalogue selection must prove non-registration again at receipt confirmation.
export async function reviewUntaxedSupplier(reader: Reader, name: string, id?: number) {
  if (id === undefined) return reviewNewUntaxedSupplier(reader, name);
  const [selected] = await reader.select({
    id: suppliers.id, nameAr: suppliers.nameAr, nameEn: suppliers.nameEn,
    taxNumber: suppliers.taxNumber, isActive: suppliers.isActive, vatUnregistered: suppliers.vatUnregistered,
  }).from(suppliers).where(eq(suppliers.id, id)).limit(1);
  if (!selected || Number(selected.isActive) !== 1 || Number(selected.vatUnregistered) !== 1 ||
      selected.taxNumber != null || selected.nameAr.trim() !== name.trim()) {
    return { selected: null, error: "تعذّر تأكيد بيانات المورد غير المسجل ضريبيًا. أعد اختياره من الكتالوج." };
  }
  return { selected, error: null };
}

// The ranked supplier search is limited to active suggestions. A VAT conflict
// check must also find inactive records and must never include pending candidates.
export async function supplierVatRows(reader: Reader, number: string, id?: number) {
  if (!validSupplierVat(number)) throw new Error("Invalid supplier VAT lookup");
  // Fixed digit classes cover legacy Arabic, Persian and mixed-script numbers.
  const pattern = "^" + Array.from(number, digit =>
    `[${digit}${"٠١٢٣٤٥٦٧٨٩"[Number(digit)]}${"۰۱۲۳۴۵۶۷۸۹"[Number(digit)]}]`).join("") + "$";
  return reader.select({
    id: suppliers.id, nameAr: suppliers.nameAr, nameEn: suppliers.nameEn,
    taxNumber: suppliers.taxNumber, isActive: suppliers.isActive, vatUnregistered: suppliers.vatUnregistered,
  }).from(suppliers).where(or(
    id === undefined ? undefined : eq(suppliers.id, id),
    sql`TRIM(${suppliers.taxNumber}) REGEXP ${pattern}`,
  )).orderBy(suppliers.id);
}

export async function reviewPurchaseSupplier(reader: Reader, vat: string, id?: number) {
  const number = normalizeSupplierVat(vat);
  if (!validSupplierVat(number)) return { selected: null, error: "الرقم الضريبي غير صالح." };
  const rows = await supplierVatRows(reader, number, id);
  const selected = rows.find(row => row.id === id) ?? null;
  if (id !== undefined) {
    if (!selected || !Number(selected.isActive)) {
      return { selected: null, error: "المورد المختار غير موجود أو غير نشط. أعد اختيار المورد." };
    }
    if (selected.vatUnregistered) return { selected: null, error: "المورد غير مسجل ضريبيًا. أعد اختياره من الكتالوج." };
    const stored = normalizeSupplierVat(selected.taxNumber ?? "");
    if (!validSupplierVat(stored)) {
      return { selected: null, error: "الرقم الضريبي للمورد مفقود أو غير صحيح. صحّحه في الكتالوج ضمن الموردين، ثم أعد اختيار المورد." };
    }
    if (stored !== number) {
      return { selected: null, error: "الرقم الضريبي لا يطابق سجل المورد في الكتالوج. أعد اختيار المورد لتحديث بياناته." };
    }
  }
  const matches = rows.filter(row => normalizeSupplierVat(row.taxNumber ?? "") === number);
  if (matches.some(row => row.id !== id)) {
    const names = matches.map(row =>
      `${row.nameAr || row.nameEn} (#${row.id})${Number(row.isActive) ? "" : " (غير نشط)"}`).join("، ");
    const message = matches.length === 1
      ? `الرقم الضريبي مسجّل للمورد ${names}. اختره من الكتالوج أو راجع بياناته في قسم الموردين.`
      : `الرقم الضريبي مكرّر لدى الموردين ${names}. صحّح التكرار في الكتالوج ضمن الموردين، ثم أعد الاختيار.`;
    return { selected: null, error: message };
  }
  return { selected, error: null };
}
