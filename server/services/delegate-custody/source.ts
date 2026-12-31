import { CUSTODY_START } from "../../../shared/delegate-custody.ts";
import { sql, type SQL } from "drizzle-orm";
import { groupReadRows, readScopeChunks } from "../../_core/authz/read-batch.ts";

// Internal projection only. The caller supplies a complete, authorized receipt scope
// and a SELECT reader for a single snapshot. No client, credentials or RPC here.
export type CustodySource = {
  select: (query: SQL) => Promise<unknown[]>;
  supplierFollowup: boolean;
};
type Header = {
  id: number; receiptNumber: string; purchaseOrderId: number; totalItems: number;
  vendorName: string | null; vendorTaxNumber: string | null; invoiceNumber: string | null;
  invoiceDate: string | null; subtotal: string | null; invoiceDiscount?: string; taxAmount: string | null;
  vatUnregistered: number; unregisteredSupplierId: number | null;
  grandTotal: string | null; duplicate: number; replacement: number;
};
export type Line = {
  id: number; receiptId: number; purchaseOrderItemId: number | null; purchaseOrderId: number | null;
  itemName: string; receivedQuantity: string; purchaseUnit: string | null; unitCost: string;
  taxRate: string; taxAmount: string; lineTotal: string; sectionId: number | null;
  sectionName: string | null; purchasedById: number | null; buyerName: string | null;
  requestedById: number | null; requester: string | null;
};
type Bundle = { purchaseOrderItemId: number; bundleId: number; delegateId: number };
export type Lot = {
  id: number; receiptId: number; receiptItemId: number; purchaseOrderItemId: number | null;
  originalQuantity: string; remainingQuantity: string; issueUnit: string | null;
};
export type Delivery = {
  lotId: number; movementId: number; quantity: string; unitSnapshot: string | null;
  documentId: number | null; documentLotId: number | null; documentUnit: string | null;
  deliveredToId: number | null; deliveredToName: string | null;
};
export type SupplierReturn = {
  id: number; receiptId: number; returnNumber: string; lotId: number | null;
  purchaseOrderItemId: number | null; returnedQuantity: number;
};
export type Refund = {
  returnId: number; receiptId: number; receiptItemId: number; lotId: number; purchaseOrderItemId: number;
  returnedQuantity: string; delegateId: number; referenceNumber: string; amount: string; refundId: number;
  returnedUnit: string | null; completedAt: string;
};

