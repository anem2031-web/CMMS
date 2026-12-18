-- Phase 2 design only. Manual execution after separate approval and verification of the target.
-- No application migration, backfill, foreign keys to legacy data or changes to existing tables.
-- This intentionally fails if the table already exists. Inspect it before considering a retry.
CREATE TABLE `cmms`.`timestamp_audit_events` (
  `eventId` CHAR(36) NOT NULL,
  `correlationId` CHAR(36) NOT NULL,
  `sessionTraceId` CHAR(36) NULL,
  `actorKind` VARCHAR(16) NOT NULL,
  `userId` INT NULL,
  `roleSnapshot` VARCHAR(64) NULL,
  `category` VARCHAR(16) NOT NULL,
  `moduleCode` VARCHAR(64) NOT NULL,
  `actionCode` VARCHAR(140) NOT NULL,
  `tabCode` VARCHAR(64) NULL,
  `entityType` VARCHAR(64) NOT NULL,
  `entityId` BIGINT UNSIGNED NULL,
  `referenceNumber` VARCHAR(120) NULL,
  `outcome` VARCHAR(16) NOT NULL,
  `reasonCode` VARCHAR(64) NULL,
  `beforeJson` JSON NULL,
  `afterJson` JSON NULL,
  `eventAt` DATETIME(3) NULL,
  `receivedAt` DATETIME(3) NOT NULL,
  `completedAt` DATETIME(3) NOT NULL,
  `durationMs` BIGINT UNSIGNED NOT NULL,
  `clockReversed` TINYINT NOT NULL,
  PRIMARY KEY (`eventId`),
  KEY `ta_actor_time` (`userId`, `receivedAt`, `eventId`),
  KEY `ta_entity_time` (`entityType`, `entityId`, `receivedAt`, `eventId`),
  KEY `ta_correlation` (`correlationId`, `receivedAt`, `eventId`)
);
