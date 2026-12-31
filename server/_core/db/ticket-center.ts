import { sql, type SQL } from "drizzle-orm";
import {
  centerBranches,
  centerGroups,
  type CenterFilter,
  type CenterRow,
  type CenterCounts,
} from "@shared/ticket-center";
import { canReadTicketTeamExecution } from "@shared/maintenance-team-tickets/execution-permissions";
import { ticketTeamQueueScope } from "../../routers/maintenance-teams/assignment-read-scope";
import { BYPASS_ALL_ROLES, VISIBILITY_POLICY } from "../authz/policy";

export type CenterRequest = {
  input: CenterFilter;
  actor: { id: number; role: string; active: boolean };
  search?: string;
  priority?: string;
};
const milliseconds = (value: unknown) => (value == null ? null : Number(value));
const branchKeys = [...centerBranches.purchases, ...centerBranches.follow];
const groupWhere = (c: CenterFilter) =>
  c.group === "all"
    ? sql`TRUE`
    : c.group === "open"
      ? sql`bucket<>'closed'`
      : sql`bucket=${c.group}`;

// One visible family = one row. Never infer the next actor from the last person to edit a ticket.
export function centerStatement(
  request: CenterRequest,
  roots: SQL,
  childScope: SQL,
  page: number,
  size: number
) {
  const { actor, input: c, search, priority } = request;
  const teamScope =
    actor.active && canReadTicketTeamExecution(actor.role)
      ? ticketTeamQueueScope(actor)
      : sql`FALSE`;
  // Only roles with blanket PO visibility receive purchase-line routing and names.
  // Other readers see the ticket's own workflow state, never a restricted order or delegate.
  const fullOrders =
    actor.active &&
    ((BYPASS_ALL_ROLES as readonly string[]).includes(actor.role) ||
      VISIBILITY_POLICY[actor.role]?.kind === "all");
  const filters: SQL[] = [sql`familyRank=1`];
  if (c.team) filters.push(sql`LOCATE(${c.team},teamName)>0`);
  if (c.owner) filters.push(sql`ownerKey=${c.owner}`);
  if (c.from)
    filters.push(sql`createdMs>=${Date.parse(c.from + "T00:00:00+03:00")}`);
  if (c.to)
    filters.push(
      sql`createdMs<${Date.parse(c.to + "T00:00:00+03:00") + 86400000}`
    );
  if (c.attention === "stale")
    filters.push(
      sql`bucket<>'closed' AND updatedMs<=UNIX_TIMESTAMP()*1000-172800000`
    );
  if (c.attention === "unassigned")
    filters.push(sql`bucket<>'closed' AND teamName IS NULL AND assignedToId IS NULL AND assignedTechnicianId IS NULL AND NOT EXISTS
 (SELECT 1 FROM ticket_tasks tt JOIN ticket_task_assignees ta ON ta.taskId=tt.id WHERE tt.ticketId=familyId AND tt.status<>'cancelled')`);
  if (c.wait) {
    const elapsed = sql`(UNIX_TIMESTAMP()*1000-enteredMs)`;
    filters.push(
      sql`bucket<>'closed'`,
      c.wait === "short"
        ? sql`${elapsed}<86400000`
        : c.wait === "day"
          ? sql`${elapsed}>=86400000 AND ${elapsed}<172800000`
          : sql`${elapsed}>=172800000`
    );
  }
  const selected = sql`(${groupWhere(c)} AND ${c.branch ? sql`reason=${c.branch}` : sql`TRUE`})`;
  const prio = priority
    ? sql`urgency=${priority} AND ${priority === "critical" ? sql`bucket<>'closed'` : sql`TRUE`}`
    : sql`TRUE`;
  const order = {
    important: sql`FIELD(urgency,'critical','high','medium','low'),createdMs DESC`,
    oldest: sql`createdMs`,
    newest: sql`createdMs DESC`,
    updated: sql`updatedMs DESC`,
    longest: sql`bucket='closed',enteredMs IS NULL,enteredMs`,
  }[c.order];
  const groupCounts = centerGroups.map(
    key =>
      sql`COUNT(CASE WHEN ${prio} AND ${key === "open" ? sql`bucket<>'closed'` : sql`bucket=${key}`} THEN 1 END) AS ${sql.identifier(key)}`
  );
  const branchCounts = branchKeys.map(
    key =>
      sql`COUNT(CASE WHEN ${prio} AND reason=${key} THEN 1 END) AS ${sql.identifier(key)}`
  );
  const term =
    "%" + (search || "").trim().replace(/[!%_]/g, ch => "!" + ch) + "%";
  const matches = search?.trim()
    ? sql`CONCAT_WS(' ',k.ticketNumber,k.title,k.title_ar,k.title_en,k.title_ur,k.description,
    sectionLabel.name,siteLabel.name,teamName,handler.name) LIKE ${term} ESCAPE '!'`
    : sql`TRUE`;
  return sql`WITH roots AS (
 SELECT id AS familyId,priority AS urgency,status AS rootStatus,
 UNIX_TIMESTAMP(createdAt)*1000 AS createdMs,UNIX_TIMESTAMP(closedAt)*1000 AS closedMs,
 UNIX_TIMESTAMP(updatedAt)*1000 AS updatedMs
 FROM tickets WHERE ${roots}
 ), visible AS (
 SELECT roots.*,familyId AS sourceId FROM roots
 UNION ALL
 SELECT roots.*,tickets.id AS sourceId FROM tickets JOIN roots ON tickets.parentTicketId=roots.familyId
 WHERE tickets.workflowModel='sub_ticket' AND (${childScope})
 ), assignments AS (
 SELECT a.id AS aid,a.ticketId,a.ticketItemId,a.stage,a.responsibleManagerId,a.materialRound,
 UNIX_TIMESTAMP(a.createdAt)*1000 AS assignedMs,t.name AS teamName
 FROM ticket_team_assignments a JOIN tickets k ON k.id=a.ticketId
 JOIN ticket_items i ON i.ticketId=k.id AND i.id=a.ticketItemId JOIN maintenance_teams t ON t.id=a.teamId
 WHERE (${teamScope})
 ), recentAction AS (
 SELECT x.assignmentId,x.kind,x.actorId,UNIX_TIMESTAMP(x.createdAt)*1000 AS actionMs,
 ROW_NUMBER() OVER (PARTITION BY x.assignmentId ORDER BY x.revision DESC,x.id DESC) AS latest
 FROM ticket_team_actions x JOIN assignments a ON a.aid=x.assignmentId
 JOIN visible v ON v.sourceId=a.ticketId
 WHERE x.kind IN ('execution_started','execution_resumed','visit_ended','ok','fixed','blocked','external',
 'materials_started','needs_material','return_to_team','external_handover','approve_result','material_resolved')
 ), pendingLines AS (
 SELECT po.ticketId,po.ticketItemId,po.status AS poState,pi.status AS lineState,pi.delegateId,pi.id AS lineId,
 pi.catalogItemId,pi.unit,pi.delegateAssignedAt,pi.purchasedAt,pi.receivedAt,po.submittedAt,po.accountingApprovedAt,po.managementApprovedAt
 FROM purchase_orders po JOIN purchase_order_items pi ON pi.purchaseOrderId=po.id
 WHERE ${fullOrders ? sql`TRUE` : sql`FALSE`} AND po.status NOT IN ('rejected','closed')
 AND pi.status NOT IN ('cancelled','purchase_cancelled','rejected','delivered_to_requester')
 ), materialRoutes AS (
 SELECT n.assignmentId,n.id AS needId,sl.sourceId AS linkedLine,n.catalogItemId,n.unitSnapshot,
 UNIX_TIMESTAMP(n.createdAt)*1000 AS requestedMs
 FROM ticket_team_material_needs n JOIN assignments a ON a.aid=n.assignmentId AND n.materialRound=a.materialRound
 LEFT JOIN ticket_team_supply_links sl ON sl.needId=n.id AND sl.sourceKind='purchase' AND sl.status='pending'
 LEFT JOIN (SELECT needId,SUM(issuedQuantity) AS issued FROM ticket_team_delivery_links GROUP BY needId) d ON d.needId=n.id
 WHERE a.stage='waiting_material' AND n.requestedQuantity>COALESCE(d.issued,0)
 ), facts AS (
 SELECT v.*,k.status AS sourceStatus,k.ticketNumber AS sourceNumber,k.assignedToId,k.assignedTechnicianId,
 a.aid,a.stage,a.teamName,a.assignedMs,a.responsibleManagerId,k.maintenanceResponsibleManagerId,
 UNIX_TIMESTAMP(k.createdAt)*1000 AS sourceCreated,
 UNIX_TIMESTAMP(k.assignedAt)*1000 AS namedAt,
 p.poState,p.delegateId,p.lineId,m.requestedMs,x.kind,x.actorId,x.actionMs,
 UNIX_TIMESTAMP(p.delegateAssignedAt)*1000 AS delegateAt,UNIX_TIMESTAMP(p.purchasedAt)*1000 AS boughtAt,
 UNIX_TIMESTAMP(p.receivedAt)*1000 AS receivedMs,
 UNIX_TIMESTAMP(p.submittedAt)*1000 AS submittedMs,UNIX_TIMESTAMP(p.accountingApprovedAt)*1000 AS accountingMs,
 UNIX_TIMESTAMP(p.managementApprovedAt)*1000 AS approvedMs,
 CASE
 WHEN v.rootStatus IN ('closed','requester_confirmed','cancelled','rejected') THEN 'closed'
 WHEN v.rootStatus='ready_for_closure' THEN 'closure'
 WHEN k.status='out_for_repair' OR a.stage IN ('external_requested','external_in_progress') THEN 'external'
 WHEN a.stage='blocked' THEN 'supervisor'
 WHEN a.stage IN ('awaiting_review','reinstall_required','ready_to_repair','closed') THEN 'teams'
 WHEN p.lineState='delivered_to_warehouse' OR p.receivedAt IS NOT NULL THEN 'warehouse'
 WHEN p.lineState='purchased' THEN 'delivery'
 WHEN p.lineState IN ('approved','funded') OR p.poState IN ('approved','partial_purchase') THEN 'buying'
 WHEN p.poState IN ('pending_accounting','pending_management','pending_review') OR p.lineState IN ('estimated','pending_review') THEN 'approval'
 WHEN p.lineId IS NOT NULL THEN 'pricing'
 WHEN ${!fullOrders} AND m.linkedLine IS NOT NULL THEN 'purchases'
 WHEN a.stage='waiting_material' THEN 'warehouse'
 WHEN k.status='received_warehouse' THEN 'teams'
 WHEN k.status IN ('needs_purchase','purchase_pending_estimate') THEN 'pricing'
 WHEN k.status IN ('purchase_pending_accounting','purchase_pending_management') THEN 'approval'
 WHEN k.status IN ('purchase_approved','partial_purchase') THEN 'buying'
 WHEN k.status='purchased' THEN 'delivery'
 WHEN k.status IN ('new','pending_triage','department_planning') AND a.aid IS NULL AND k.assignedToId IS NULL THEN 'triage'
 ELSE 'teams' END AS reason
 FROM visible v JOIN tickets k ON k.id=v.sourceId
 LEFT JOIN assignments a ON a.ticketId=k.id
 LEFT JOIN recentAction x ON x.assignmentId=a.aid AND x.latest=1
 LEFT JOIN materialRoutes m ON m.assignmentId=a.aid
 LEFT JOIN pendingLines p ON p.ticketId=k.id AND k.status NOT IN ('closed','requester_confirmed','verified','repaired')
  AND (a.aid IS NULL OR (p.ticketItemId=a.ticketItemId AND p.lineId=m.linkedLine
     AND p.catalogItemId=m.catalogItemId AND p.unit=m.unitSnapshot))
 WHERE v.sourceId=v.familyId OR (v.rootStatus NOT IN ('closed','requester_confirmed','ready_for_closure')
 AND k.status NOT IN ('closed','requester_confirmed'))
 ), classified AS (
 SELECT f.*,
 CASE WHEN reason IN ('pricing','approval','buying','delivery') THEN 'purchases'
 WHEN reason IN ('warehouse','external','supervisor') THEN 'follow' ELSE reason END AS bucket,
 CASE WHEN reason='closed' THEN NULL
 WHEN reason IN ('closure','supervisor') OR (reason='teams' AND stage='awaiting_review') THEN 'supervisor'
 WHEN reason IN ('pricing','buying','delivery') THEN 'delegate'
 WHEN reason='approval' THEN IF(poState='pending_accounting' OR sourceStatus='purchase_pending_accounting','accounting','management')
 WHEN reason='teams' THEN 'team' ELSE reason END AS ownerKey,
 CASE WHEN reason='closed' THEN NULL
 WHEN reason IN ('supervisor','closure') OR (reason='teams' AND stage='awaiting_review') THEN COALESCE(responsibleManagerId,maintenanceResponsibleManagerId)
 WHEN reason IN ('pricing','buying','delivery') THEN delegateId
 WHEN reason='teams' AND stage IN ('action_required','ready_to_repair','reinstall_required')
  AND kind IN ('execution_started','execution_resumed') THEN actorId
 WHEN reason='teams' AND aid IS NULL THEN assignedToId END AS personId,
 ROW_NUMBER() OVER (PARTITION BY familyId ORDER BY
   FIELD(reason,'warehouse','external','supervisor','approval','pricing','buying','delivery','purchases','teams','triage','closure','closed'),
   sourceId=familyId,
   sourceId,aid,lineId IS NULL,lineId) AS familyRank
 FROM facts f
 ), tracked AS (
 SELECT c.*,handler.name AS personName,
 MAX(IF(${matches},1,0)) OVER (PARTITION BY familyId) AS searchMatch,
 CASE WHEN bucket='closed' THEN NULL ELSE COALESCE(
 CASE WHEN reason='delivery' THEN boughtAt WHEN reason='warehouse' THEN COALESCE(receivedMs,requestedMs)
 WHEN reason IN ('teams','supervisor','external') AND aid IS NOT NULL THEN COALESCE(actionMs,assignedMs)
 WHEN reason='pricing' THEN COALESCE(delegateAt,submittedMs)
 WHEN reason='approval' THEN IF(poState='pending_management',accountingMs,submittedMs)
 WHEN reason='buying' THEN approvedMs END,
 CASE WHEN lineId IS NULL AND reason<>'purchases' THEN
 (SELECT MAX(UNIX_TIMESTAMP(h.createdAt))*1000 FROM ticket_status_history h WHERE h.ticketId=c.sourceId
 AND h.toStatus=c.sourceStatus AND (h.fromStatus IS NULL OR h.fromStatus<>h.toStatus)) END,
 CASE WHEN sourceStatus IN ('new','pending_triage') THEN sourceCreated
 WHEN stage='action_required' THEN assignedMs WHEN sourceStatus='assigned' THEN namedAt END) END AS enteredMs
 FROM classified c JOIN tickets k ON k.id=c.sourceId
 LEFT JOIN sections sectionLabel ON sectionLabel.id=k.sectionId
 LEFT JOIN sites siteLabel ON siteLabel.id=k.siteId
 LEFT JOIN users handler ON handler.id=c.personId
 ), filtered AS (
 SELECT * FROM tracked WHERE searchMatch=1 AND ${sql.join(filters, sql` AND `)}
 ), totals AS (
 SELECT COUNT(CASE WHEN ${selected} AND ${prio} THEN 1 END) AS total,
 COUNT(CASE WHEN ${selected} AND urgency='critical' AND bucket<>'closed' THEN 1 END) AS critical,
 ${sql.join([...groupCounts, ...branchCounts], sql`, `)}
 FROM filtered
 ), pageRows AS (
 SELECT familyId,sourceId,sourceNumber,sourceStatus,aid,teamName,stage,reason,ownerKey,personName,
 createdMs,enteredMs,closedMs,bucket,ROW_NUMBER() OVER (ORDER BY ${order},familyId) AS pos
 FROM filtered WHERE ${selected} AND ${prio}
 )
 SELECT totals.*,pageRows.*,
 CASE WHEN bucket='closed' AND closedMs IS NULL THEN
 (SELECT MAX(UNIX_TIMESTAMP(h.createdAt))*1000 FROM ticket_status_history h WHERE h.ticketId=pageRows.familyId
 AND h.toStatus IN ('closed','requester_confirmed') AND (h.fromStatus IS NULL OR h.fromStatus<>h.toStatus)) END AS endFromHistory
 FROM totals LEFT JOIN pageRows ON pageRows.pos BETWEEN
 ${(page - 1) * size + 1} AND ${page * size} ORDER BY pageRows.pos`;
}

