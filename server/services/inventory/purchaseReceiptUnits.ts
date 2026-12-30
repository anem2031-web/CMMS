import { and, eq, inArray, sql } from "drizzle-orm";
import { catalogItems } from "../../../drizzle/schema";
import { readScopeChunks } from "../../_core/authz/read-batch";
import type { ReceiptFactor } from "../../../shared/receipt-conversion";

export function purchaseCatalogUnits(db: any, ids: number[], activeOnly = false) {
  return readScopeChunks<{ id: number; unit: string | null }>(ids, part =>
    db.select({ id: catalogItems.id, unit: catalogItems.unit }).from(catalogItems)
      .where(and(inArray(catalogItems.id, part), activeOnly ? eq(catalogItems.isActive, 1) : undefined)));
}

// The receipt editor posts to the active main warehouse. Do not infer the
// current setting from the newest lot, which may have a different pack size.
export function purchaseStockSettings(db: any, ids: number[]) {
  return readScopeChunks<ReceiptFactor>(ids, async part => {
    const result = await db.execute(sql`
      SELECT i.linkedItemId AS catalogItemId, i.purchaseUnit,
        COALESCE(NULLIF(TRIM(i.issueUnit),''),i.unit) AS issueUnit,i.conversionFactor
      FROM inventory i JOIN warehouses w ON w.id=i.warehouseId
      WHERE w.type='main' AND w.isActive=1 AND i.isFrozen=0 AND i.issueUnitApprovedAt IS NOT NULL
        AND i.linkedItemId IN (${sql.join(part.map(id => sql`${id}`), sql`, `)})
      ORDER BY i.linkedItemId, (i.quantity>0) DESC, i.id`);
    if (!Array.isArray(result?.[0])) throw new Error("تعذرت قراءة وحدة الصرف المعتمدة");
    return result[0].map((row: ReceiptFactor) => ({
      catalogItemId: Number(row.catalogItemId), purchaseUnit: row.purchaseUnit || "",
      issueUnit: row.issueUnit, conversionFactor: Number(row.conversionFactor),
    }));
  });
}

// A stock record's initial conversion is not necessarily the latest pack size.
// Include exhausted lots, exclude opening counts, and rank before returning rows.
export function lastReceiptFactors(db: any, ids: number[]) {
  return readScopeChunks<ReceiptFactor>(ids, async part => {
    const result = await db.execute(sql`
      SELECT catalogItemId, purchaseUnit, issueUnit, conversionFactor
      FROM (
        SELECT l.catalogItemId, TRIM(l.purchaseUnit) AS purchaseUnit, TRIM(l.issueUnit) AS issueUnit,
          l.conversionFactor,
          ROW_NUMBER() OVER (
            PARTITION BY l.catalogItemId, TRIM(l.purchaseUnit), TRIM(l.issueUnit)
            ORDER BY r.receivedAt DESC, r.id DESC, l.id DESC
          ) AS positionInHistory
        FROM inventory_lots l
        INNER JOIN warehouse_receipts r ON r.id = l.receiptId
        WHERE l.sourceType = 'receipt' AND r.status IN ('confirmed','approved')
          AND l.catalogItemId IN (${sql.join(part.map(id => sql`${id}`), sql`, `)})
          AND TRIM(l.purchaseUnit) <> '' AND TRIM(l.issueUnit) <> ''
      ) ranked WHERE positionInHistory = 1`);
    if (!Array.isArray(result?.[0])) throw new Error("تعذرت قراءة معاملات الاستلام السابقة");
    return result[0].map((row: ReceiptFactor) => ({
      catalogItemId: Number(row.catalogItemId), purchaseUnit: row.purchaseUnit,
      issueUnit: row.issueUnit, conversionFactor: Number(row.conversionFactor),
    }));
  });
}
