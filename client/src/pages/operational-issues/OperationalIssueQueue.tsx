import { operationalLine, type Center } from "../pmv2/warehouseOverview";
import { Fragment, useEffect, useRef, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { useTranslation } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { canCancelOperationalIssue, canProcessOperationalIssue, type OperationalDelivery } from "@shared/operational-issues";
import { operationalIssueText } from "@/i18n/operationalIssues";
import { OperationalStockPanel } from "./OperationalStockPanel";
import { PreparedDispatchPanel } from "./PreparedDispatchPanel";
import { matchesReturnSearch } from "@/lib/returnSearch";
import { MaterialRequestMeta } from "@/components/inventory/MaterialRequestMeta";

import { OPERATIONAL_QUEUE_PAGE_SIZE, operationalDateRange } from "@shared/operational-queue";
import { OperationalQueueFilters, operationalQueueText, type OperationalQueueFiltersValue } from "./OperationalQueueFilters";

export function OperationalIssueQueue({ center, process = false, returnsOnly = false, search = "", queueView = false }: {
  center?: Center; process?: boolean; returnsOnly?: boolean; search?: string; queueView?: boolean;
}) {
  const { user: projectedUser, authenticatedUser } = useAuth(); const user = authenticatedUser ?? projectedUser; const { language, dir } = useTranslation();
  const text = operationalIssueText[language];
  const paged = queueView && process && !returnsOnly;
  const labels = operationalQueueText[language];
  const [page, setPage] = useState(1);
  const [focusOrderId, setFocusOrderId] = useState<number | undefined>(undefined);
  const [filters, setFilters] = useState<OperationalQueueFiltersValue>({ recipientId: "all", datePreset: "all", dateFrom: "", dateTo: "" });
  const range = operationalDateRange(filters.datePreset, filters.dateFrom, filters.dateTo);
  const invalidRange = Boolean(range.dateFrom && range.dateTo && range.dateFrom > range.dateTo);
  const list = trpc.operationalIssues.list.useQuery(paged ? {
    ...(center?{overview:true,status:center.opStatus,oldest:center.oldest}:{}), search, page, focusOrderId, recipientId: filters.recipientId === "all" ? undefined : Number(filters.recipientId), ...range,
  } : center?{overview:true,search}:process && !returnsOnly && search ? { search } : undefined, { retry: false, enabled: !paged || !invalidRange });
  const previousSearch = useRef(search);
  useEffect(() => {
    if (previousSearch.current === search) return;
    previousSearch.current = search;
    if (paged) { setPage(1); setFocusOrderId(undefined); }
  }, [search, paged]);
  const changeFilters = (value: OperationalQueueFiltersValue) => { setFilters(value); setPage(1); setFocusOrderId(undefined); };
  const [localId, setId] = useState<number | null>(null);
  const selectedOrderId = center?.selected?.startsWith("op-") ? Number(center.selected.slice(3)) : null;
  const id = center
    ? (!invalidRange && selectedOrderId && list.data?.orders.some(order => Number(order.id) === selectedOrderId) ? selectedOrderId : null)
    : localId;
  useEffect(()=>{if(center&&paged){setPage(1);setFocusOrderId(undefined)}},[center?.opStatus,center?.oldest]);
  useEffect(() => {
    const selected = typeof window === "undefined" ? NaN : Number(new URLSearchParams(window.location?.search || "").get("orderId"));
    if (process && Number.isSafeInteger(selected) && selected > 0) { setId(selected); if (paged) setFocusOrderId(selected); }
  }, [process, paged]);
  const detail = trpc.operationalIssues.detail.useQuery({ id: id || 0 }, { enabled: Boolean(id && list.data?.enabled), retry: false });
  const approve = trpc.operationalIssues.approve.useMutation();
  const cancel = trpc.operationalIssues.cancel.useMutation();
  const [cancelReason, setCancelReason] = useState<string | null>(null);
  useEffect(() => setCancelReason(null), [id]);
  const canProcess = process && canProcessOperationalIssue(user?.role);
  const canSeeStock = !returnsOnly && (canProcess || user?.role === "observer" || user?.role === "senior_management");
  const stock = trpc.operationalIssues.availability.useQuery({ id: id || 0 }, { enabled: Boolean(id && list.data?.enabled && canSeeStock), retry: false });
  const workFocused = useRef(false);
  useEffect(() => {
    if (workFocused.current || !process || !detail.data || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location?.search || "");
    if (Number(params.get("orderId")) !== Number(detail.data.order.id)) return;
    const lineId = Number(params.get("workLine"));
    const target = document.getElementById(Number.isSafeInteger(lineId) && lineId > 0 ? `work-operational-line-${lineId}` : `work-operational-order-${detail.data.order.id}`);
    if (!target) return;
    workFocused.current = true; target.scrollIntoView?.({ block: "center", behavior: "smooth" });
    target.setAttribute("tabindex", "-1"); target.focus({ preventScroll: true });
    target.classList.add("ring-2", "ring-primary", "ring-offset-2");
  }, [detail.data, process, list.data]);
  const refresh = async () => { await Promise.all([list.refetch(), ...(id ? [detail.refetch(), ...(canSeeStock ? [stock.refetch()] : [])] : [])]); };
  const run = async (work: () => Promise<unknown>) => {
    try { await work(); toast.success(text.success); await refresh(); }
    catch (error) { toast.error(error instanceof Error ? error.message : text.error); await refresh(); }
  };
  if (!paged && !center) {
    if (list.isLoading) return <p>{text.load}</p>;
    if (list.error) return <p role="alert" className="text-destructive">{list.error.message}</p>;
    if (!list.data?.enabled) return <p>{text.disabled}</p>;
  }
  const orders = paged || (process && !returnsOnly && search) ? list.data?.orders || [] : (list.data?.orders || []).filter(order => matchesReturnSearch(search, order.orderNumber, order.siteName, order.sectionName, order.collectorName, order.creatorName));
  const showDetail = (!paged && !search) || orders.some(order => Number(order.id) === id);
  const detailPanel = <>
    {showDetail && id && detail.isLoading && <p>{text.load}</p>}
    {showDetail && detail.error && <p role="alert" className="text-destructive">{detail.error.message}</p>}
    {showDetail && detail.data && Number(detail.data.order.id) === id && <Card id={`work-operational-order-${detail.data.order.id}`}><CardHeader><CardTitle>{detail.data.order.orderNumber}</CardTitle></CardHeader><CardContent className="space-y-4">
      <p>{text.creator}: {detail.data.order.creatorName} · {text.collector}: {detail.data.order.collectorName}</p>
      <p>{text.reason}: {detail.data.order.reason}</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-lg border p-3 text-sm">
        <p>{text.totalCost}: {detail.data.cost.issued.toFixed(2)} {text.currency}</p><p>{text.returned}: {detail.data.cost.returned.toFixed(2)} {text.currency}</p><p className="font-semibold">{text.netCost}: {detail.data.cost.net.toFixed(2)} {text.currency}</p>
      </div>
      {detail.data.order.status === "cancelled" && <p role="status">{text.cancelled} · {text.cancelReason}: {detail.data.order.cancelReason}</p>}
      {process && !returnsOnly && canCancelOperationalIssue(user?.role) &&
        ["pending", "approved"].includes(detail.data.order.status) && !detail.data.deliveries.length &&
        detail.data.items.every(item => Number(item.issuedQuantity) === 0) &&
        (cancelReason === null
          ? <Button variant="destructive" disabled={approve.isPending} onClick={() => setCancelReason("")}>{text.cancelIssue}</Button>
          : <div className="space-y-2 rounded-md border border-destructive p-3">
              <label className="block">{text.cancelReason}
                <textarea className="block w-full rounded border p-2" required maxLength={500} disabled={cancel.isPending}
                  value={cancelReason} onChange={e => setCancelReason(e.target.value)} />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button variant="destructive" data-audit-action="cancel" data-audit-target="operational_issue" data-audit-id={id}
                  data-audit-reference={detail.data.order.orderNumber} disabled={cancel.isPending || !cancelReason.trim()}
                  onClick={() => void run(async () => {
                    await cancel.mutateAsync({ id: Number(id), revision: Number(detail.data!.order.revision), reason: cancelReason.trim() });
                    setCancelReason(null);
                  })}>{text.confirmCancel}</Button>
                <Button variant="outline" disabled={cancel.isPending} onClick={() => setCancelReason(null)}>{text.backFromCancel}</Button>
              </div>
            </div>)}
      {!returnsOnly && canProcess && cancelReason === null && detail.data.order.status === "pending" && <Button data-audit-action="approve" data-audit-target="operational_issue" data-audit-id={id} data-audit-reference={detail.data.order.orderNumber} disabled={approve.isPending} onClick={() => void run(() => approve.mutateAsync({ id: Number(id), revision: Number(detail.data!.order.revision) }))}>{text.approve}</Button>}
      {canSeeStock && stock.error && <p role="alert" className="text-destructive">{stock.error.message}</p>}
      {!returnsOnly && (detail.data.items.some(line => line.dispatchContext != null) ? <PreparedDispatchPanel key={id} order={detail.data.order} lines={detail.data.items} stocks={stock.data?.items}
        canProcess={canProcess && cancelReason === null} loading={stock.isFetching} procurementReady={Boolean(stock.data?.procurementReady)} dispatch={detail.data.dispatch || []} refresh={refresh} /> : detail.data.items.map(line => <OperationalStockPanel key={`${id}:${line.id}`} line={line} stock={stock.data?.items.find(item => item.itemId === Number(line.id))}
        showStock={canSeeStock} loading={stock.isFetching} procurementReady={Boolean(stock.data?.procurementReady)}
        approved={detail.data!.order.status === "approved"} canProcess={canProcess && cancelReason === null} orderId={Number(id)} refresh={refresh} />))}
      {returnsOnly && !detail.data.deliveries.length && <p className="text-sm text-muted-foreground">{language === "ar" ? "لا توجد سندات صرف لهذا الطلب لتسجيل مرتجع عليها." : language === "ur" ? "اس درخواست کی واپسی کے لیے کوئی اجرا رسید نہیں ہے۔" : "This request has no issue deliveries to return."}</p>}
      {detail.data.deliveries.map(delivery => <OperationalReturnPanel key={delivery.id} delivery={delivery} orderId={Number(id)} canProcess={canProcess} refresh={refresh} />)}
    </CardContent></Card>}
  </>;
  const pagination = paged && !invalidRange && Boolean(list.data?.enabled) && <nav aria-label={labels.page} className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">{labels.total}: {list.data?.total ?? orders.length} · {labels.page} {list.data?.page ?? page} {labels.of} {Math.max(1, Math.ceil((list.data?.total ?? orders.length) / OPERATIONAL_QUEUE_PAGE_SIZE))}</p>
      <div className="flex gap-2">
        <Button variant="outline" disabled={list.isFetching || (list.data?.page ?? page) <= 1} onClick={() => { setPage((list.data?.page ?? page) - 1); setFocusOrderId(undefined); }}>{labels.previous}</Button>
        <Button variant="outline" disabled={list.isFetching || (list.data?.page ?? page) * OPERATIONAL_QUEUE_PAGE_SIZE >= (list.data?.total ?? orders.length)} onClick={() => { setPage((list.data?.page ?? page) + 1); setFocusOrderId(undefined); }}>{labels.next}</Button>
      </div>
    </nav>;
  if(center){
    const focus=typeof window==="undefined"?0:Number(new URLSearchParams(window.location.search).get("orderId"));
    return center.present({source:"operational",loading:list.isLoading,fetching:list.isFetching,failed:!!list.error,
      refresh,limited:!paged&&orders.length>=500,
      lines:invalidRange||!list.data?.enabled?[]:orders.map(order=>operationalLine(order,()=>detailPanel,Number(order.id)===focus)),
      operational: paged ? {
        counts: list.data?.overviewCounts, total: list.data?.total ?? 0,
        filtered: filters.recipientId !== "all" || filters.datePreset !== "all",
        clear: () => changeFilters({ recipientId: "all", datePreset: "all", dateFrom: "", dateTo: "" }),
      } : undefined,
      controls:paged?<OperationalQueueFilters language={language} value={filters} recipients={list.data?.recipients || []} onChange={changeFilters}/>:undefined,
      extra:invalidRange?<p role="alert" className="text-destructive">{labels.invalidRange}</p>:list.data?.enabled===false?<p>{text.disabled}</p>:null,
      pagination});
  }
  return <div className="space-y-4" dir={dir}>
    {paged && <OperationalQueueFilters language={language} value={filters} recipients={list.data?.recipients || []} onChange={changeFilters} />}
    {paged && invalidRange && <p role="alert" className="text-destructive">{labels.invalidRange}</p>}
    {paged && list.isLoading && <p>{text.load}</p>}
    {paged && list.error && <p role="alert" className="text-destructive">{list.error.message}</p>}
    {paged && list.data?.enabled === false && <p>{text.disabled}</p>}
    <Button variant="outline" onClick={() => void refresh()}>{text.refresh}</Button>
    {returnsOnly && <p className="text-sm text-muted-foreground">{language === "ar" ? "اختر طلب صرف لاستعراض سنداته وتسجيل مرتجع من الكميات المصروفة فعليًا." : language === "ur" ? "اصل اجرا کی رسیدیں اور واپسی دیکھنے کے لیے درخواست منتخب کریں۔" : "Choose an issue request to view its deliveries and record an actual return."}</p>}
    {!invalidRange && !list.isLoading && !list.error && list.data?.enabled && !orders.length && <p className="text-muted-foreground">{text.empty}</p>}
    <div className="space-y-2">{(!invalidRange ? orders : []).map(order => <Fragment key={order.id}><Card>
      <CardContent className="py-3 flex flex-wrap justify-between items-center gap-3">
        <div><p className="font-semibold">{order.orderNumber}</p><p className="text-sm text-muted-foreground">{order.siteName} / {order.sectionName} · {text.collector}: {order.collectorName}</p>
          {process && <MaterialRequestMeta creatorName={order.creatorName} sentAt={order.createdAt} language={language} />}
        </div>
        <div className="flex gap-2 items-center"><Badge variant="outline">{text[order.status]}</Badge><Button data-audit-action="details" data-audit-target="operational_issue" data-audit-id={order.id} data-audit-reference={order.orderNumber} variant="outline" onClick={() => setId(order.id)}>{text.details}</Button></div>
      </CardContent>
    </Card>{paged && Number(order.id) === id && detailPanel}</Fragment>)}</div>
    {!paged && detailPanel}
    {pagination}
  </div>;
}

function OperationalReturnPanel({ delivery, orderId, canProcess, refresh }: { delivery: OperationalDelivery; orderId: number; canProcess: boolean; refresh(): Promise<void> }) {
  const { language } = useTranslation(); const text = operationalIssueText[language];
  const [quantity, setQuantity] = useState(1); const [reason, setReason] = useState("");
  const operation = useRef<{ value: string; key: string } | null>(null);
  const returned = trpc.operationalIssues.returnMaterial.useMutation();
  const remaining = Number(delivery.quantity) - Number(delivery.returnedQuantity);
  return <section className="rounded-lg border p-3 space-y-2 text-sm">
    <p className="font-medium">{text.delivery}: {delivery.deliveryNumber} · {delivery.lotCode}</p><p>{text.issued}: {delivery.quantity} · {text.returned}: {delivery.returnedQuantity}</p>
    {canProcess && remaining >= 1 && <div className="flex flex-wrap gap-2 items-end">
      <div><Label>{text.quantity}</Label><Input type="number" min={1} max={Math.floor(remaining)} step={1} value={quantity} onChange={e => setQuantity(Number(e.target.value))} /></div>
      <div className="flex-1"><Label>{text.returnReason}</Label><Input value={reason} onChange={e => setReason(e.target.value)} /></div>
      <Button variant="outline" disabled={returned.isPending || !reason.trim() || quantity < 1 || quantity > remaining || !Number.isInteger(quantity)} onClick={async () => {
        const body = { orderId, deliveryDocumentId: Number(delivery.deliveryDocumentId), quantity, reason };
        const value = JSON.stringify(body); if (!operation.current || operation.current.value !== value) operation.current = { value, key: crypto.randomUUID() };
        try { await returned.mutateAsync({ ...body, operationKey: operation.current.key }); toast.success(text.success); setReason(""); operation.current = null; await refresh(); }
        catch (error) { toast.error(error instanceof Error ? error.message : text.error); }
      }}>{text.returnAction}</Button>
    </div>}
  </section>;
}
