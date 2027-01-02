import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { prepareCustodyInvoices } from "../../server/services/delegate-custody/prepare.ts";
import { issueCustodyStatement } from "../../server/services/delegate-custody/issue.ts";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

// In-memory test data only. The application database module is never imported.
export function fixture(t) {
  const memory = new DatabaseSync(":memory:");
  t.after(() => memory.close());
  const dialect = new MySqlDialect();
  const queries = [];
  const source = {
    supplierFollowup: true,
    async select(query) {
      const { sql, params } = dialect.sqlToQuery(query);
      assert.match(sql.trim(), /^SELECT /);
      queries.push({ sql, params });
      return memory.prepare(sql).all(...params);
    },
  };
  const exec = sql => memory.exec(sql);
  exec(`
    CREATE TABLE warehouse_receipts(id INTEGER PRIMARY KEY,receiptNumber,purchaseOrderId,totalItems,status,vendorName,vendorTaxNumber,invoiceNumber,invoiceDate,subtotal,taxAmount,grandTotal,isDuplicate,duplicateOfId,catalogSupplierId,supplierCandidateId,invoiceDiscount,vatUnregistered);
    CREATE TABLE catalog_supplier_candidates(id INTEGER PRIMARY KEY,receiptId,vatUnregistered,status,resolvedSupplierId,taxNumber);
    CREATE TABLE catalog_suppliers(id INTEGER PRIMARY KEY,taxNumber,vatUnregistered INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE warehouse_receipt_items(id INTEGER PRIMARY KEY,receiptId,itemName,receivedQuantity,purchaseUnit,unitCost,taxRate,taxAmount,lineTotal,purchaseOrderItemId);
    CREATE TABLE purchase_orders(id INTEGER PRIMARY KEY,requestedById,sectionId);
    CREATE TABLE purchase_order_items(id INTEGER PRIMARY KEY,purchaseOrderId,sectionId,purchasedById,supplierInvoiceNumber);
    CREATE TABLE users(id INTEGER PRIMARY KEY,name);
    CREATE TABLE sections(id INTEGER PRIMARY KEY,name);
    CREATE TABLE delegate_pricing_bundle_items(bundleId,purchaseOrderItemId,removedAt);
    CREATE TABLE delegate_pricing_bundles(id INTEGER PRIMARY KEY,delegateId,status,sentAt);
    CREATE TABLE inventory_lots(id INTEGER PRIMARY KEY,receiptId,receiptItemId,purchaseOrderItemId,originalQuantity,remainingQuantity,issueUnit,sourceType);
    CREATE TABLE inventory_transactions(id INTEGER PRIMARY KEY,lotId,quantity,unitSnapshot,type,transactionType);
    CREATE TABLE delivery_documents(id INTEGER PRIMARY KEY,inventoryTransactionId,lotId,unit,deliveredToId,deliveredToName);
    CREATE TABLE warehouse_returns(id INTEGER PRIMARY KEY,receiptId,returnNumber,lotId,purchaseOrderItemId,returnedQuantity,sourceDeliveryDocumentId);
    CREATE TABLE supplier_return_cases(id INTEGER PRIMARY KEY,returnId,receiptId,receiptItemId,lotId,purchaseOrderItemId,delegateId,handoverStatus,resolution,originalPurchaseValue,returnedQuantity,returnedUnit);
    CREATE TABLE supplier_return_settlements(id INTEGER PRIMARY KEY,caseId,referenceNumber,amount,type,status,currency,valuationBasis,sourceCreditId,completedById,completedAt);
    CREATE TABLE supplier_return_replacement_links(receiptId);
    INSERT INTO users VALUES (5,'مندوب أ'),(6,'مندوب ب'),(7,'مقدم أ'),(8,'مقدم ب');
    INSERT INTO sections VALUES (2,'الكهرباء'),(3,'السباكة'),(9,'قسم رأس الطلب');
    INSERT INTO warehouse_receipts VALUES (1,'RCV-1',10,3,'confirmed','مورد','310000000000003','F-99','2027-01-19','40.00','6.00','46.00',0,NULL,NULL,NULL,'0.00',NULL);
    INSERT INTO purchase_orders VALUES (10,7,9),(11,8,9);
    INSERT INTO purchase_order_items VALUES (20,10,2,5,'GROUP'),(21,11,3,5,'GROUP'),(22,11,2,5,'GROUP');
    INSERT INTO warehouse_receipt_items VALUES (30,1,'كابل','2','كرتون','10.0000','15','3.00','23.00',20),
      (31,1,'محبس','1','قطعة','10.0000','15','1.50','11.50',21),(32,1,'مصباح','2','قطعة','5.0000','15','1.50','11.50',22);
    INSERT INTO delegate_pricing_bundles VALUES (40,5,'archived','2027-01-17'),(41,5,'sent','2027-01-18');
    INSERT INTO delegate_pricing_bundle_items VALUES (40,20,NULL),(41,21,NULL),(41,22,NULL);
    INSERT INTO inventory_lots VALUES (50,1,30,20,'24.000','24.000','قطعة','receipt'),(51,1,31,21,'1.000','1.000','قطعة','receipt');
  `);
  const history = { receipts: new Map(), returns: new Map() };
  const read = (ids = [1]) => prepareCustodyInvoices(source, ids, history);
  const first = async () => (await read())[0];
  const refund = () =>
    exec(`
    INSERT INTO warehouse_returns VALUES (61,1,'RTN-61',51,21,1,NULL);
    INSERT INTO supplier_return_cases VALUES (71,61,1,31,51,21,5,'accepted','refund','11.5000','1.000','قطعة');
    INSERT INTO supplier_return_settlements VALUES (81,71,'REF-81','11.5000','cash_refund','completed','SAR','tax_inclusive',82,5,'2027-01-20'),
      (82,71,NULL,'11.5000','supplier_credit','completed','SAR','tax_inclusive',NULL,5,'2027-01-20');
  `);
  return { source, exec, queries, history, read, first, refund, memory, dialect };
}

