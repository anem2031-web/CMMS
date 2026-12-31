import { canRoleAccessPath } from "@shared/roles";
import { useLocation, useSearch } from "wouter";
import { useState, type ReactNode } from "react";
import { Building2, CalendarClock, Files, Layers, PackageOpen, Search, Wrench, Warehouse } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/contexts/LanguageContext";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  WAREHOUSE_REQUESTS_PATH,
  warehouseRequestsSelection,
} from "@shared/maintenance-team-tickets/warehouse-navigation";
import type { OperationalOrder } from "@shared/operational-issues";
import Pmv2WarehouseQueue from "./Pmv2WarehouseQueue";
import PscmWarehouseQueue from "./PscmWarehouseQueue";
import TicketWarehouseRequests from "../maintenance-teams/TicketWarehouseRequests";
import OperationalWarehouseRequests from "../operational-issues/OperationalWarehouseRequests";
import { operationalIssueText } from "@/i18n/operationalIssues";
import WarehouseRequestDocuments from "./WarehouseRequestDocuments";
import { useAuth } from "@/_core/hooks/useAuth";
import type { Feed, Center, Source } from "./warehouseOverview";
import { WarehouseBoard } from "./WarehouseBoard";

const sources: Source[] = ["tickets", "pmv2", "operational", "pscm"];
export default function WarehouseRequestsPage() {
  const { language, dir } = useTranslation();
  const l = (ar: string, en: string, ur: string) => (language === "ar" ? ar : language === "ur" ? ur : en);
  const { authenticatedUser, user, loading } = useAuth();
  const readOnly = ["senior_management", "observer"].includes((authenticatedUser ?? user)?.role ?? "");
  const search = useSearch(),
    query = new URLSearchParams(search);
  const [, navigate] = useLocation();
  const { source, ticketId } = warehouseRequestsSelection(search);
  const docs = query.get("panel") === "documents";
  const all =
    !docs &&
    !query.has("source") &&
    !["workRequest", "workRequestItem", "workRequirement", "workReturn", "ticketId"].some(k => query.has(k));
  const tab = docs ? "documents" : all ? "all" : source;
  const labels = {
    tickets: l("بلاغات الصيانة", "Maintenance tickets", "مرمت کے ٹکٹ"),
    pmv2: l("الصيانة المجدولة", "Scheduled maintenance", "شیڈول دیکھ بھال"),
    operational: operationalIssueText[language].title,
    pscm: l("مشاريع PSCM", "PSCM projects", "PSCM پروجیکٹس"),
  };
  const [terms, setTerms] = useState<Record<string, string>>({});
  const term = terms[tab] || "";
  const go = (next: string) => {
    if (next === "documents") {
      query.set("panel", "documents");
      navigate(WAREHOUSE_REQUESTS_PATH + "?" + query);
      return;
    }
    const back = docs && source === next;
    const params = back ? query : new URLSearchParams();
    params.delete("panel");
    if (next !== "all") params.set("source", next);
    navigate(WAREHOUSE_REQUESTS_PATH + (params.size ? "?" + params : ""));
  };
  const actor = authenticatedUser ?? user;
  if (loading) return <p>{l("جارٍ التحميل…", "Loading…", "لوڈ ہو رہا ہے…")}</p>;
  if (actor?.isActive !== 1 || !canRoleAccessPath(actor.role, WAREHOUSE_REQUESTS_PATH))
    return (
      <p role="alert">{l("طلبات مواد التذاكر للمستودع فقط", "Warehouse access required", "صرف گودام کے لیے")}</p>
    );
  const trigger =
    "h-auto min-h-10 xl:min-h-14 text-xs sm:text-sm rounded-md xl:rounded-none xl:flex-none xl:px-4 text-muted-foreground data-[state=active]:text-teal-700 dark:data-[state=active]:text-teal-300 data-[state=active]:bg-teal-50 dark:data-[state=active]:bg-teal-950 xl:data-[state=active]:border-b-teal-600 xl:data-[state=active]:border-b-2 data-[state=active]:shadow-none [&_svg]:hidden sm:[&_svg]:block";
  return (
    <main dir={dir} className="min-w-0 space-y-5">
      <h1 className="flex items-center gap-3 text-xl font-bold sm:text-2xl">
        <Warehouse className="size-7 text-teal-600" />
        {l("مركز طلبات المستودع", "Warehouse request center", "گودام درخواست مرکز")}
      </h1>
      <Tabs value={tab} dir={dir} onValueChange={go} className="min-w-0 gap-0">
        <TabsList
          className="grid h-auto w-full grid-cols-2 rounded-t-xl rounded-b-none border bg-card p-1 sm:grid-cols-3 xl:flex xl:justify-start xl:py-0"
          aria-label={l("مصدر طلبات المستودع", "Warehouse source", "گودام کا ذریعہ")}
        >
          <TabsTrigger value="all" className={trigger}>
            <Layers />
            {l("جميع الطلبات", "All requests", "تمام درخواستیں")}
          </TabsTrigger>
          <TabsTrigger value="tickets" className={trigger}>
            <Wrench />
            {labels.tickets}
          </TabsTrigger>
          <TabsTrigger value="pmv2" className={trigger}>
            <CalendarClock />
            {labels.pmv2}
          </TabsTrigger>
          <TabsTrigger value="operational" className={trigger}>
            <PackageOpen />
            {labels.operational}
          </TabsTrigger>
          <TabsTrigger value="pscm" className={trigger}>
            <Building2 />
            {labels.pscm}
          </TabsTrigger>
          <TabsTrigger
            value="documents"
            className="h-10 gap-2 rounded-lg border-blue-300 bg-blue-100 px-3 text-xs font-bold text-blue-900 shadow-sm hover:bg-blue-200 focus-visible:ring-blue-400/50 data-[state=active]:border-blue-500 data-[state=active]:bg-blue-200 data-[state=active]:text-blue-950 sm:text-sm xl:ms-auto xl:me-2 xl:flex-none xl:px-5 dark:border-blue-700 dark:bg-blue-950 dark:text-blue-200 dark:hover:bg-blue-900 dark:data-[state=active]:border-blue-400 dark:data-[state=active]:bg-blue-900 dark:data-[state=active]:text-blue-50"
          >
            <Files />
            {l("المستندات", "Documents", "دستاویزات")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value={tab} className="contents">
          {docs ? (
            <div className="space-y-3 rounded-b-xl border border-t-0 bg-card p-4">
              <label className="flex flex-wrap items-center gap-3 text-sm font-medium">
                {l("مصدر المستند", "Document source", "دستاویز کا ذریعہ")}
                <select
                  className="h-10 rounded-lg border bg-background px-2"
                  value={source}
                  onChange={e =>
                    navigate(WAREHOUSE_REQUESTS_PATH + "?source=" + e.target.value + "&panel=documents")
                  }
                >
                  {sources.map(k => (
                    <option key={k} value={k}>
                      {labels[k]}
                    </option>
                  ))}
                </select>
              </label>
              <WarehouseRequestDocuments key={source} source={source} />
            </div>
          ) : (
            <Queues
              key={search}
              {...{ term, all, source, ticketId, readOnly, labels }}
              searchBox={
                <div className="relative min-w-0 flex-1 basis-full sm:basis-52 sm:max-w-lg">
                  <label htmlFor="warehouse-operations-search" className="sr-only">
                    {l("البحث في العمليات", "Search operations", "کارروائیوں میں تلاش")}
                  </label>
                  <Search className="absolute start-3 top-3 size-4 text-muted-foreground" />
                  <Input
                    id="warehouse-operations-search"
                    dir={dir}
                    className="h-10 ps-9"
                    type="search"
                    maxLength={200}
                    value={term}
                    onChange={e => {
                      const v = e.target.value;
                      setTerms(old => ({ ...old, [tab]: v }));
                    }}
                    placeholder={l(
                      "ابحث برقم الطلب أو الصنف أو الشخص…",
                      "Search request, material or person…",
                      "نمبر، مواد یا نام سے تلاش کریں…"
                    )}
                  />
                </div>
              }
            />
          )}
        </TabsContent>
      </Tabs>
    </main>
  );
}

// Each adapter owns its original hooks and renders its original action panel lazily.
// Only the combined tab mounts all four readers. No detail requests per list row.
function Queues({
  term,
  all,
  source,
  ticketId,
  readOnly,
  labels,
  searchBox,
}: {
  term: string;
  all: boolean;
  source: Source;
  ticketId?: number;
  readOnly: boolean;
  labels: Record<Source, string>;
  searchBox: ReactNode;
}) {
  const [selected, setSelected] = useState<string>();
  const [opStatus, setOpStatus] = useState<OperationalOrder["status"]>();
  const [oldest, setOldest] = useState(false);
  const enabled = all ? sources : [source];
  function collect(feeds: Feed[]): ReactNode {
    const center: Center = { all, selected, opStatus, oldest, present: feed => collect([...feeds, feed]) };
    switch (enabled[feeds.length]) {
      case "tickets":
        return <TicketWarehouseRequests center={center} ticketId={ticketId} search={term} />;
      case "pmv2":
        return <Pmv2WarehouseQueue center={center} search={term} readOnly={readOnly} />;
      case "operational":
        return <OperationalWarehouseRequests center={center} queueView search={term} />;
      case "pscm":
        return <PscmWarehouseQueue center={center} readOnly={readOnly} search={term} />;
      default:
        return (
          <WarehouseBoard
            {...{
              feeds,
              selected,
              setSelected,
              opStatus,
              setOpStatus,
              oldest,
              setOldest,
              labels,
              term,
              searchBox,
              readOnly,
            }}
          />
        );
    }
  }
  return collect([]);
}
