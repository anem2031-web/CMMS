-- Optional, operator-run, read only. Returns aggregate counts and no identities.
-- The receipt count precedes checks on ownership, pricing, totals and returns.
SELECT
  (SELECT COUNT(*) FROM information_schema.TABLES
    WHERE TABLE_SCHEMA='cmms' AND TABLE_TYPE='BASE TABLE' AND TABLE_NAME IN
    ('custody_delegate_sequences','custody_statements','custody_statement_invoices',
     'custody_statement_items','custody_statement_returns','custody_statement_attachments')) AS custody_tables,
  (SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA='cmms' AND TABLE_NAME='custody_statements'
      AND COLUMN_NAME IN ('statementCode','requestHash') AND IS_NULLABLE='NO') AS numbering_fields,
  (SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA='cmms' AND TABLE_NAME='custody_statements'
      AND INDEX_NAME IN ('uq_custody_statement_number','uq_custody_delegate_statement')) AS old_index_columns,
  (SELECT COUNT(*) FROM (
    SELECT INDEX_NAME FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA='cmms' AND TABLE_NAME='custody_statements' AND NON_UNIQUE=0
    GROUP BY INDEX_NAME
    HAVING (INDEX_NAME='uq_custody_statement_code' AND GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX)='statementCode')
        OR (INDEX_NAME='uq_custody_delegate_year_number' AND GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX)='delegateId,statementYear,statementNumber')
        OR (INDEX_NAME='uq_custody_idempotency' AND GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX)='idempotencyKey')
  ) AS verified_indexes) AS statement_unique_keys,
  (SELECT COUNT(*) FROM cmms.warehouse_receipts
    WHERE status='confirmed' AND purchaseOrderId IS NOT NULL AND invoiceDate >= '2027-01-01') AS receipts_in_date_range;
