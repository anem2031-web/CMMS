import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpLeft,
  Check,
  ChevronDown,
  ClipboardList,
  PackageCheck,
  Truck,
  Undo2,
  RefreshCw,
  SlidersHorizontal,
  MapPin,
  Building2,
  Wrench,
  CalendarClock,
  PackageOpen,
} from "lucide-react";
import { useTranslation } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { operationalIssueText } from "@/i18n/operationalIssues";
import { operationalDateRange, type OperationalDatePreset } from "@shared/operational-queue";
import type { OperationalOrder } from "@shared/operational-issues";
import { operationalQueueText } from "../operational-issues/OperationalQueueFilters";
import {
  buckets,
  bucketOf,
  emptyFilters,
  groupLines,
  toTime,
  type Feed,
  type Line,
  type Source,
  type Status,
} from "./warehouseOverview";

const tone = {
  action: "bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-200",
  ready: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  waiting: "bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  returns: "bg-purple-50 text-purple-800 dark:bg-purple-950 dark:text-purple-200",
  history: "bg-muted text-muted-foreground",
  transfer: "bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
};
const icons = { action: ClipboardList, ready: PackageCheck, waiting: Truck, returns: Undo2 };
const sourceIcons = { tickets: Wrench, pmv2: CalendarClock, operational: PackageOpen, pscm: Building2 };
const sourceTone = { tickets: tone.waiting, pmv2: tone.returns, operational: tone.ready, pscm: tone.action };
const control = "h-10 min-w-0 rounded-lg border bg-background px-2 text-sm";
const rowGrid =
  "grid items-center gap-x-3 gap-y-2 px-3 py-3 text-start sm:px-5 grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[1.2fr_1fr_1fr_0.35fr_1.65fr_32px]";
const itemGrid =
  "grid gap-2 items-center grid-cols-2 sm:grid-cols-5 xl:grid-cols-[1.7fr_repeat(5,0.62fr)_1fr_120px] px-3 py-3";
