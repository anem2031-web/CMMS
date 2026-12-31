import { type ReactNode } from "react";
import { Link } from "wouter";
import {
  ArrowUpLeft,
  Check,
  ChevronDown,
  CircleCheckBig,
  CirclePause,
  HardHat,
  Inbox,
  ListFilter,
  Package,
  TriangleAlert,
} from "lucide-react";
import {
  centerBranches,
  centerGroups,
  type CenterCounts,
  type CenterFilter,
  type CenterRow,
} from "@shared/ticket-center";
import { canRoleAccessPath } from "@shared/roles";
import { useTranslation } from "@/contexts/LanguageContext";
import { useStaticLabels } from "@/hooks/useContentTranslation";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { formatTicketMaterialsUsed } from "@/lib/ticketMaterialsUsed";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import "./ticket-center.css";

type Label = [string, string, string];
function useLabel() {
  const { language } = useTranslation();
  return (...v: Label) => v[language === "ar" ? 0 : language === "ur" ? 2 : 1];
}
const cards: Record<
  (typeof centerGroups)[number],
  [typeof Inbox, string, Label, Label]
> = {
  open: [
    Inbox,
    "#0b8379",
    ["جميع المفتوحة", "All open", "تمام کھلی"],
    [
      "كل البلاغات التي لم تُغلق بعد، مهما كانت مرحلتها أو الجهة المسؤولة عنها.",
      "Open tickets at every stage.",
      "تمام مراحل کی کھلی شکایات۔",
    ],
  ],
  triage: [
    ListFilter,
    "#b86509",
    ["بانتظار الفرز", "Awaiting triage", "درجہ بندی"],
    [
      "بلاغات تنتظر تحديد الأولوية والفريق المختص قبل إسنادها.",
      "Waiting for priority and team selection.",
      "ترجیح اور ٹیم کے تعین کی منتظر۔",
    ],
  ],
  teams: [
    HardHat,
    "#087aa3",
    ["لدى فرق الصيانة", "With maintenance", "مرمت کی ٹیمیں"],
    [
      "بلاغات لدى فرق الصيانة بانتظار بدء العمل أو قيد الفحص أو التنفيذ أو المراجعة الفنية.",
      "Awaiting work, inspection, execution or technical review.",
      "کام، معائنے یا فنی جائزے کے لیے ٹیم کے پاس۔",
    ],
  ],
  follow: [
    CirclePause,
    "#8152c5",
    ["تتطلب متابعة", "Follow-up", "پیروی درکار"],
    [
      "بلاغات تنتظر إجراءً من المستودع أو مشرف الصيانة، أو عودة المعدات من الصيانة الخارجية.",
      "Waiting for the warehouse, supervisor or external repair.",
      "گودام، نگران یا بیرونی مرمت کا انتظار۔",
    ],
  ],
  purchases: [
    Package,
    "#3066ce",
    ["بانتظار المشتريات", "With purchasing", "خریداری کے منتظر"],
    [
      "بلاغات تنتظر التسعير أو الاعتماد أو الشراء أو التوريد. عندما ينتقل الإجراء إلى المستودع تظهر في «تتطلب متابعة».",
      "Pricing, approval, purchase or delivery. Warehouse actions appear in Follow-up.",
      "قیمت، منظوری، خریداری یا ترسیل کا انتظار۔ گودام کے لیے پیروی دیکھیں۔",
    ],
  ],
  closure: [
    CircleCheckBig,
    "#18824d",
    ["جاهزة للإغلاق", "Ready to close", "بند کرنے کے لیے تیار"],
    [
      "بلاغات اكتملت أعمال الصيانة فيها وتنتظر اعتماد الإغلاق.",
      "Work complete, awaiting closure approval.",
      "کام مکمل، بندش کی منظوری کا انتظار۔",
    ],
  ],
};
const labels = {
  purchases: ["المشتريات", "Purchasing", "خریداری"],
  warehouse: ["المستودع", "Warehouse", "گودام"],
  external: ["الصيانة الخارجية", "External repair", "بیرونی مرمت"],
  supervisor: ["مشرف الصيانة", "Supervisor", "نگران"],
  pricing: ["التسعير", "Pricing", "قیمت"],
  approval: ["الاعتمادات", "Approvals", "منظوری"],
  buying: ["الشراء", "Purchase", "خریداری"],
  delivery: ["التوريد", "Delivery", "ترسیل"],
  accounting: ["الحسابات", "Accounting", "اکاؤنٹس"],
  management: ["الإدارة", "Management", "انتظامیہ"],
  delegate: ["المندوب", "Delegate", "نمائندہ"],
  team: ["فريق الصيانة", "Maintenance team", "مرمت کی ٹیم"],
  triage: ["الفرز", "Triage", "درجہ بندی"],
} satisfies Record<string, Label>;
type FilterProps = {
  filter: CenterFilter;
  change: (value: CenterFilter) => void;
};
export function QuickCards({
  filter,
  change,
  counts,
}: FilterProps & { counts?: CenterCounts }) {
  const l = useLabel();
  const { group, branch } = filter;
  return (
    <>
      <div className="grid grid-cols-2 min-[480px]:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {centerGroups.map(key => {
          const [Icon, color, title, tip] = cards[key],
            active = group === key;
          return (
            <Tooltip key={key}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  style={{ "--tone": color } as React.CSSProperties}
                  className="tc-stat"
                  aria-pressed={active}
                  onClick={() =>
                    change({ ...filter, group: key, branch: undefined })
                  }
                >
                  <span>
                    <i>
                      <Icon size={17} />
                    </i>
                    {active ? (
                      <Check size={15} />
                    ) : (
                      <ArrowUpLeft
                        size={14}
                        className="text-muted-foreground"
                      />
                    )}
                  </span>
                  <span>
                    {l(...title)}
                    <strong>{counts?.[key] ?? "–"}</strong>
                  </span>
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-64 leading-5">
                {l(...tip)}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
      {(group === "follow" || group === "purchases") && (
        <div className="flex flex-wrap gap-2">
          {[undefined, ...centerBranches[group]].map(k => (
            <button
              key={k ?? "all"}
              type="button"
              aria-pressed={k === branch}
              className="border bg-card px-3 py-1.5 rounded-full text-xs aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              onClick={() => change({ ...filter, branch: k })}
            >
              {k ? l(...labels[k]) : l("الكل", "All", "سب")} ·{" "}
              {counts?.[k ?? group] ?? "–"}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
export function CenterControls({
  filter,
  change,
  critical,
  count,
  toggle,
  expanded,
  show,
  reset,
}: FilterProps & {
  critical: boolean;
  count?: number;
  toggle: () => void;
  expanded: boolean;
  show: () => void;
  reset: () => void;
}) {
  const l = useLabel();
  return (
    <div className="tc-controls">
      <button
        type="button"
        className="text-red-600 aria-pressed:bg-red-600 aria-pressed:text-white"
        aria-pressed={critical}
        onClick={toggle}
      >
        <TriangleAlert size={15} />
        {l("الحرجة", "Critical", "اہم")} {count ?? "–"}
      </button>
      <select
        aria-label={l("الترتيب", "Sort", "ترتیب")}
        value={filter.order}
        onChange={e =>
          change({ ...filter, order: e.target.value as CenterFilter["order"] })
        }
      >
        <option value="important">
          {l("الأهم أولًا", "Priority", "اہم پہلے")}
        </option>
        <option value="longest">
          {l("الأطول انتظارًا", "Longest wait", "طویل انتظار")}
        </option>
        <option value="oldest">{l("الأقدم", "Oldest", "پرانے")}</option>
        <option value="newest">{l("الأحدث", "Newest", "نئے")}</option>
        <option value="updated">
          {l("آخر تحديث", "Last update", "آخری تبدیلی")}
        </option>
      </select>
      <button type="button" aria-expanded={expanded} onClick={show}>
        <ListFilter size={16} />
        {l("الفلاتر", "Filters", "فلٹر")}
      </button>
      <button type="button" onClick={reset}>
        {l("إعادة ضبط", "Reset", "دوبارہ ترتیب")}
      </button>
    </div>
  );
}
export function CenterFilters({ filter, change }: FilterProps) {
  const l = useLabel();
  const { t } = useTranslation();
  const options = (
    label: string,
    key: "owner" | "attention" | "wait",
    values: Record<string, string>
  ) => (
    <label>
      {label}
      <select
        value={filter[key] ?? ""}
        onChange={e =>
          change({ ...filter, [key]: e.target.value || undefined })
        }
      >
        <option value="">{t.common.all}</option>
        {Object.entries(values).map(([v, title]) => (
          <option key={v} value={v}>
            {title}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="tc-controls w-full">
      <label>
        {l("النطاق", "Scope", "دائرہ")}
        <select
          value={filter.group}
          onChange={e =>
            change({
              ...filter,
              group: e.target.value as CenterFilter["group"],
              branch: undefined,
            })
          }
        >
          <option value="all">{t.common.all}</option>
          {centerGroups.map(k => (
            <option key={k} value={k}>
              {l(...cards[k][2])}
            </option>
          ))}
          <option value="closed">{l("المغلقة", "Closed", "بند")}</option>
        </select>
      </label>
      {options(
        l("عند من الآن", "With", "ذمہ دار"),
        "owner",
        Object.fromEntries(
          (
            [
              "team",
              "triage",
              "warehouse",
              "external",
              "supervisor",
              "delegate",
              "purchases",
              "accounting",
              "management",
            ] as const
          ).map(k => [k, l(...labels[k])])
        )
      )}
      {options(l("مدة الانتظار", "Wait time", "انتظار"), "wait", {
        short: l("أقل من يوم", "Under 1 day", "ایک دن سے کم"),
        day: l("يوم إلى أقل من يومين", "1–2 days", "ایک سے دو دن"),
        long: l("يومان فأكثر", "2+ days", "دو دن یا زیادہ"),
      })}
      {options(l("المتابعة", "Attention", "پیروی"), "attention", {
        stale: l(
          "بلا تحديث منذ يومين",
          "No update for 48 h",
          "دو دن سے کوئی تبدیلی نہیں"
        ),
        unassigned: l("غير مسندة", "Unassigned", "غیر تفویض شدہ"),
      })}
      <label>
        {l("الفريق", "Team", "ٹیم")}
        <input
          maxLength={200}
          value={filter.team ?? ""}
          onChange={e =>
            change({ ...filter, team: e.target.value.trimStart() || undefined })
          }
        />
      </label>
      <label>
        {l("من", "From", "سے")}
        <input
          type="date"
          max={filter.to}
          value={filter.from ?? ""}
          onChange={e =>
            change({ ...filter, from: e.target.value || undefined })
          }
        />
      </label>
      <label>
        {l("إلى", "To", "تک")}
        <input
          type="date"
          min={filter.from}
          value={filter.to ?? ""}
          onChange={e => change({ ...filter, to: e.target.value || undefined })}
        />
      </label>
    </div>
  );
}
function useHeadings() {
  const l = useLabel();
  return [
    l("رقم البلاغ", "Ticket", "شکایت نمبر"),
    l("عمر البلاغ", "Age", "عمر"),
    l("القسم", "Section", "شعبہ"),
    l("وصف المشكلة", "Problem", "مسئلہ"),
    l("الفريق", "Team", "ٹیم"),
    l("الحالة", "Status", "حالت"),
    l("عند من الآن", "With", "ذمہ دار"),
    l("مدة الانتظار", "Wait time", "انتظار"),
  ];
}
export function CenterHead() {
  return (
    <div className="tc-grid tc-head">
      {useHeadings().map(title => (
        <span key={title}>{title}</span>
      ))}
    </div>
  );
}

export function elapsedLabel(
  start: number | null,
  end: number | null,
  language: string
) {
  if (
    start == null ||
    end == null ||
    !Number.isFinite(end - start) ||
    end < start
  )
    return "—";
  const minutes = Math.floor((end - start) / 60000);
  const unit = minutes >= 1440 ? 0 : minutes >= 60 ? 1 : 2;
  const n = Math.floor(minutes / [1440, 60, 1][unit]);
  if (!n)
    return language === "ar"
      ? "أقل من دقيقة"
      : language === "ur"
        ? "ایک منٹ سے کم"
        : "<1 min";
  if (language === "en") return n + ["d", "h", "m"][unit];
  if (language === "ur") return n + [" دن", " گھنٹے", " منٹ"][unit];
  if (n === 1) return ["يوم", "ساعة", "دقيقة"][unit];
  if (n === 2) return ["يومان", "ساعتان", "دقيقتان"][unit];
  return (
    n +
    " " +
    (n <= 10 ? ["أيام", "ساعات", "دقائق"] : ["يومًا", "ساعة", "دقيقة"])[unit]
  );
}
function Movements({ id }: { id: number }) {
  const { t } = useTranslation();
  const { getStatusLabel } = useStaticLabels();
  const { data, isLoading, error } = trpc.tickets.history.useQuery({
    ticketId: id,
  });
  if (error || isLoading || !data?.length)
    return <p>{error ? "—" : isLoading ? "…" : t.common.noData}</p>;
  return (
    <ol className="divide-y">
      {data.map((h: any) => (
        <li key={h.id} className="py-2">
          <time dir="ltr" className="me-3 text-muted-foreground">
            {new Date(h.createdAt).toLocaleString("en-GB", {
              timeZone: "Asia/Riyadh",
            })}
          </time>
          {getStatusLabel(h.toStatus)} {h.notes && <span> · {h.notes}</span>}
        </li>
      ))}
    </ol>
  );
}
function Materials({ source }: { source: any }) {
  const { language, t } = useTranslation();
  const { data, isLoading, error } = trpc.attachments.list.useQuery({
    entityType: "ticket",
    entityId: source.id,
  });
  const used = formatTicketMaterialsUsed(
    source.materialsUsed,
    undefined,
    "—",
    language
  );
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <div>
        <b>{t.tickets.materialsUsed}</b>
        <p className="whitespace-pre-line">{used || "—"}</p>
      </div>
      <div>
        <b>{t.workflow.ticket.attachments}</b>
        {error ? (
          " —"
        ) : isLoading ? (
          " …"
        ) : data?.length ? (
          data.map((file: any) => (
            <p key={file.id} dir="auto">
              {file.fileName}
            </p>
          ))
        ) : (
          <p>{t.common.noData}</p>
        )}
      </div>
    </div>
  );
}
export function CenterTicket({
  ticket,
  section,
  description,
  expanded,
  toggle,
  children,
  now,
}: {
  ticket: any;
  section?: string;
  description: string;
  expanded: boolean;
  toggle: () => void;
  children: ReactNode;
  now: number;
}) {
  const { language } = useTranslation();
  const { user } = useAuth();
  const { getStatusLabel, getPriorityLabel } = useStaticLabels();
  const l = useLabel(),
    headings = useHeadings();
  const row: CenterRow | undefined = ticket.center;
  const source =
    ticket.subTickets?.find((s: any) => s.id === row?.sourceId) ?? ticket;
  const owner = row?.owner ? l(...labels[row.owner]) : "—";
  const stages: Record<NonNullable<CenterRow["branch"]>, Label> = {
    warehouse: [
      "بانتظار إجراء من المستودع",
      "Awaiting warehouse action",
      "گودام کی کارروائی کا انتظار",
    ],
    supervisor: [
      "بانتظار إجراء من المشرف",
      "Awaiting supervisor",
      "نگران کا انتظار",
    ],
    external: ["في الصيانة الخارجية", "Out for repair", "بیرونی مرمت"],
    pricing: ["بانتظار التسعير", "Awaiting pricing", "قیمت کا انتظار"],
    approval: ["بانتظار الاعتماد", "Awaiting approval", "منظوری کا انتظار"],
    buying: ["بانتظار الشراء", "Awaiting purchase", "خریداری کا انتظار"],
    delivery: ["بانتظار التوريد", "Awaiting delivery", "ترسیل کا انتظار"],
  };
  const state = row?.branch
    ? l(...stages[row.branch])
    : row?.owner === "purchases"
      ? l(...cards.purchases[2])
      : row?.stage === "awaiting_review" && !row.closed
        ? l("بانتظار المراجعة", "Awaiting review", "جائزے کا انتظار")
        : getStatusLabel(row?.sourceStatus ?? ticket.status);
  const team = row?.teamName || "—";
  const who =
    row?.person ||
    (row?.owner === "team" && row.assignmentId == null
      ? source.assignedToUserName || source.assignedTechnicianName
      : null);
  const age = row
    ? elapsedLabel(row.created, row.closed ? row.ended : now, language)
    : "—";
  const wait = elapsedLabel(row?.started ?? null, now, language);
  const critical = ticket.priority === "critical";
  const tabs = [
    l("تفاصيل البلاغ", "Ticket details", "تفصیلات"),
    l("المواد والمستندات", "Materials and documents", "مواد اور دستاویزات"),
    l("سجل الحركات", "History", "تاریخچہ"),
  ];
  return (
    <article className="border-b last:border-0">
      <button
        className="tc-grid tc-row"
        type="button"
        aria-expanded={expanded}
        onClick={toggle}
      >
        {[
          <span className="flex items-center gap-1.5 text-primary font-semibold">
            <ChevronDown size={14} className={expanded ? "rotate-180" : ""} />
            <bdi dir="ltr">{ticket.ticketNumber}</bdi>
            {critical && (
              <TriangleAlert
                className="shrink-0 text-red-600"
                size={14}
                aria-label={getPriorityLabel(ticket.priority)}
              />
            )}
          </span>,
          age,
          section || "—",
          <span className="line-clamp-2" dir="auto">
            {description}
          </span>,
          team,
          <span className="inline-block rounded-lg bg-primary/10 text-primary font-medium px-2 py-1">
            {state}
          </span>,
          <span>
            {who || owner}
            {who && (
              <small className="block text-muted-foreground">{owner}</small>
            )}
          </span>,
          wait,
        ].map((cell, i) => (
          <span key={i} data-label={headings[i]}>
            {cell}
          </span>
        ))}
      </button>
      {expanded && (
        <div className="bg-muted/40 p-3 sm:p-4 space-y-3 text-sm">
          <div className="flex items-center gap-3 flex-wrap">
            <strong className="text-primary">
              {headings[6]} · {who ? who + " · " + owner : owner}
            </strong>
            <span>
              <bdi>{row?.sourceNumber ?? ticket.ticketNumber}</bdi> · {state}
            </span>
            <Link
              className="ms-auto underline underline-offset-4"
              href={"/tickets/" + source.id}
            >
              {l("فتح البلاغ", "Open ticket", "شکایت کھولیں")}
            </Link>
            {row?.assignmentId &&
              user &&
              canRoleAccessPath(user.role, "/maintenance-team-tickets") && (
                <Link
                  href={
                    "/maintenance-team-tickets?teamExecution=" +
                    row.assignmentId
                  }
                  className="rounded-lg bg-primary text-primary-foreground px-3 py-2"
                >
                  {l(
                    "فتح في تذاكر الصيانة",
                    "View maintenance ticket",
                    "مرمت کا ٹکٹ کھولیں"
                  )}
                </Link>
              )}
          </div>
          <Tabs defaultValue="details" dir={language === "en" ? "ltr" : "rtl"}>
            <TabsList className="h-auto flex-wrap max-w-full">
              <TabsTrigger value="details">{tabs[0]}</TabsTrigger>
              <TabsTrigger value="materials">{tabs[1]}</TabsTrigger>
              <TabsTrigger value="history">{tabs[2]}</TabsTrigger>
            </TabsList>
            <TabsContent value="details">{children}</TabsContent>
            <TabsContent value="materials">
              <Materials source={source} />
            </TabsContent>
            <TabsContent value="history">
              <Movements id={source.id} />
            </TabsContent>
          </Tabs>
        </div>
      )}
    </article>
  );
}
