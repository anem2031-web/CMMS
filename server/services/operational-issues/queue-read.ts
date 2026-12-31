import { sql } from "drizzle-orm";
import { executionRows as rows } from "./issue-reference";
import type { OperationalActor, OperationalOrder } from "../../../shared/operational-issues";
import {
  OPERATIONAL_QUEUE_PAGE_SIZE, operationalDateBound,
  type OperationalQueueInput, type OperationalQueuePage, type OperationalRecipient,
} from "../../../shared/operational-queue";

/** Called only after the existing service read guard. No stock or workflow writes. */
export async function readOperationalQueue(db: any, actor: OperationalActor, input: OperationalQueueInput): Promise<OperationalQueuePage> {
  const columns = await rows(db, sql`SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='operational_issue_items' AND COLUMN_NAME='dispatchContext'`);
  const contextId = columns.length ? sql`NULLIF(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(item.dispatchContext,'$.collectorId')),'null'),'')` : sql`NULL`;
  const contextName = columns.length ? sql`NULLIF(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(item.dispatchContext,'$.collectorName')),'null'),'')` : sql`NULL`;
  // Each line may have its own recipient. A recorded delivery supersedes its planned recipient.
  const recipientId = sql`COALESCE(NULLIF(delivery.deliveredToId,0),${contextId},o.collectorId)`;
  const recipientName = sql`COALESCE(NULLIF(delivery.deliveredToName,''),${contextName},c.name)`;
  const recipientsJoin = sql`LEFT JOIN operational_issue_items item ON item.orderId=o.id
    LEFT JOIN operational_issue_deliveries issued ON issued.orderItemId=item.id
    LEFT JOIN delivery_documents delivery ON delivery.id=issued.deliveryDocumentId`;
  const scope = ["warehouse", "owner", "admin", "observer", "senior_management"].includes(actor.role)
    ? sql`1=1` : sql`o.createdById=${actor.id}`;
  const joins = sql`FROM operational_issue_orders o LEFT JOIN users u ON u.id=o.createdById
    LEFT JOIN users c ON c.id=o.collectorId LEFT JOIN sites s ON s.id=o.siteId LEFT JOIN sections x ON x.id=o.sectionId`;
  const conditions = [scope];
  if (input.search?.trim()) {
    const term = `%${input.search.trim().replace(/[!%_]/g, value => "!" + value)}%`;
    conditions.push(sql`(o.orderNumber LIKE ${term} ESCAPE '!' OR o.reason LIKE ${term} ESCAPE '!'
      OR u.name LIKE ${term} ESCAPE '!' OR c.name LIKE ${term} ESCAPE '!'
      OR s.name LIKE ${term} ESCAPE '!' OR x.name LIKE ${term} ESCAPE '!'
      OR EXISTS (SELECT 1 FROM operational_issue_items item WHERE item.orderId=o.id AND item.itemName LIKE ${term} ESCAPE '!'))`);
  }
  if (input.recipientId) conditions.push(sql`EXISTS (SELECT 1 FROM operational_issue_items item
    LEFT JOIN operational_issue_deliveries issued ON issued.orderItemId=item.id
    LEFT JOIN delivery_documents delivery ON delivery.id=issued.deliveryDocumentId
    WHERE item.orderId=o.id AND ${recipientId}=${input.recipientId})`);
  if (input.dateFrom) conditions.push(sql`o.createdAt>=${operationalDateBound(input.dateFrom)}`);
  if (input.dateTo) conditions.push(sql`o.createdAt<${operationalDateBound(input.dateTo, true)}`);
  const [totals] = input.overview ? await rows(db, sql`SELECT SUM(o.status='pending') AS pending, SUM(o.status='approved') AS approved
    ${joins} WHERE ${sql.join(conditions, sql` AND `)}`) : [];
  if (input.status) conditions.push(sql`o.status=${input.status}`);
  const where = sql.join(conditions, sql` AND `);
  const [count] = await rows(db, sql`SELECT COUNT(*) AS total ${joins} WHERE ${where}`);
  const total = Number(count?.total || 0);
  let page = Math.min(input.page || 1, Math.max(1, Math.ceil(total / OPERATIONAL_QUEUE_PAGE_SIZE)));
  // Preserve existing links from Your Work even when the target is beyond the first page.
  if (input.focusOrderId) {
    const [target] = await rows(db, sql`SELECT o.id ${joins} WHERE ${where} AND o.id=${input.focusOrderId}`);
    if (target) {
      const [ahead] = await rows(db, sql`SELECT COUNT(*) AS total ${joins} WHERE ${where} AND o.id${input.oldest ? sql`<` : sql`>`}${input.focusOrderId}`);
      page = Math.floor(Number(ahead?.total || 0) / OPERATIONAL_QUEUE_PAGE_SIZE) + 1;
    }
  }
  const orders = await rows(db, sql`SELECT o.*,u.name AS creatorName,c.name AS collectorName,s.name AS siteName,x.name AS sectionName
    ${joins} WHERE ${where} ORDER BY o.id ${input.oldest ? sql`ASC` : sql`DESC`} LIMIT ${OPERATIONAL_QUEUE_PAGE_SIZE} OFFSET ${(page - 1) * OPERATIONAL_QUEUE_PAGE_SIZE}`) as OperationalOrder[];
  // Options come from the actor's entire readable queue, not just these twenty rows.
  const recipients = await rows(db, sql`SELECT DISTINCT ${recipientId} AS id,${recipientName} AS name
    FROM operational_issue_orders o LEFT JOIN users c ON c.id=o.collectorId ${recipientsJoin}
    WHERE ${scope} AND ${recipientId}>0 AND ${recipientName} IS NOT NULL ORDER BY name,id`) as OperationalRecipient[];
  const unique = new Map<number, OperationalRecipient>();
  for (const recipient of recipients) if (!unique.has(Number(recipient.id)))
    unique.set(Number(recipient.id), { id: Number(recipient.id), name: recipient.name });
  return { orders, total, page, ...(totals ? {overviewCounts:{pending:Number(totals.pending||0),approved:Number(totals.approved||0)}} : {}), recipients: Array.from(unique.values()) };
}
