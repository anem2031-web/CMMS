import { sql, type SQL } from "drizzle-orm";
import { riyadhTime, utcTime } from "./timestamp-audit/clock";

// Must use the order writer's transaction. The upsert locks one year's row
// until both the request and its items commit, including the first reservation.
export async function getNextPONumber(tx: { execute(query: SQL): Promise<unknown> }, submittedAt: Date) {
  const year = Number(riyadhTime(utcTime(submittedAt.getTime())).slice(0, 4));
  for (;;) {
    const [write] = await tx.execute(sql`INSERT INTO purchase_order_year_sequences (sequenceYear,lastNumber)
      VALUES (${year},1) ON DUPLICATE KEY UPDATE lastNumber=lastNumber+1`) as
      [{ affectedRows: number; warningStatus?: number }];
    if (![1, 2].includes(write?.affectedRows) || write.warningStatus) {
      throw new Error("تعذّر تحديث عدّاد طلبات الشراء السنوي.");
    }
    const [rows] = await tx.execute(sql`SELECT lastNumber FROM purchase_order_year_sequences
      WHERE sequenceYear=${year} FOR UPDATE`) as [{ lastNumber: number }[]];
    const seq = rows[0]?.lastNumber;
    if (!Number.isSafeInteger(seq) || seq < 1 || seq > 4294967295) {
      throw new Error("رقم طلب الشراء السنوي غير صالح.");
    }
    const poNumber = `PR-${year}-${String(seq).padStart(4, "0")}`;
    // A legacy reservation can outlive its deleted order. Check both indexed
    // keys without using the former global counter as this year's starting point.
    const [used] = await tx.execute(sql`SELECT 1 FROM purchase_order_number_counter WHERE id=${seq} AND year=${year}
      UNION ALL SELECT 1 FROM purchase_orders WHERE poNumber=${poNumber} LIMIT 1`) as [unknown[]];
    if (!Array.isArray(used)) throw new Error("تعذّر التحقق من رقم طلب الشراء.");
    if (used.length === 0) return poNumber;
  }
}
