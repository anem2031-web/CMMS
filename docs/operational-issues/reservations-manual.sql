-- CMMS / MySQL 8.0.16+. Manual only. Run in order before deploying the new application.
-- 1. Read only. Confirm both tables exist, quantity is DECIMAL(12,3),
-- status is ENUM('pending','approved','completed') and none of the new fields exist.
-- If the schema differs or this script has partially run, stop and review it.
SELECT VERSION() AS mysql_version, TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, COLUMN_DEFAULT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA='cmms' AND (
  (TABLE_NAME='inventory_lot_balances' AND COLUMN_NAME IN ('quantity','operationalReserved')) OR
  (TABLE_NAME='operational_issue_orders' AND COLUMN_NAME IN ('status','cancelledById','cancelledAt','cancelReason'))
) ORDER BY TABLE_NAME,ORDINAL_POSITION;

-- 2. No backfill of holds on historical orders. Run during a quiet window.
ALTER TABLE `cmms`.`inventory_lot_balances`
  ADD COLUMN `operationalReserved` DECIMAL(12,3) NOT NULL DEFAULT 0.000,
  ADD CONSTRAINT `chk_operational_reserved_balance`
    CHECK (`operationalReserved` >= 0 AND (`operationalReserved` = 0 OR `operationalReserved` <= `quantity`));

-- 3. Append the new enum value without changing the existing ordinals.
ALTER TABLE `cmms`.`operational_issue_orders`
  MODIFY COLUMN `status` ENUM('pending','approved','completed','cancelled') NOT NULL DEFAULT 'pending',
  ADD COLUMN `cancelledById` INT NULL,
  ADD COLUMN `cancelledAt` TIMESTAMP NULL DEFAULT NULL,
  ADD COLUMN `cancelReason` VARCHAR(500) NULL;

-- 4. Read only. Expected before deployment: 1, 4, 1, 0.
SELECT
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='cmms'
   AND TABLE_NAME='inventory_lot_balances' AND COLUMN_NAME='operationalReserved'
   AND COLUMN_TYPE='decimal(12,3)' AND IS_NULLABLE='NO' AND COLUMN_DEFAULT=0) AS reservation_field,
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='cmms'
   AND TABLE_NAME='operational_issue_orders' AND (COLUMN_NAME IN ('cancelledById','cancelledAt','cancelReason')
   OR (COLUMN_NAME='status' AND COLUMN_TYPE LIKE '%cancelled%'))) AS order_fields,
  (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA='cmms'
   AND TABLE_NAME='inventory_lot_balances' AND CONSTRAINT_NAME='chk_operational_reserved_balance'
   AND CONSTRAINT_TYPE='CHECK' AND ENFORCED='YES') AS enforced_guard,
  (SELECT COUNT(*) FROM `cmms`.`inventory_lot_balances` WHERE operationalReserved<>0) AS existing_holds;

-- Keep lot tracking enabled. Deploy all application instances together after validation.
-- Do not roll back the app while there are active holds. Keep the columns and the guard.
