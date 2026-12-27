import { sql, type SQL } from "drizzle-orm";

// The approval is unique per inventory row. No conversion ratio is implied.
function usesFutureUnit(id: SQL) {
  return sql`EXISTS (SELECT 1 FROM audit_logs approval
    WHERE approval.entityType='inventory' AND approval.entityId=${id}
      AND approval.action='approve_inventory_issue_unit'
      AND JSON_UNQUOTE(JSON_EXTRACT(approval.newValues,'$.futureOnly'))='true')`;
}

// Used only when picking the unit of a NEW operational request, never an existing one.
export const approvedEmptyStock = sql`(i.quantity=0 AND i.isFrozen=0 AND i.issueUnitApprovedAt IS NOT NULL
  AND ${usesFutureUnit(sql`i.id`)})`;

/** Never add an old lot in a different unit to the current balance through a return or count. */
export async function checkPriorLotUnit(tx: any, inventoryId: number, approvedAt: unknown,
  currentUnit: string | null, lotUnit: string | null) {
  if (!approvedAt || (lotUnit?.trim() && lotUnit.trim() === currentUnit?.trim())) return;
  const [rows] = await tx.execute(sql`SELECT ${usesFutureUnit(sql`${inventoryId}`)} AS futureOnly`);
  if (!Array.isArray(rows) || rows.length !== 1 || ![0, 1].includes(Number(rows[0].futureOnly))) {
    throw new Error("تعذر التحقق من وحدة الدفعة السابقة.");
  }
  if (Number(rows[0].futureOnly)) {
    throw new Error(`وحدة الدفعة السابقة «${lotUnit || "غير محددة"}» تختلف عن الوحدة المعتمدة «${currentUnit}». راجع الدفعة قبل إعادتها إلى الرصيد.`);
  }
}
