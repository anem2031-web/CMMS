-- Optional, manual only. Apply once to the target CMMS database before enabling the flag.
ALTER TABLE `cmms`.`timestamp_audit_events`
    ADD COLUMN `searchText` VARCHAR(120) NULL DEFAULT NULL;
