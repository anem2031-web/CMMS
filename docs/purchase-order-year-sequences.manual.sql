-- Manual only. Already created and verified on cmms. Do not rerun there.
-- Before deploying to another database, confirm the unique poNumber index,
-- the legacy reservation table and the absence of the new table.
SHOW CREATE TABLE `cmms`.`purchase_orders`;
SHOW CREATE TABLE `cmms`.`purchase_order_number_counter`;
SHOW TABLES FROM `cmms` LIKE 'purchase_order_year_sequences';

-- Only on an installation missing the table. Do not seed or reset counters.
CREATE TABLE `cmms`.`purchase_order_year_sequences` (
  `sequenceYear` SMALLINT UNSIGNED NOT NULL,
  `lastNumber` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`sequenceYear`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SHOW CREATE TABLE `cmms`.`purchase_order_year_sequences`;
-- Keep both sequence tables and the existing unique index on purchase_orders.poNumber.
-- Deploy all PR writers together. A year is allocated on first official submission.