export async function loadCenterPage(
  db: { execute(statement: SQL): Promise<unknown> },
  request: CenterRequest,
  roots: SQL,
  childScope: SQL,
  page: number,
  size: number
) {
  const result = await db.execute(
    centerStatement(request, roots, childScope, page, size)
  );
  if (!Array.isArray(result) || !Array.isArray(result[0]) || !result[0][0])
    throw new Error("Missing ticket center result");
  const rows = result[0],
    first = rows[0];
  const counts = Object.fromEntries(
    [...centerGroups, ...branchKeys, "critical"].map(key => [
      key,
      Number(first[key]),
    ])
  ) as CenterCounts;
  const summaries = new Map<number, CenterRow>();
  for (const r of rows) {
    if (r.familyId == null) continue;
    summaries.set(Number(r.familyId), {
      sourceId: Number(r.sourceId),
      sourceNumber: r.sourceNumber,
      sourceStatus: r.sourceStatus,
      assignmentId: milliseconds(r.aid),
      teamName: r.teamName,
      stage: r.stage,
      owner: r.ownerKey,
      person: r.personName,
      branch: branchKeys.includes(r.reason) ? r.reason : null,
      created: Number(r.createdMs),
      started: milliseconds(r.enteredMs),
      closed: r.bucket === "closed",
      ended: milliseconds(r.closedMs ?? r.endFromHistory),
    });
  }
  return { counts, total: Number(first.total), summaries };
}
