-- Read only. Requires the optional searchText column.
-- Event times are UTC. Restrict this example to the chosen person's action window.
WITH recent_stamps AS (
    SELECT eventId, userId, roleSnapshot, sessionTraceId, category, actionCode, entityType,
           entityId, referenceNumber, outcome, receivedAt, completedAt, eventAt, durationMs,
           CASE WHEN category = 'activity' AND actionCode LIKE 'ui.%.search'
                     AND receivedAt >= UTC_TIMESTAMP(3) - INTERVAL 30 DAY
                THEN searchText END AS term
    FROM cmms.timestamp_audit_events
    WHERE userId = 0  -- replace 0 with the authorized user ID
      AND receivedAt >= '2026-12-18 18:50:00'
      AND receivedAt <  '2026-12-18 18:52:00'
), prior_deletions AS (
    SELECT t.eventId,
           CASE WHEN COUNT(*) = 1
                THEN MAX(JSON_UNQUOTE(JSON_EXTRACT(a.oldValues, '$.poNumber')))
           END AS poNumber
    FROM recent_stamps t
    INNER JOIN cmms.audit_logs a
        ON a.userId = t.userId AND a.entityType = t.entityType
       AND a.entityId = t.entityId AND a.action = 'delete_po'
       AND UNIX_TIMESTAMP(a.createdAt) BETWEEN
           TIMESTAMPDIFF(SECOND, '1970-01-01 00:00:00', t.receivedAt)
           AND TIMESTAMPDIFF(SECOND, '1970-01-01 00:00:00', t.completedAt)
    WHERE t.actionCode = 'purchaseOrders.delete' AND t.outcome = 'success'
      AND t.entityType = 'purchase_order' AND t.referenceNumber IS NULL
    GROUP BY t.eventId
)
SELECT t.userId, t.roleSnapshot,
       DATE_ADD(t.receivedAt, INTERVAL 3 HOUR) AS received_riyadh,
       DATE_ADD(t.eventAt, INTERVAL 3 HOUR) AS client_riyadh,
       t.actionCode, u.title AS interaction_title, t.term AS search_text,
       t.entityId,
       COALESCE(t.referenceNumber, CASE WHEN d.poNumber LIKE 'PR-%' THEN d.poNumber END) AS reference_number,
       t.outcome, t.durationMs
FROM recent_stamps t
LEFT JOIN cmms.system_usage_events u
       ON t.category = 'activity' AND u.userId = t.userId
      AND u.eventId = t.sessionTraceId AND u.source = 'client'
LEFT JOIN prior_deletions d ON d.eventId = t.eventId
ORDER BY t.receivedAt, t.eventAt, t.eventId;