const compact = "min-w-0 [overflow-wrap:anywhere]";
const unique = (a: Array<string | undefined | null>) => Array.from(new Set(a.filter((v): v is string => !!v)));
const summarize = (a: Array<string | undefined | null>) => unique(a).join("، ") || "—";
function useCopy() {
  const { language } = useTranslation();
  const l = (ar: string, en: string, ur: string) => (language === "ar" ? ar : language === "ur" ? ur : en);
  const op = operationalIssueText[language];
  const labels: Record<Status, string> = {
    ready: l("جاهز للصرف", "Ready to issue", "اجرا کے لیے تیار"),
    waiting: l("بانتظار التوريد", "Awaiting supply", "فراہمی کا انتظار"),
    returns: l("مرتجع معلّق", "Return pending", "واپسی باقی"),
    transfer: l("للتحويل", "Transfer", "منتقلی"),
    buy: l("عجز للشراء", "Purchase shortage", "خریداری کی کمی"),
    review: l("تحتاج مراجعة", "Review needed", "جائزہ درکار"),
    match: l("يحتاج مطابقة", "Match item", "مطابقت درکار"),
    pending: op.pending,
    approved: op.approved,
    completed: op.completed,
    cancelled: op.cancelled,
  };
  return { l, language, labels, dates: operationalQueueText[language] };
}
function Chip({ status, count, text }: { status: Status; count?: number; text: string }) {
  return (
    <span
      className={
        "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium " +
        tone[status === "transfer" ? "transfer" : bucketOf[status]]
      }
    >
      {count != null && <b>{count}</b>}
      {text}
    </span>
  );
}
function DateText({ lines }: { lines: Line[] }) {
  const ms = lines.reduce((m, x) => Math.max(m, toTime(x.date)), 0);
  return ms ? (
    <bdi>
      {new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Riyadh",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(ms)}
    </bdi>
  ) : (
    <>—</>
  );
}
type Props = {
  feeds: Feed[];
  selected?: string;
  setSelected: (key?: string) => void;
  term: string;
  searchBox: ReactNode;
  readOnly: boolean;
  labels: Record<Source, string>;
  opStatus?: OperationalOrder["status"];
  setOpStatus: (s?: OperationalOrder["status"]) => void;
  oldest: boolean;
  setOldest: (v: boolean) => void;
};
export function WarehouseBoard({
  feeds,
  selected,
  setSelected,
  term,
  searchBox,
  readOnly,
  labels,
  opStatus,
  setOpStatus,
  oldest,
  setOldest,
}: Props) {
  const { l, language, labels: statusText, dates } = useCopy();
  const op = feeds.find(f => f.operational);
  const all = feeds.length > 1;
  const [filters, setFilters] = useState(emptyFilters);
  const [showFilters, show] = useState(!!op);
  const [sort, setSort] = useState("priority");
  const [preset, setPreset] = useState<OperationalDatePreset>("all");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(
    () => feeds.flatMap(f => f.lines).find(x => x.focusGroup || x.focus)?.group ?? ""
  );
  const [subset, setSubset] = useState("");
  const focused = useRef(false);
  const lines = feeds.flatMap(f => f.lines);
  const { rows, counts } = groupLines(lines, filters, op ? (oldest ? "oldest" : "latest") : sort);
  const max = Math.max(1, Math.ceil(rows.length / 20)),
    current = Math.min(page, max);
  const visible = rows.slice((current - 1) * 20, current * 20);
  const busy = feeds.some(f => f.fetching),
    loading = feeds.some(f => f.loading),
    failed = feeds.filter(f => f.failed);
  const target = lines.find(i => i.focus) ?? lines.find(i => i.focusGroup);
  function collapse() {
    setSelected(undefined);
    setOpen("");
    setSubset("");
  }
  function resetList() {
    collapse();
    setPage(1);
  }
  useEffect(() => {
    resetList();
  }, [term]);
  useEffect(() => {
    if (focused.current || !target || loading) return;
    focused.current = true;
    setPage(1);
    setOpen(target.group);
    if (target.focus) setSelected(target.key);
    if (typeof requestAnimationFrame === "undefined") return;
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById("wh-" + target.key);
      el?.scrollIntoView({ block: "center" });
      el?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [target?.key, loading]);
  const change = (part: Partial<typeof filters>) => {
    setFilters(prev => ({ ...prev, ...part }));
    resetList();
  };
  const hasFilters =
    Object.values(filters).some(Boolean) || !!op?.operational?.filtered || !!opStatus || preset !== "all";
  const bucketTitle = {
    action: l("تحتاج إجراء", "Needs action", "کارروائی درکار"),
    ready: l("جاهزة للصرف", "Ready to issue", "اجرا کے لیے تیار"),
    waiting: statusText.waiting,
    returns: l("المرتجعات", "Returns", "واپسی"),
  };
  const statKeys = op ? (["pending", "approved"] as const) : buckets;
  const activeCount = rows.reduce((n, r) => n + r.matched.length, 0);
  const keys = ["site", "department", "creator"] as const;
  const source = all ? "all" : feeds[0]?.source;
  const titles = {
    site: all
      ? l("الموقع أو المشروع", "Site or project", "مقام یا منصوبہ")
      : source === "pscm"
        ? l("المشروع", "Project", "منصوبہ")
        : l("الموقع", "Site", "مقام"),
    department: all
      ? l("القسم أو الفريق أو المهمة", "Section, team or task", "شعبہ، ٹیم یا کام")
      : source === "pmv2"
        ? l("الفريق", "Team", "ٹیم")
        : source === "pscm"
          ? l("المهمة", "Task", "کام")
          : l("القسم", "Section", "شعبہ"),
    creator: l("مقدم الطلب", "Requester", "درخواست گزار"),
  };
  const allLabel = l("الكل", "All", "سب");
  const none = l("لا توجد نتائج مطابقة", "No matching requests", "کوئی نتیجہ نہیں");
  const statuses = op
    ? (["pending", "approved", "completed", "cancelled"] as Status[])
    : Array.from(new Set([...lines.map(x => x.status), ...(filters.status ? [filters.status as Status] : [])]));
  const main = feeds.find(f => f.notice)?.notice;
  return (
    <>
      <section
        className={
          "order-first mb-4 grid gap-2 sm:gap-4 " +
          (op ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2 xl:grid-cols-4")
        }
      >
        {statKeys.map(k => {
          const isOrder = k === "pending" || k === "approved",
            b = k === "pending" ? "action" : k === "approved" ? "ready" : k;
          const Icon = icons[b],
            active = isOrder ? opStatus === k : filters.bucket === b;
          const n = isOrder ? op?.operational?.counts?.[k] : counts[b];
          return (
            <button
              key={k}
              type="button"
              aria-pressed={active}
              data-audit-filter=""
              onClick={() => {
                if (isOrder) {
                  setOpStatus(active ? undefined : k);
                  resetList();
                } else change({ bucket: active ? "" : b, status: "" });
              }}
              className={
                "flex items-center gap-2 rounded-xl border bg-card p-3 text-start shadow-sm hover:border-teal-500 sm:gap-4 sm:p-5 " +
                (active ? "border-teal-600 ring-1 ring-teal-600" : "")
              }
            >
              <span className={"grid size-9 shrink-0 place-items-center rounded-xl sm:size-12 " + tone[b]}>
                <Icon className="size-5 sm:size-6" />
              </span>
              <span className="min-w-0 text-xs font-medium text-muted-foreground sm:text-sm">
                {isOrder ? statusText[k] : bucketTitle[b]}
                <span className="mt-1 block text-2xl font-bold text-foreground sm:text-3xl">
                  {loading || n == null ? "—" : n}
                </span>
              </span>
              {active ? (
                <Check className="ms-auto size-4 shrink-0 text-teal-600" />
              ) : (
                <ArrowUpLeft className="ms-auto hidden size-4 self-start text-muted-foreground sm:block" />
              )}
            </button>
          );
        })}
      </section>
      <section className="min-w-0 rounded-b-xl border border-t-0 bg-card">
        <div className="flex flex-wrap items-center gap-2 p-3 sm:gap-3 sm:p-4">
          {searchBox}
          <Button
            variant="outline"
            aria-expanded={showFilters}
            onClick={() => show(!showFilters)}
            className={showFilters || hasFilters ? "border-teal-600 text-teal-700 dark:text-teal-300" : ""}
          >
            <SlidersHorizontal />
            {l("الفلاتر", "Filters", "فلٹرز")}
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={l("تحديث", "Refresh", "تازہ کریں")}
            disabled={busy}
            onClick={() => {
              for (const feed of feeds) void feed.refresh();
            }}
          >
            <RefreshCw className={busy ? "animate-spin" : ""} />
          </Button>
          {hasFilters && (
            <button
              type="button"
              className="text-sm text-teal-700 dark:text-teal-300"
              onClick={() => {
                op?.operational?.clear();
                setOpStatus(undefined);
                setPreset("all");
                change(emptyFilters);
              }}
            >
              {l("مسح التصفية", "Clear filters", "فلٹر ہٹائیں")}
            </button>
          )}
          <select
            className={control + " ms-auto border-0"}
            aria-label={l("الترتيب", "Sort", "ترتیب")}
            value={op ? (oldest ? "oldest" : "latest") : sort}
            onChange={e => {
              setSort(e.target.value);
              setOldest(e.target.value === "oldest");
              resetList();
            }}
          >
            {!op && <option value="priority">{l("الأولوية", "Priority", "ترجیح")}</option>}
            <option value="latest">{l("الأحدث أولًا", "Newest first", "تازہ ترین")}</option>
            <option value="oldest">{l("الأقدم أولًا", "Oldest first", "قدیم ترین")}</option>
          </select>
          <small role="status" className="text-muted-foreground">
            {l("الطلبات", "Requests", "درخواستیں")} {op?.operational?.total ?? rows.length}
            {!op && (
              <>
                {" "}
                · {l("النتائج", "Results", "نتائج")} {activeCount}
              </>
            )}
          </small>
        </div>
        {showFilters && (
          <div className="space-y-2 border-t bg-muted/20 p-3" data-audit-filter="">
            {op?.controls}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
              <label className="grid gap-1 text-sm">
                {l("الحالة", "Status", "حالت")}
                <select
                  className={control}
                  value={op ? opStatus || "" : filters.status}
                  onChange={e => {
                    const v = e.target.value;
                    if (op) {
                      setOpStatus((v as OperationalOrder["status"]) || undefined);
                      resetList();
                    } else change({ status: v, bucket: "" });
                  }}
                >
                  <option value="">{allLabel}</option>
                  {statuses.map(k => (
                    <option key={k} value={k}>
                      {statusText[k]}
                    </option>
                  ))}
                </select>
              </label>
              {!op &&
                keys.map(k => {
                  const choices = unique(lines.map(x => x[k])).sort((a, b) => a.localeCompare(b, language));
                  return !choices.length && !filters[k] ? null : (
                    <label key={k} className="grid gap-1 text-sm">
                      {titles[k]}
                      <select
                        className={control}
                        value={filters[k]}
                        onChange={e => change({ [k]: e.target.value })}
                      >
                        <option value="">{allLabel}</option>
                        {unique([...choices, filters[k]]).map(x => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                  );
                })}
              {!op && (preset !== "all" || lines.some(x => x.date)) && (
                <label className="grid gap-1 text-sm">
                  {dates.date}
                  <select
                    className={control}
                    value={preset}
                    onChange={e => {
                      const v = e.target.value as OperationalDatePreset;
                      setPreset(v);
                      const r = operationalDateRange(v);
                      change({ from: r.dateFrom || "", to: r.dateTo || "" });
                    }}
                  >
                    <option value="all">{dates.allDates}</option>
                    <option value="today">{dates.today}</option>
                    <option value="yesterday">{dates.yesterday}</option>
                    <option value="custom">{dates.custom}</option>
                  </select>
                </label>
              )}
              {preset === "custom" &&
                (["from", "to"] as const).map(k => (
                  <label key={k} className="grid gap-1 text-sm">
                    {dates[k]}
                    <input
                      className={control}
                      type="date"
                      value={filters[k]}
                      onChange={e => change({ [k]: e.target.value })}
                    />
                  </label>
                ))}
            </div>
            {filters.from && filters.to && filters.from > filters.to && (
              <p role="alert" className="text-destructive">
                {dates.invalidRange}
              </p>
            )}
          </div>
        )}
        {main && (
          <div className="flex items-center gap-1 px-4 pb-2 text-xs text-muted-foreground">
            <MapPin className="size-4" />
            {main}
          </div>
        )}
        {all && (
          <p className="px-4 pb-3 text-xs text-muted-foreground">
            {l(
              "تشمل المؤشرات بنود المواد وأوامر الصرف التشغيلي المفتوحة. راجع الصرف التشغيلي للسجل الكامل.",
              "Counts include material lines and open operational orders. See Operational issues for history.",
              "گنتی میں مواد اور کھلے آپریشنل آرڈر شامل ہیں۔"
            )}
          </p>
        )}
        {feeds.map(f => (
          <Fragment key={f.source}>
            {f.extra}
            {f.limited && (
              <p className="px-4 py-2 text-sm text-muted-foreground">
                {labels[f.source]} ·{" "}
                {l(
                  "الأعداد للنتائج المحمّلة. استخدم البحث للوصول إلى طلب محدد.",
                  "Counts cover loaded results. Search for a specific request.",
                  "صرف موجودہ نتائج کی گنتی ہے۔ مخصوص درخواست تلاش کریں۔"
                )}
              </p>
            )}
          </Fragment>
        ))}
        {failed.map(f => (
          <p role="alert" key={f.source} className="p-3 text-sm text-destructive">
            {labels[f.source]} ·{" "}
            {l(
              "تعذر تحميل بعض البيانات. الأعداد غير مكتملة، اضغط تحديث.",
              "Some data could not be loaded. Counts are incomplete. Refresh to retry.",
              "معلومات نامکمل ہیں۔ دوبارہ کوشش کریں۔"
            )}
          </p>
        ))}
        {loading && (
          <p role="status" className="p-4 text-center text-sm">
            {l("جارٍ تحميل الطلبات…", "Loading requests…", "درخواستیں لوڈ ہو رہی ہیں…")}
          </p>
        )}
        {!loading && !failed.length && !visible.length && !op?.extra && (
          <p className="border-t p-8 text-center text-muted-foreground">{none}</p>
        )}

        {!!visible.length && (
          <div
            className={
              rowGrid + " hidden border-t bg-muted/60 text-xs font-semibold text-muted-foreground lg:grid"
            }
          >
            <span>{l("رقم الطلب والمصدر", "Request / source", "درخواست اور ذریعہ")}</span>
            <span>
              {all
                ? l("الموقع والجهة", "Location / unit", "مقام اور شعبہ")
                : source === "pmv2"
                  ? titles.department
                  : titles.site + " / " + titles.department}
            </span>
            <span>
              {titles.creator} · {l("الإرسال", "Sent", "ارسال")}
            </span>
            <span>{op ? "" : l("البنود", "Items", "اشیا")}</span>
            <span>{l("الحالة", "Status", "حالت")}</span>
          </div>
        )}
        {visible.map(row => {
          const first = row.lines[0],
            isOp = first.source === "operational",
            expanded = open === row.id,
            Icon = sourceIcons[first.source];
          const choices = unique(row.lines.map(x => x.status)) as Status[];
          const detail =
            subset === "all" ? row.lines : subset ? row.lines.filter(x => x.status === subset) : row.matched;
          const matching = row.matched.length !== row.lines.length;
          const recipient = summarize(row.lines.map(x => x.recipient));
          return (
            <article key={row.id} className="border-t">
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => {
                  collapse();
                  if (!expanded) {
                    setOpen(row.id);
                    if (isOp) setSelected(first.key);
                  }
                }}
                data-audit-action="details"
                data-audit-reference={first.ref}
                data-audit-id={isOp ? first.key.slice(3) : undefined}
                data-audit-target={isOp ? "operational_issue" : undefined}
                className={
                  rowGrid +
                  " w-full text-sm hover:bg-muted/40 " +
                  (expanded ? "bg-teal-50/80 shadow-[inset_-3px_0_0_#0d9488] dark:bg-teal-950/40" : "")
                }
              >
                <span className={"flex items-center gap-2 " + compact}>
                  <span
                    className={"grid size-9 shrink-0 place-items-center rounded-lg " + sourceTone[first.source]}
                  >
                    <Icon className="size-5" />
                  </span>
                  <span className={compact}>
                    <bdi dir="ltr" className="block font-bold">
                      {first.ref}
                    </bdi>
                    <small className="text-muted-foreground">{labels[first.source]}</small>
                  </span>
                </span>
                <span className={compact + " col-span-2 lg:col-span-1"}>
                  {first.source === "pmv2" ? (
                    <strong className="font-semibold">{summarize(row.lines.map(x => x.department))}</strong>
                  ) : (
                    <>
                      {summarize(row.lines.map(x => x.site))}
                      <small className="ms-2 text-muted-foreground lg:ms-0 lg:block">
                        {summarize(row.lines.map(x => x.department))}
                      </small>
                    </>
                  )}
                  {recipient !== "—" && (
                    <small className="block font-semibold text-teal-700 dark:text-teal-300">
                      {dates.recipient} · {recipient}
                    </small>
                  )}
                </span>
                <span className={compact}>
                  {summarize(row.lines.map(x => x.creator))}
                  <small className="block text-muted-foreground">
                    <DateText lines={row.lines} />
                  </small>
                </span>
                <strong className="text-end lg:text-start">
                  {!isOp && (
                    <>
                      {row.lines.length} <span className="lg:hidden">{l("بند", "items", "اشیا")}</span>
                    </>
                  )}
                </strong>
                <span className="col-span-2 flex flex-wrap gap-1 lg:col-span-1">
                  {choices.map(k => (
                    <Chip
                      key={k}
                      status={k}
                      count={isOp ? undefined : row.lines.filter(x => x.status === k).length}
                      text={statusText[k]}
                    />
                  ))}
                </span>
                <span className="col-start-2 row-start-1 grid size-8 place-items-center justify-self-end rounded-lg border bg-background lg:col-auto lg:row-auto">
                  <ChevronDown className={"size-4 " + (expanded ? "rotate-180" : "")} />
                </span>
              </button>
              {expanded &&
                (isOp ? (
                  <div id={"wh-" + first.key} tabIndex={-1} className="p-3">
                    {first.panel()}
                  </div>
                ) : (
                  <div className="space-y-3 border-t bg-muted/25 p-2 sm:p-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {first.title && <strong className={compact + " me-2 text-sm"}>{first.title}</strong>}
                      {[...(matching ? [""] : []), "all", ...choices].map(k => (
                        <button
                          key={k}
                          type="button"
                          aria-pressed={k === (subset || (!matching ? "all" : ""))}
                          onClick={() => {
                            setSubset(k);
                            setSelected(undefined);
                          }}
                          className="rounded-md border bg-card px-3 py-2 font-medium aria-pressed:bg-teal-700 aria-pressed:text-white"
                        >
                          {!k
                            ? l("المطابق", "Matching", "مماثل")
                            : k === "all"
                              ? allLabel
                              : statusText[k as Status]}{" "}
                          (
                          {!k
                            ? row.matched.length
                            : k === "all"
                              ? row.lines.length
                              : row.lines.filter(i => i.status === k).length}
                          )
                        </button>
                      ))}
                    </div>
                    <div className="overflow-hidden rounded-xl border bg-card">
                      <div className={itemGrid + " hidden bg-muted/60 text-xs font-semibold xl:grid"}>
                        {[
                          l("الصنف", "Material", "مواد"),
                          l("المطلوب", "Required", "مطلوب"),
                          l("المصروف", "Issued", "جاری"),
                          l("المتبقي", "Remaining", "باقی"),
                          l("الرئيسي", "Main", "مرکزی"),
                          l("الفريق", "Team", "ٹیم"),
                          l("الحالة", "Status", "حالت"),
                          l("التفاصيل", "Details", "تفصیل"),
                        ].map(x => (
                          <span key={x}>{x}</span>
                        ))}
                      </div>
                      {detail.map(item => {
                        const active =
                          selected === item.key ||
                          (selected == null && detail.length === 1 && item.focusGroup && subset === "");
                        const qtyNames = [
                          l("المطلوب", "Required", "مطلوب"),
                          l("المصروف", "Issued", "جاری"),
                          l("المتبقي", "Remaining", "باقی"),
                          l("الرئيسي", "Main", "مرکزی"),
                          l("الفريق", "Team", "ٹیم"),
                        ];
                        return (
                          <div
                            key={item.key}
                            id={"wh-" + item.key}
                            tabIndex={-1}
                            className="border-t first:border-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600"
                          >
                            <div className={itemGrid + " text-sm"}>
                              <button
                                type="button"
                                className={
                                  "col-span-full text-start font-semibold hover:underline xl:col-span-1 " + compact
                                }
                                aria-expanded={active}
                                onClick={() => setSelected(active ? "" : item.key)}
                              >
                                {item.name}
                                {item.title && item.title !== first.title && (
                                  <small className="block text-muted-foreground">{item.title}</small>
                                )}
                              </button>
                              {[item.qty, item.issued, item.left, item.main, item.team].map((v, i) => (
                                <span key={i} className={compact + (v == null ? " hidden xl:block" : "")}>
                                  <small className="block text-muted-foreground xl:hidden">{qtyNames[i]}</small>
                                  {v == null ? (
                                    "—"
                                  ) : (
                                    <>
                                      <bdi>{v}</bdi> {item.unit}
                                    </>
                                  )}
                                </span>
                              ))}
                              <span>
                                <Chip status={item.status} text={statusText[item.status]} />
                              </span>
                              <Button
                                size="sm"
                                aria-expanded={active}
                                variant={active ? "outline" : "default"}
                                className={active ? "" : "bg-teal-700 text-white hover:bg-teal-800"}
                                data-audit-action="details"
                                onClick={() => setSelected(active ? "" : item.key)}
                              >
                                {active
                                  ? l("إخفاء", "Hide", "چھپائیں")
                                  : readOnly
                                    ? l("التفاصيل", "Details", "تفصیل")
                                    : l("عرض الإجراء", "Show action", "کارروائی دیکھیں")}
                              </Button>
                            </div>
                            {active && <div className="min-w-0 border-t p-2 sm:p-4">{item.panel()}</div>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </article>
          );
        })}
        {!op && !!rows.length && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t p-3 text-sm">
            <span>
              {dates.page} {current} {dates.of} {max}
            </span>
            <div className="flex gap-2">
              {[-1, 1].map(step => (
                <Button
                  key={step}
                  variant="outline"
                  size="sm"
                  disabled={current + step < 1 || current + step > max}
                  onClick={() => {
                    collapse();
                    setPage(current + step);
                    document.getElementById("warehouse-operations-search")?.scrollIntoView({ block: "center" });
                  }}
                >
                  {step === 1 ? dates.next : dates.previous}
                </Button>
              ))}
            </div>
          </div>
        )}
        {feeds.map(f =>
          f.pagination ? (
            <div key={f.source} className="border-t p-3">
              {f.source === "pscm" && (
                <small>
                  {labels.pscm} · {l("دفعات نتائج المشاريع", "Project result batches", "پروجیکٹ کے نتائج")}
                </small>
              )}
              {f.pagination}
            </div>
          ) : null
        )}
      </section>
    </>
  );
}