// Never join deliveries, bundle history or refunds into the monetary lines.
export async function loadCustodySource(source: CustodySource, receiptIds: number[]) {
  const read = <T>(ids: number[], query: (list: SQL) => SQL) =>
    readScopeChunks<T>(ids, chunk => source.select(query(sql.join(chunk.map(id => sql`${id}`), sql`,`))) as Promise<T[]>);
  // Use the receipt declaration, or the linked candidate on legacy receipts.
  // A later registration change or a missing VAT number cannot reclassify a receipt.
  const receipts = await read<Header>(receiptIds, ids => sql`
    SELECT r.id,r.receiptNumber,r.purchaseOrderId,r.totalItems,r.vendorName,r.vendorTaxNumber,
      COALESCE(r.vatUnregistered,c.vatUnregistered,0) AS vatUnregistered,
      CASE WHEN r.vendorTaxNumber IS NULL AND (
        (r.supplierCandidateId IS NULL AND r.vatUnregistered=1) OR
        (COALESCE(r.vatUnregistered,1)=1 AND c.vatUnregistered=1 AND c.status='approved_new'
          AND c.taxNumber IS NULL AND s.id=c.resolvedSupplierId)
      ) THEN s.id END AS unregisteredSupplierId,
      r.invoiceNumber,CAST(r.invoiceDate AS CHAR) AS invoiceDate,r.subtotal,r.invoiceDiscount,r.taxAmount,r.grandTotal,
      (r.isDuplicate=1 OR r.duplicateOfId IS NOT NULL OR EXISTS (
        SELECT 1 FROM warehouse_receipts other WHERE other.id<>r.id AND other.status='confirmed'
          AND other.purchaseOrderId IS NOT NULL AND other.invoiceNumber=r.invoiceNumber
          AND (other.vendorTaxNumber=r.vendorTaxNumber OR
            (r.vendorTaxNumber IS NULL AND other.vendorTaxNumber IS NULL AND other.catalogSupplierId=r.catalogSupplierId))
      )) AS duplicate,
      ${source.supplierFollowup ? sql`EXISTS (
        SELECT 1 FROM supplier_return_replacement_links link WHERE link.receiptId=r.id
      )` : sql`0`} AS replacement
    FROM warehouse_receipts r
    LEFT JOIN catalog_supplier_candidates c ON c.id=r.supplierCandidateId AND c.receiptId=r.id
    LEFT JOIN catalog_suppliers s ON s.id=r.catalogSupplierId
    WHERE r.id IN (${ids}) AND r.status='confirmed' AND r.purchaseOrderId IS NOT NULL
      AND r.invoiceDate >= ${sql.raw("'" + CUSTODY_START + "'")}
    ORDER BY r.id`);
  const ids = receipts.map(r => r.id);
  const lines = await read<Line>(ids, list => sql`
    SELECT l.id,l.receiptId,l.itemName,l.receivedQuantity,l.purchaseUnit,l.unitCost,l.taxRate,l.taxAmount,l.lineTotal,
      l.purchaseOrderItemId,p.id AS purchaseOrderId,i.sectionId,s.name AS sectionName,i.purchasedById,
      buyer.name AS buyerName,p.requestedById,u.name AS requester
    FROM warehouse_receipt_items l
    LEFT JOIN purchase_order_items i ON i.id=l.purchaseOrderItemId
    LEFT JOIN purchase_orders p ON p.id=i.purchaseOrderId
    LEFT JOIN sections s ON s.id=i.sectionId
    LEFT JOIN users buyer ON buyer.id=i.purchasedById
    LEFT JOIN users u ON u.id=p.requestedById
    WHERE l.receiptId IN (${list}) ORDER BY l.receiptId,l.id`);
  const bundles = await read<Bundle>(lines.flatMap(l => l.purchaseOrderItemId ? [l.purchaseOrderItemId] : []), list => sql`
    SELECT m.purchaseOrderItemId,b.id AS bundleId,b.delegateId
    FROM delegate_pricing_bundle_items m JOIN delegate_pricing_bundles b ON b.id=m.bundleId
    WHERE m.purchaseOrderItemId IN (${list}) AND m.removedAt IS NULL
      AND b.status IN ('sent','archived') AND b.sentAt IS NOT NULL`);
  const lots = await read<Lot>(ids, list => sql`
    SELECT id,receiptId,receiptItemId,purchaseOrderItemId,originalQuantity,remainingQuantity,issueUnit
    FROM inventory_lots WHERE receiptId IN (${list}) AND sourceType='receipt' ORDER BY id`);
  const deliveries = await read<Delivery>(lots.map(l => l.id), list => sql`
    SELECT t.lotId,t.id AS movementId,t.quantity,t.unitSnapshot,d.id AS documentId,
      d.lotId AS documentLotId,d.unit AS documentUnit,d.deliveredToId,d.deliveredToName
    FROM inventory_transactions t LEFT JOIN delivery_documents d ON d.inventoryTransactionId=t.id
    WHERE t.lotId IN (${list}) AND t.type='out' AND t.transactionType='delivery' ORDER BY t.id,d.id`);
  const returns = await read<SupplierReturn>(ids, list => sql`
    SELECT id,returnNumber,receiptId,lotId,purchaseOrderItemId,returnedQuantity
    FROM warehouse_returns WHERE receiptId IN (${list}) AND sourceDeliveryDocumentId IS NULL ORDER BY id`);
  const refunds = source.supplierFollowup ? await read<Refund>(returns.map(r => r.id), list => sql`
    SELECT c.returnId,c.receiptId,c.receiptItemId,c.lotId,c.purchaseOrderItemId,c.returnedQuantity,c.delegateId,
      f.referenceNumber,f.amount,f.id AS refundId,c.returnedUnit,CAST(f.completedAt AS CHAR) AS completedAt
    FROM supplier_return_cases c JOIN supplier_return_settlements f ON f.caseId=c.id
    JOIN supplier_return_settlements credit ON credit.id=f.sourceCreditId AND credit.caseId=c.id
    WHERE c.returnId IN (${list}) AND c.handoverStatus='accepted' AND c.resolution='refund'
      AND credit.type='supplier_credit' AND credit.status='completed' AND credit.amount=f.amount
      AND credit.currency=f.currency AND credit.valuationBasis=f.valuationBasis
      AND f.completedById=c.delegateId AND f.completedAt IS NOT NULL
      AND f.type='cash_refund' AND f.status='completed' AND f.currency='SAR'
      AND f.valuationBasis='tax_inclusive' AND f.amount=c.originalPurchaseValue`) : [];
  return {
    receipts, lines: groupReadRows(lines, l => l.receiptId),
    bundles: groupReadRows(bundles, b => b.purchaseOrderItemId),
    lots: groupReadRows(lots, l => l.receiptItemId),
    deliveries: groupReadRows(deliveries, d => d.lotId),
    returns: groupReadRows(returns, r => r.receiptId),
    refunds: groupReadRows(refunds, f => f.returnId),
  };
}
