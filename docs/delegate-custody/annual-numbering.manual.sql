-- Manual only. Already applied on cmms by the operator. Do not rerun there.
-- For another installation, inspect the existing columns and keys first.
-- Proceed only from the original (delegateId, statementNumber) unique key.
SHOW CREATE TABLE `cmms`.`custody_statements`;

-- Run one statement at a time. Stop on any error.
ALTER TABLE `cmms`.`custody_statements`
  ADD COLUMN `statementYear` SMALLINT UNSIGNED GENERATED ALWAYS AS (YEAR(`statementDate`)) VIRTUAL;

ALTER TABLE `cmms`.`custody_statements`
  ADD UNIQUE KEY `uq_custody_delegate_year_number` (`delegateId`, `statementYear`, `statementNumber`);

-- Verify the generated YEAR(statementDate), the annual key in the order above,
-- and unique statementCode and idempotencyKey before removing the old key.
SHOW CREATE TABLE `cmms`.`custody_statements`;

ALTER TABLE `cmms`.`custody_statements`
  DROP INDEX `uq_custody_delegate_statement`;

-- Run readiness.manual.sql before deploying the annual issuer.
