-- CMMS: run once before deploying. Existing receipts keep their amounts.
ALTER TABLE `cmms`.`warehouse_receipts`
  ADD COLUMN `invoiceDiscount` DECIMAL(12,2) NOT NULL DEFAULT 0.00;
