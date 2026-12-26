import { sql, type SQL } from "drizzle-orm";

export interface CustodyTx {
  execute(query: SQL): Promise<unknown>;
}
export async function rows<T>(tx: CustodyTx, query: SQL): Promise<T[]> {
  const [result] = await tx.execute(query) as [unknown];
  if (!Array.isArray(result)) throw new Error("تعذرت قراءة بيانات التصفية.");
  return result as T[];
}

export async function writeOne(tx: CustodyTx, query: SQL) {
  const [result] = await tx.execute(query) as [{ affectedRows: number; insertId?: number; warningStatus?: number }];
  if (result?.affectedRows !== 1 || result.warningStatus) throw new Error("لم يكتمل حفظ بيانات التصفية.");
  return Number(result.insertId);
}

export function statementCode(delegateCode: number, number: number) {
  for (const n of [delegateCode, number]) {
    if (!Number.isSafeInteger(n) || n <= 0 || n > 4294967295) throw new Error("رقم تسلسل العهدة غير صالح.");
  }
  return "D" + String(delegateCode).padStart(2, "0") + "-" + String(number).padStart(3, "0");
}

// Only called in the issuing transaction, after locking the delegate's user row.
// Concurrent first-time allocations are arbitrated by the unique code constraint.
export async function allocateNumber(tx: CustodyTx, delegateId: number, now: string) {
  const [counter] = await rows<{delegateCode: number; lastNumber: number}>(tx, sql`
    SELECT delegateCode,lastNumber FROM custody_delegate_sequences WHERE delegateId=${delegateId} FOR UPDATE`);
  const [latest] = await rows<{statementNumber: number; statementCode: string}>(tx, sql`
    SELECT statementNumber,statementCode FROM custody_statements WHERE delegateId=${delegateId}
    ORDER BY statementNumber DESC LIMIT 1 FOR UPDATE`);
  if (counter) {
    if (latest?.statementNumber !== counter.lastNumber || latest.statementCode !== statementCode(counter.delegateCode, counter.lastNumber))
      throw new Error("تسلسل المندوب لا يطابق آخر كشف صادر. راجع الترقيم.");
    const number = counter.lastNumber + 1;
    const code = statementCode(counter.delegateCode, number);
    await writeOne(tx, sql`UPDATE custody_delegate_sequences SET lastNumber=${number},updatedAt=${now}
      WHERE delegateId=${delegateId} AND lastNumber=${counter.lastNumber}`);
    return { code, number };
  }
  if (latest) throw new Error("يوجد كشف سابق دون سجل ترقيم للمندوب.");
  const [last] = await rows<{delegateCode: number}>(tx, sql`
    SELECT delegateCode FROM custody_delegate_sequences ORDER BY delegateCode DESC LIMIT 1 FOR UPDATE`);
  const next = (last?.delegateCode ?? 0) + 1;
  const code = statementCode(next, 1);
  await writeOne(tx, sql`INSERT INTO custody_delegate_sequences
    (delegateId,delegateCode,lastNumber,createdAt,updatedAt) VALUES (${delegateId},${next},1,${now},${now})`);
  return { code, number: 1 };
}