export async function issuance(t) {
  const base = fixture(t);
  const { exec, memory, dialect } = base;
  exec(`
    PRAGMA foreign_keys=ON;
    ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'delegate';
    ALTER TABLE users ADD COLUMN isActive INTEGER DEFAULT 1;
    INSERT INTO users VALUES (9,'أمين المستودع','warehouse',1);
    ALTER TABLE purchase_order_items ADD COLUMN purchasedAt INTEGER DEFAULT 1750000000;
    CREATE TABLE timestamp_audit_events(userId,entityId,entityType,actionCode,outcome,roleSnapshot,receivedAt,completedAt);
    CREATE TABLE custody_delegate_sequences(delegateId INTEGER PRIMARY KEY,delegateCode INTEGER UNIQUE,lastNumber INTEGER,createdAt,updatedAt);
    CREATE TABLE custody_statements(id INTEGER PRIMARY KEY,statementNumber,statementCode TEXT UNIQUE,requestHash,statementDate,delegateId,
      delegateName,preparedById,preparedByName,invoiceCount,returnCount,subtotal,taxAmount,grandTotal,returnsTotal,netTotal,notes,
      idempotencyKey TEXT UNIQUE,createdAt,issuedAt,
      statementYear INTEGER GENERATED ALWAYS AS (CAST(substr(statementDate,1,4) AS INTEGER)) VIRTUAL,
      UNIQUE(delegateId,statementYear,statementNumber));
    CREATE TABLE custody_statement_invoices(id INTEGER PRIMARY KEY,statementId REFERENCES custody_statements(id),
      sequenceNumber,receiptId UNIQUE,receiptNumber,invoiceNumber,invoiceDate,vendorName,vendorTaxNumber,description,itemCount,
      subtotal,taxAmount,grandTotal,createdAt,unregisteredSupplierId,UNIQUE(unregisteredSupplierId,invoiceNumber),UNIQUE(vendorTaxNumber,invoiceNumber),UNIQUE(statementId,sequenceNumber));
    CREATE TABLE custody_statement_items(id INTEGER PRIMARY KEY,statementInvoiceId REFERENCES custody_statement_invoices(id),
      sequenceNumber,receiptItemId UNIQUE,purchaseOrderId,purchaseOrderItemId,bundleId,purchasedById,itemName,receivedQuantity,
      purchaseUnit,unitCost,taxRate,taxAmount,lineTotal,sectionId,sectionName,requestedById,requesterName,
      recipientsSnapshot,lotsSnapshot,createdAt,UNIQUE(statementInvoiceId,sequenceNumber));
    CREATE TABLE custody_statement_returns(id INTEGER PRIMARY KEY,statementId REFERENCES custody_statements(id),
      originalStatementItemId REFERENCES custody_statement_items(id),returnId UNIQUE,returnNumber,refundSettlementId UNIQUE,
      refundReference,returnedQuantity,returnedUnit,originalRefundAmount,deductionAmount,currency,refundCompletedAt,createdAt);
    CREATE TABLE custody_statement_attachments(id INTEGER PRIMARY KEY,statementInvoiceId REFERENCES custody_statement_invoices(id),
      statementReturnId REFERENCES custody_statement_returns(id),attachmentType,fileName,fileKey UNIQUE,mimeType,fileSize,
      uploadedById,uploadedByName,uploadedAt,createdAt);
  `);
  const one = stmt => memory.prepare(stmt).get();
  const bytes = await sharp({ create: { width: 2, height: 2, channels: 3, background: "#345667" } })
    .png()
    .toBuffer();
  const now = Date.parse("2027-01-26T21:10:00.000Z");
  const actor = { id: 9, role: "warehouse" };
  const port = {
    now: () => now,
    async canIssue(_, user) {
      return user.id === 9 && user.role === "warehouse";
    },
    async readUpload(id, photo) {
      return { ...photo, uploaderId: id, uploadedAtMs: now - 1000, bytes, fileName: "صورة.png" };
    },
    async transaction(work) {
      exec("BEGIN");
      try {
        const result = await work({
          async execute(q) {
            const { sql, params } = dialect.sqlToQuery(q);
            const stmt = sql
              .trim()
              .replace(/ FOR UPDATE$/i, "")
              .replace(/TIMESTAMPDIFF\(SECOND,'1970-01-01 00:00:00',(e\.\w+)\)/g, "$1")
              .replaceAll("UNIX_TIMESTAMP(i.purchasedAt)", "i.purchasedAt");
            if (/^SELECT/.test(stmt)) return [memory.prepare(stmt).all(...params), []];
            assert.match(stmt, /^(INSERT INTO custody_|UPDATE custody_delegate_sequences)/);
            const r = memory.prepare(stmt).run(...params);
            return [{ insertId: Number(r.lastInsertRowid), affectedRows: r.changes, warningStatus: 0 }, []];
          },
        });
        exec("COMMIT");
        return result;
      } catch (error) {
        exec("ROLLBACK");
        throw error;
      }
    },
  };
  function addReceipt(n, buyer = 5) {
    const item = 100 + n;
    exec(`INSERT INTO warehouse_receipts VALUES (${n},'RCV-${n}',10,1,'confirmed','مورد','310000000000003','F-B${n}','2027-01-20','10.00','1.50','11.50',0,NULL,NULL,NULL,'0.00',NULL);
      INSERT INTO purchase_order_items (id,purchaseOrderId,sectionId,purchasedById) VALUES (${item},10,2,${buyer});
      INSERT INTO warehouse_receipt_items VALUES (${item},${n},'مفتاح','1','قطعة','10.0000','15','1.50','11.50',${item});
      INSERT INTO delegate_pricing_bundles VALUES (${item},${buyer},'sent','2027-01-19');
      INSERT INTO delegate_pricing_bundle_items VALUES (${item},${item},NULL);`);
  }
  const photo = (sourceId, kind = "invoice") => ({
    kind,
    sourceId,
    fileKey: "custody-v1/u-9/" + randomUUID() + ".png",
  });
  const input = (ids = [1], delegateId = 5) => ({
    idempotencyKey: randomUUID(),
    delegateId,
    receiptIds: ids,
    photos: ids.map(id => photo(id)),
  });
  const issue = request => issueCustodyStatement(port, actor, request);
  return { ...base, actor, port, one, addReceipt, photo, input, issue };
}
