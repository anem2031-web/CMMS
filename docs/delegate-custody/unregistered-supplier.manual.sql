-- Manual only. Check the target schema before deployment. Do not run twice.
-- 1. Read only. Expect three rows, with vendorTaxNumber VARCHAR(50).
SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA='cmms' AND (
  (TABLE_NAME='catalog_supplier_candidates' AND COLUMN_NAME IN ('receiptId','vatUnregistered'))
  OR (TABLE_NAME='custody_statement_invoices' AND COLUMN_NAME IN ('vendorTaxNumber','unregisteredSupplierId','invoiceNumber'))
)
ORDER BY TABLE_NAME,COLUMN_NAME;

-- 2. Only new declarations can set this marker to 1.
ALTER TABLE cmms.catalog_supplier_candidates
  ADD COLUMN vatUnregistered TINYINT NOT NULL DEFAULT 0;

-- 3. Establish alternate duplicate protection before allowing a missing VAT number.
ALTER TABLE cmms.custody_statement_invoices
  ADD COLUMN unregisteredSupplierId INT NULL;

ALTER TABLE cmms.custody_statement_invoices
  ADD UNIQUE KEY uq_custody_unregistered_invoice (unregisteredSupplierId, invoiceNumber);

-- 4. Verify both unique indexes before continuing.
SELECT INDEX_NAME, NON_UNIQUE, SEQ_IN_INDEX, COLUMN_NAME
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA='cmms' AND TABLE_NAME='custody_statement_invoices'
  AND INDEX_NAME IN ('uq_custody_vendor_invoice','uq_custody_unregistered_invoice')
ORDER BY INDEX_NAME, SEQ_IN_INDEX;

-- 5. Preserve the existing VAT number type, collation and unique index.
ALTER TABLE cmms.custody_statement_invoices
  MODIFY COLUMN vendorTaxNumber VARCHAR(50) COLLATE utf8mb4_unicode_ci NULL;

-- 6. Read only. Expect five rows, including both nullable supplier identifiers.
SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA='cmms' AND (
  (TABLE_NAME='catalog_supplier_candidates' AND COLUMN_NAME IN ('receiptId','vatUnregistered'))
  OR (TABLE_NAME='custody_statement_invoices' AND COLUMN_NAME IN ('vendorTaxNumber','unregisteredSupplierId','invoiceNumber'))
)
ORDER BY TABLE_NAME,COLUMN_NAME;
