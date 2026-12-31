import type { ReactNode } from "react";
import { parseExternalTimestamp } from "@shared/externalMaintenanceReturnTime";
import type { AssignedTeamTicket } from "@shared/maintenance-team-tickets/assignment";
import type { OperationalOrder } from "@shared/operational-issues";
export type Source = "pmv2" | "tickets" | "operational" | "pscm";
export const buckets = ["action", "ready", "waiting", "returns"] as const;
export const bucketOf = {
  review: "action",
  transfer: "action",
  buy: "action",
  match: "action",
  pending: "action",
  approved: "action",
  ready: "ready",
  waiting: "waiting",
  returns: "returns",
  completed: "history",
  cancelled: "history",
} as const;
export type Status = keyof typeof bucketOf;
export type Line = {
  key: string;
  group: string;
  source: Source;
  ref: string;
  title?: string;
  name: string;
  status: Status;
  site?: string;
  department?: string;
  creator?: string | null;
  recipient?: string;
  date?: string | Date | null;
  qty?: number | null;
  issued?: number | null;
  left?: number | null;
  main?: number | null;
  team?: number | null;
  unit?: string;
  focus?: boolean;
  focusGroup?: boolean;
  panel: () => ReactNode;
};
export type Feed = {
  source: Source;
  lines: Line[];
  loading?: boolean;
  failed?: boolean;
  fetching?: boolean;
  refresh: () => unknown;
  operational?: {
    counts?: { pending: number; approved: number };
    total: number;
    filtered: boolean;
    clear: () => void;
  };
  extra?: ReactNode;
  limited?: boolean;
  notice?: string;
  controls?: ReactNode;
  pagination?: ReactNode;
};
export type Center = {
  all: boolean;
  opStatus?: OperationalOrder["status"];
  oldest?: boolean;
  present: (feed: Feed) => ReactNode;
  selected?: string;
};
export type TicketNeed = NonNullable<AssignedTeamTicket["materialNeeds"]>[number];
export function ticketStatus(need: TicketNeed): Status {
  if (need.section !== "waiting") return need.section;
  const o = need.overview;
  if (!o) return "review";
  if (o.unlisted) return "match";
  if (o.shortage > 0 && o.pending >= o.shortage) return "waiting";
  if (o.main == null || o.shortage <= 0) return "review";
  if (o.pending === 0 && o.main >= o.shortage) return "transfer";
  return o.shortage > o.main + o.pending ? "buy" : "review";
}
export function operationalLine(order: OperationalOrder, panel: Line["panel"], focus = false): Line {
  const key = "op-" + order.id;
  return {
    key,
    group: key,
    source: "operational",
    ref: order.orderNumber,
    site: order.siteName,
    department: order.sectionName,
    creator: order.creatorName,
    recipient: order.collectorName,
    date: order.createdAt,
    name: order.reason,
    status: order.status,
    panel,
    focus,
  };
}
export const toTime = (value: Line["date"]) => (value ? (parseExternalTimestamp(value)?.getTime() ?? 0) : 0);
export const dayOf = (value: Line["date"]) => {
  const ms = toTime(value);
  return ms ? new Date(ms + 10800000).toISOString().slice(0, 10) : "";
};
export type Filters = {
  site: string;
  department: string;
  creator: string;
  from: string;
  to: string;
  status: string;
  bucket: string;
};
export const emptyFilters: Filters = {
  site: "",
  department: "",
  creator: "",
  from: "",
  to: "",
  status: "",
  bucket: "",
};
export function groupLines(lines: Line[], filters: Filters, sort: string) {
  const all = new Map<string, Line[]>(),
    hits = new Map<string, Line[]>();
  const counts = { action: 0, ready: 0, waiting: 0, returns: 0, history: 0 };
  for (const line of lines) {
    if (!all.has(line.group)) all.set(line.group, []);
    all.get(line.group)!.push(line);
    const day = dayOf(line.date);
    if (
      (filters.site && line.site !== filters.site) ||
      (filters.department && line.department !== filters.department) ||
      (filters.creator && line.creator !== filters.creator) ||
      (filters.from && day < filters.from) ||
      (filters.to && (!day || day > filters.to))
    )
      continue;
    const bucket = bucketOf[line.status];
    counts[bucket]++;
    if ((filters.status && filters.status !== line.status) || (filters.bucket && filters.bucket !== bucket))
      continue;
    if (!hits.has(line.group)) hits.set(line.group, []);
    hits.get(line.group)!.push(line);
  }
  const rows = Array.from(hits, ([id, matched]) => ({
    id,
    matched,
    lines: all.get(id)!,
    time: matched.reduce((m, x) => Math.max(m, toTime(x.date)), 0),
    rank: matched.reduce(
      (m, x) => Math.min(m, { action: 0, ready: 0, returns: 0, waiting: 1, history: 2 }[bucketOf[x.status]]),
      2 as number
    ),
    target: matched.some(x => x.focus || x.focusGroup),
  }));
  rows.sort(
    (a, b) =>
      Number(b.target) - Number(a.target) ||
      (sort === "priority" ? a.rank - b.rank : 0) ||
      (!a.time || !b.time
        ? Number(!!b.time) - Number(!!a.time)
        : sort === "oldest"
          ? a.time - b.time
          : b.time - a.time)
  );
  return { rows, counts };
}
