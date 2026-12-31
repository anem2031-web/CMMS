import { getDb } from "../../_core/db/client";
import { loadUnifiedTeamNames } from "../security/unified-team-names";

// Only enrich rows returned by the warehouse read procedures. Issue and transfer
// commands use the original services and never depend on display names.
export async function withWarehouseTeamNames<T extends { teamId: number | null }>(rows: readonly T[]) {
  const ids = rows.map(row => Number(row.teamId)).filter(id => Number.isSafeInteger(id) && id > 0);
  let names = new Map<number, string>();
  if (ids.length) {
    const db = await getDb();
    if (!db) throw new Error("تعذر الاتصال بقاعدة البيانات");
    names = await loadUnifiedTeamNames(db, ids);
  }
  return rows.map(row => ({ ...row, teamName: names.get(Number(row.teamId))?.trim() || null }));
}
