import type { Center } from "./warehouseOverview";
import { useState } from "react";
import { Loader2, PackageCheck, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useTranslation } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { PscmReadyIssueCard } from "./PscmReadyIssueCard";

export default function PscmWarehouseQueue({ search, readOnly, center }: { center?: Center; search: string; readOnly: boolean }) {
  const { t, language } = useTranslation();
  const labels = t.workflow.pmv2;
  const utils = trpc.useUtils();
  // Keep the shared search input mounted when a new search starts.
  const [paging, setPaging] = useState<{search:string;cursors:number[]}>({search,cursors:[]});
  const cursors=paging.search===search?paging.cursors:[];
  if(paging.search!==search)setPaging({search,cursors:[]});
  const setCursors=(next:number[]|((current:number[])=>number[]))=>setPaging({search,cursors:typeof next==="function"?next(cursors):next});
  const ready = trpc.pscmFulfillment.ready.useQuery(
    { after: cursors.at(-1), ...(search.trim() ? { search: search.trim() } : {}) },
    { refetchOnWindowFocus: false },
  );
  const items = ready.data?.items ?? [];
  const next = ready.data?.nextCursor;
  const paged = cursors.length > 0 || next != null;
  const recipients = trpc.pscmFulfillment.recipients.useQuery(undefined, {
    enabled: !readOnly && items.length > 0,
  });
  const onIssued = async () => {
    setCursors([]);
    await Promise.all([
      utils.pscmFulfillment.ready.invalidate(),
      utils.warehouseRequestDocuments.list.invalidate({ source: "pscm" }),
    ]);
  };
  const pageLabel = language === "ar" ? "في هذه الصفحة" : language === "ur" ? "اس صفحے پر" : "on this page";
  const empty = language === "ar" ? "لا توجد نتائج مطابقة للبحث." : language === "ur" ? "تلاش سے کوئی نتیجہ نہیں ملا۔" : "No matching results.";

  const pager = paged && <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" disabled={!cursors.length || ready.isFetching}
          onClick={() => setCursors(current => current.slice(0, -1))}>{t.common.previous}</Button>
        <Button variant="outline" size="sm" disabled={next == null || ready.isFetching}
          onClick={() => { if (next != null) setCursors(current => [...current, next]); }}>{t.common.next}</Button>
      </div>;
  if(center)return center.present({source:"pscm",loading:ready.isLoading,fetching:ready.isFetching,failed:!!ready.error||(!readOnly&&!!recipients.error),
    refresh:()=>{void ready.refetch();if(!readOnly&&items.length)void recipients.refetch()},limited:paged,pagination:pager,
    lines:items.map(item=>({
      source:"pscm",key:"ps-"+item.purchaseOrderItemId,group:"ps-"+(item.requisitionNumber||item.purchaseOrderItemId),
      ref:item.requisitionNumber||item.purchaseOrderNumber,name:item.itemName,title:item.purchaseOrderNumber,
      site:item.projectName,department:item.taskName,status:"ready",
      panel:()=> <PscmReadyIssueCard expanded key={item.purchaseOrderItemId} item={item} recipients={recipients.data??[]} readOnly={readOnly} onIssued={onIssued}/>
    }))});
  return (
    <section className="space-y-3" aria-label={labels.pscmReadyTitle}>
      <div className="flex flex-wrap items-center gap-3 border-b pb-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <PackageCheck className="h-5 w-5 text-emerald-600" />{labels.pscmReadyTitle}
        </h2>
        {!ready.isLoading && !ready.error && <Badge variant="secondary">
          {labels.materialCount.replace("{count}", String(items.length))}{paged && ` ${pageLabel}`}
        </Badge>}
        <Button className="ms-auto gap-2" variant="outline" disabled={ready.isFetching}
          onClick={() => { void ready.refetch(); if (!readOnly && items.length) void recipients.refetch(); }}>
          {ready.isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          {t.common.refresh}
        </Button>
      </div>
      {ready.error ? <p role="alert" className="text-destructive">{labels.pscmReadyFailure}</p>
        : ready.isLoading ? <p role="status" className="py-8 text-center text-muted-foreground">{labels.checkingReadyIssue}</p>
        : !items.length ? <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">
          {paged ? (language === "ar" ? "لا توجد مواد في هذه الصفحة." : language === "ur" ? "اس صفحے پر مواد نہیں ہے۔" : "No materials on this page.")
            : search.trim() ? empty : labels.noReadyIssue}
        </CardContent></Card> : <>
          {!readOnly && recipients.error && <p role="alert" className="text-destructive">{labels.pscmRecipientFailure}</p>}
          {items.map(item => <PscmReadyIssueCard key={item.purchaseOrderItemId}
            item={item} recipients={recipients.data ?? []} readOnly={readOnly} onIssued={onIssued} />)}
        </>}
      {pager}
    </section>
  );
}
