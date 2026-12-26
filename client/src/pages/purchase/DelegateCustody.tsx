import { useState } from "react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../../server/routers";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { CUSTODY_START, custodyScope } from "@shared/delegate-custody";
import {
  Archive,
  CheckCircle2,
  Download,
  Printer,
  ZoomIn,
  ZoomOut,
  FileText,
  Paperclip,
  ReceiptText,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";

type Api = inferRouterOutputs<AppRouter>["delegateCustody"];
type Invoice = Api["candidates"]["invoices"][number];
type Target = { kind: "invoice" | "return_notice"; sourceId: number; receiptId: number; title: string };
type Upload = Pick<Target, "kind" | "sourceId"> & { uploadId: string };
const amount = (value: string | number | null) =>
  value == null
    ? "—"
    : Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const tabs = [
  { id: "prepare", name: "إعداد كشف تصفية", icon: ReceiptText },
  { id: "review", name: "تحتاج مراجعة", icon: TriangleAlert },
  { id: "returns", name: "المرتجعات", icon: RotateCcw },
  { id: "archive", name: "أرشيف الكشوف", icon: Archive },
] as const;
type Tab = (typeof tabs)[number]["id"];
const options = { retry: false, refetchOnWindowFocus: false, staleTime: 0, gcTime: 0 } as const;
const box = "rounded-xl border border-border bg-card p-4";
const key = (p: Pick<Target, "kind" | "sourceId">) => p.kind + "-" + p.sourceId;
function targets(i: Invoice): Target[] {
  const receiptId = i.header.id;
  const photos: Target[] = i.previousStatement
    ? []
    : [{ kind: "invoice", sourceId: receiptId, receiptId, title: "فاتورة " + i.header.invoiceNumber }];
  for (const c of i.credits)
    photos.push({
      kind: "return_notice",
      sourceId: c.returnId,
      receiptId,
      title: "إشعار المرتجع " + c.returnNumber + " للفاتورة " + c.invoiceNumber,
    });
  return photos;
}
function recipient(r: Invoice["details"][number]["recipients"]) {
  return (
    r.label ||
    r.people.map(p => p.name + " (" + p.quantity + " " + (p.unit ?? "") + ")").join("، ") +
      (r.incomplete ? " • بيانات جزئية" : "")
  );
}
function Credits({ invoice: i }: { invoice: Invoice }) {
  return i.credits.map(c => (
    <div key={c.returnId} className="flex flex-wrap justify-between gap-2 text-rose-700 dark:text-rose-300">
      <span>
        مرتجع <bdi>{c.returnNumber}</bdi> · فاتورة <bdi>{c.invoiceNumber}</bdi>{" "}
        {c.previousStatement && (
          <>
            · كشف <bdi>{c.previousStatement}</bdi>
          </>
        )}
      </span>
      <b dir="ltr">{amount(c.amountHalalas / 100)}</b>
    </div>
  ));
}
function InvoiceInfo({ invoice: i }: { invoice: Invoice }) {
  const h = i.header;
  return (
    <div className="min-w-0 flex-1 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <b>
          فاتورة <bdi>{h.invoiceNumber || "—"}</bdi>
        </b>
        <span>{h.vendorName}</span>
        <span
          className={
            i.problems.length
              ? "text-amber-700"
              : i.previousStatement
                ? "text-blue-600"
                : "text-emerald-700"
          }
        >
          {i.problems.length
            ? "تحتاج مراجعة"
            : i.previousStatement
              ? "تمت تصفيتها • " + i.previousStatement
              : "متاحة للتصفية"}
        </span>
        <strong className="ms-auto">{amount(h.grandTotal)} ريال</strong>
      </div>
      <p className="text-xs text-muted-foreground">
        <bdi>{h.invoiceDate}</bdi> · <bdi>{h.receiptNumber}</bdi> · {i.owner?.name || "لم يُحدّد المندوب"} ·{" "}
        {i.details.length} بند
      </p>
      {i.problems.map((p, index) => (
        <p key={index} className="text-amber-700">
          {p.lineId && i.details.find(l => l.id === p.lineId)?.itemName}{" "}
          {p.returnId && (
            <>
              مرتجع <bdi>{p.returnNumber || p.returnId}</bdi>
            </>
          )}{" "}
          {p.message}
        </p>
      ))}
      <Credits invoice={i} />
      <details>
        <summary className="cursor-pointer text-primary">الأصناف ومراكز التكلفة</summary>
        <p className="my-2 text-xs">
          {h.vatUnregistered ? "مورد غير مسجل ضريبيًا" : `الرقم الضريبي ${h.vendorTaxNumber || "—"}`} · قبل الضريبة {amount(h.subtotal)} · الضريبة{" "}
          {amount(h.taxAmount)}
        </p>
        {i.details.map(l => (
          <div key={l.id} className="grid gap-1 border-t py-2 text-xs md:grid-cols-3">
            <span>
              {l.itemName} · {Number(l.receivedQuantity)} {l.purchaseUnit}
            </span>
            <span>
              {l.sectionName} · {amount(l.lineTotal)} ريال
            </span>
            <span>
              مقدم الطلب {l.requester || "—"} · المستلم {recipient(l.recipients)}
            </span>
          </div>
        ))}
        <div className="flex flex-wrap gap-3 font-semibold">
          {i.costCenters.map(c => (
            <span key={c.sectionId}>
              {c.name} {amount(c.grossHalalas / 100)} ريال
            </span>
          ))}
        </div>
      </details>
    </div>
  );
}
function PhotoLink({ id, title }: { id: number; title: string }) {
  const path = "/api/delegate-custody/attachments/" + id;
  const [zoom, setZoom] = useState(1);
  const [failed, setFailed] = useState(false);
  return (
    <Dialog
      onOpenChange={() => {
        setZoom(1);
        setFailed(false);
      }}
    >
      <DialogTrigger className="text-primary underline">عرض الصورة</DialogTrigger>
      <DialogContent dir="rtl" className="sm:max-w-4xl" aria-describedby={undefined}>
        <DialogTitle className="pe-9 break-words">{title}</DialogTitle>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={zoom >= 4 || failed}
            onClick={() => setZoom(z => z + 0.5)}
          >
            <ZoomIn />
            تكبير
          </Button>
          <span dir="ltr">{zoom * 100}%</span>
          <Button
            size="sm"
            variant="outline"
            disabled={zoom <= 1 || failed}
            onClick={() => setZoom(z => z - 0.5)}
          >
            <ZoomOut />
            تصغير
          </Button>
          <Button size="sm" asChild>
            <a href={path + "?download=1"} download>
              <Download />
              تنزيل الصورة
            </a>
          </Button>
        </div>
        <div className="max-h-[68vh] min-w-0 overflow-auto rounded-lg bg-muted">
          {failed ? (
            <p role="alert" className="p-4">
              تعذّر عرض الصورة. أعد فتحها للتحقق من توفرها وصلاحية الوصول.
            </p>
          ) : (
            <img
              src={path}
              alt={title}
              className="block max-w-none"
              style={{ width: zoom * 100 + "%" }}
              onError={() => setFailed(true)}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
export function CustodyExport({ id }: { id: number }) {
  const [mode, setMode] = useState("both");
  const path = "/api/delegate-custody/statements/" + id + "/pdf?mode=" + mode;
  return (
    <div className="flex flex-wrap items-center gap-2 border-t pt-3">
      <label className="flex flex-wrap items-center gap-2">
        محتوى الملف
        <select
          className="h-9 rounded-md border bg-background px-2"
          value={mode}
          onChange={e => setMode(e.target.value)}
        >
          <option value="summary">الكشف المختصر</option>
          <option value="detail">الملحق التفصيلي</option>
          <option value="both">الكشف والملحق معًا</option>
        </select>
      </label>
      <Button variant="outline" asChild>
        <a href={path} target="_blank" rel="noreferrer">
          <Printer />
          فتح للطباعة
        </a>
      </Button>
      <Button asChild>
        <a href={path + "&download=1"} download>
          <Download />
          تنزيل PDF
        </a>
      </Button>
    </div>
  );
}
function Issued({ id, back }: { id: number; back: () => void }) {
  const q = trpc.delegateCustody.detail.useQuery(id, options);
  const s = q.data?.statement;
  const refunds = q.data?.refunds.map(r => (
    <div key={r.attachmentId} className="flex flex-wrap justify-between gap-2 text-rose-700">
      <span>
        مرتجع {r.returnNumber} · فاتورة {r.invoiceNumber} · كشف <bdi>{r.statementCode}</bdi>
      </span>
      <b dir="ltr">{amount(r.deductionAmount)}</b>
      <PhotoLink
        id={r.attachmentId}
        title={"إشعار المرتجع " + r.returnNumber + " · فاتورة " + r.invoiceNumber}
      />
    </div>
  ));
  return (
    <div className="space-y-3">
      <Button variant="outline" onClick={back}>
        العودة إلى الأرشيف
      </Button>
      {q.error ? (
        <p role="alert">{q.error.message}</p>
      ) : q.isFetching || !s || !q.data ? (
        <p>جاري تحميل الكشف…</p>
      ) : (
        <>
          <section className={box + " space-y-2"}>
            <h2 className="text-lg font-bold">
              كشف تصفية عهدة المصروفات · <bdi>{s.statementCode}</bdi>
            </h2>
            <p>
              {s.delegateName} · <bdi>{s.statementDate}</bdi> · إعداد {s.preparedByName}
            </p>
            <p>
              قبل الضريبة {amount(s.subtotal)} · الضريبة {amount(s.taxAmount)} · الإجمالي{" "}
              {amount(s.grandTotal)} · المرتجعات <bdi>{amount(s.returnsTotal)}</bdi>
            </p>
            <b className="text-primary">الصافي {amount(s.netTotal)} ريال</b>
            <p>{s.notes}</p>
            <CustodyExport id={s.id} />
          </section>
          {q.data.invoices.map(i => (
            <article key={i.id} className={box + " space-y-2"}>
              <div className="flex flex-wrap justify-between gap-2">
                <b>
                  فاتورة {i.invoiceNumber} · {i.vendorName} · {amount(i.grandTotal)} ريال
                </b>
                <PhotoLink id={i.attachmentId} title={"فاتورة " + i.invoiceNumber + " · " + i.vendorName} />
              </div>
              <p className="text-muted-foreground">
                {i.vendorTaxNumber === null ? "مورد غير مسجل ضريبيًا" : `الرقم الضريبي ${i.vendorTaxNumber}`} · {i.invoiceDate} · {i.receiptNumber}
              </p>
              {i.lines.map((l, n) => (
                <div key={n} className="grid gap-2 border-t py-2 md:grid-cols-3">
                  <span>
                    {l.itemName} · {Number(l.receivedQuantity)} {l.purchaseUnit}
                  </span>
                  <span>
                    {l.sectionName} · ضريبة {amount(l.taxAmount)} · الإجمالي {amount(l.lineTotal)}
                  </span>
                  <span>
                    مقدم الطلب {l.requesterName || "—"} · المستلم {recipient(l.recipients)}
                  </span>
                </div>
              ))}
              {refunds?.filter((_, n) => q.data!.refunds[n].originalInvoiceId === i.id)}
            </article>
          ))}
          {refunds?.filter((_, n) => q.data!.refunds[n].statementCode !== s.statementCode)}
        </>
      )}
    </div>
  );
}
export default function DelegateCustody() {
  const { authenticatedUser: user } = useAuth();
  const scope = custodyScope(user?.role);
  if (!user || !("custodyCenterEnabled" in user) || user.custodyCenterEnabled !== true || scope === "none")
    return null;
  return (
    <Center
      key={user.id + "-" + user.role}
      own={scope === "own"}
      editor={scope === "issue"}
      name={user.name || ""}
    />
  );
}
function Center({ own, editor, name }: { own: boolean; editor: boolean; name: string }) {
  const [tab, setTab] = useState<Tab>(own ? "archive" : "prepare");
  const [delegate, setDelegate] = useState("");
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [opened, setOpened] = useState<number>();
  const [selected, setSelected] = useState<Invoice[]>([]);
  const [uploads, setUploads] = useState<Record<string, Upload>>({});
  const [sending, setSending] = useState(false);
  const [notes, setNotes] = useState("");
  const [preview, setPreview] = useState(false);
  const [token, setToken] = useState("");
  const [notice, setNotice] = useState("");
  function removeSelection(i: Invoice) {
    setSelected(old => old.filter(x => x !== i));
    setUploads(old => {
      const remaining = { ...old };
      for (const target of targets(i)) delete remaining[key(target)];
      return remaining;
    });
    setNotice("");
  }
  const archive = tab === "archive";
  const preparing = tab === "prepare" && editor;
  const delegateId = Number(delegate) || undefined;
  const valid = (!from || from >= CUSTODY_START) && (!until || until >= (from || CUSTODY_START));
  const input = { delegateId, from: from || undefined, until: until || undefined, page, search };
  const people = trpc.delegateCustody.delegates.useQuery(undefined, { ...options, enabled: !own });
  const list = trpc.delegateCustody.candidates.useQuery(
    { ...input, mode: tab === "archive" ? "prepare" : tab },
    { ...options, enabled: !archive && valid && (tab !== "prepare" || !!delegateId) }
  );
  const issued = trpc.delegateCustody.archive.useQuery(input, {
    ...options,
    enabled: archive && valid && !opened,
  });
  const late = trpc.delegateCustody.late.useQuery(delegateId || 0, {
    ...options,
    enabled: preparing && !!delegateId,
  });
  const issue = trpc.delegateCustody.issue.useMutation({ retry: false });
  const utils = trpc.useUtils();
  const locked = sending || issue.isPending;
  const pending = [...selected, ...(late.data ?? [])].flatMap(targets).find(p => !uploads[key(p)]);
  const ready =
    selected.length > 0 && !pending && !!late.data && !late.error && !late.isFetching && !locked;
  const gross = selected.reduce((s, i) => s + Math.round(Number(i.header.grandTotal) * 100), 0);
  const deductions = [...selected, ...(late.data ?? [])]
    .flatMap(i => i.credits)
    .reduce((s, c) => s + c.amountHalalas, 0);
  const current = archive ? issued : list;
  function clear() {
    setSelected([]);
    setUploads({});
    setNotes("");
    setPreview(false);
    setToken("");
    setNotice("");
  }
  function switchTab(t: Tab) {
    if (t === tab) return;
    if (selected.length && !window.confirm("هل تريد ترك الكشف وإلغاء الاختيار الحالي؟")) return;
    clear();
    setPage(0);
    setTab(t);
    setOpened(undefined);
    setDelegate("");
    setSearch("");
    setFrom("");
    setUntil("");
  }
  async function upload(p: Target, file: File) {
    if (locked || !delegateId) return;
    setNotice("");
    if (file.size > 16 * 1024 * 1024) {
      setNotice("الحد الأعلى للصورة 16 ميجابايت.");
      return;
    }
    const body = new FormData();
    body.append("file", file);
    body.append("delegateId", String(delegateId));
    body.append("kind", p.kind);
    body.append("receiptId", String(p.receiptId));
    body.append("sourceId", String(p.sourceId));
    setSending(true);
    try {
      const res = await fetch("/api/delegate-custody/upload", {
        method: "POST",
        headers: { "X-Custody-Upload": "1" },
        body,
        credentials: "same-origin",
      });
      const reply = await res.json();
      if (!res.ok || !reply.uploadId) {
        setNotice(reply.error || "لم يتم قبول الصورة.");
        return;
      }
      setUploads(old => ({
        ...old,
        [key(p)]: { kind: p.kind, sourceId: p.sourceId, uploadId: reply.uploadId },
      }));
    } catch {
      setNotice("تعذر رفع الصورة. أعد المحاولة.");
    } finally {
      setSending(false);
    }
  }
  async function submit() {
    if (!ready || !preview || !delegateId || !token) return;
    setNotice("");
    try {
      const docs = [...selected, ...(late.data ?? [])].flatMap(targets);
      const versions: Record<string, string> = {};
      for (const i of [...selected, ...(late.data ?? [])]) {
        versions[i.header.id] = i.version;
        for (const c of i.credits) versions["return-" + c.returnId] = c.version;
      }
      const saved = await issue.mutateAsync({
        idempotencyKey: token,
        delegateId,
        receiptIds: selected.map(i => i.header.id),
        versions,
        lateReceiptIds: (late.data ?? []).map(i => i.header.id),
        photos: docs.map(p => uploads[key(p)]),
        notes,
      });
      clear();
      setTab("archive");
      setOpened(saved.id);
      setSearch("");
      setPage(0);
      setFrom("");
      setUntil("");
      toast.success("تم إصدار الكشف " + saved.statementCode);
      void utils.delegateCustody.invalidate();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "تعذّر الإصدار.");
    }
  }
  return (
    <main dir="rtl" className="mx-auto max-w-6xl space-y-4 text-sm print:hidden">
      <header>
        <h1 className="text-xl font-bold">مركز تصفية العهد</h1>
        <p className="mt-1 text-muted-foreground">
          {own
            ? "كشوف العهد الصادرة باسمك"
            : "تشمل التصفية فواتير الموردين المؤرخة من 1 يناير 2027 بعد تأكيد استلامها."}
        </p>
      </header>
      <Tabs value={tab} dir="rtl" onValueChange={v => switchTab(v as Tab)}>
        {!own && (
          <TabsList
            className="grid h-auto w-full grid-cols-2 gap-1 md:grid-cols-4"
            aria-label="أقسام تصفية العهد"
          >
            {tabs.map(t => (
              <TabsTrigger
                key={t.id}
                value={t.id}
                disabled={locked}
                className="min-h-10 data-[state=active]:text-primary"
              >
                <t.icon size={16} />
                {t.id === "prepare" && !editor ? "الفواتير المتاحة" : t.name}
              </TabsTrigger>
            ))}
          </TabsList>
        )}
        <TabsContent value={tab} className="space-y-4">
          {opened ? (
            <Issued id={opened} back={() => setOpened(undefined)} />
          ) : (
            <>
              {!preview && (
                <fieldset
                  disabled={locked}
                  className={box + " grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4"}
                >
                  {!own && (
                    <label>
                      صاحب العهدة
                      <select
                        className="mt-1 block h-10 w-full rounded-md border bg-background px-2"
                        value={delegate}
                        disabled={!!selected.length}
                        onChange={e => {
                          clear();
                          setDelegate(e.target.value);
                          setPage(0);
                        }}
                      >
                        <option value="">{tab === "prepare" ? "اختر المندوب" : "كل المناديب"}</option>
                        {people.data?.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    {archive ? "تاريخ الكشف من" : "تاريخ الفاتورة من"}
                    <Input
                      type="date"
                      min={CUSTODY_START}
                      value={from}
                      onChange={e => {
                        setPage(0);
                        setFrom(e.target.value);
                      }}
                    />
                  </label>
                  <label>
                    إلى
                    <Input
                      type="date"
                      min={from || CUSTODY_START}
                      value={until}
                      onChange={e => {
                        setPage(0);
                        setUntil(e.target.value);
                      }}
                    />
                  </label>
                  <label>
                    بحث
                    <Input
                      type="search"
                      value={search}
                      maxLength={100}
                      placeholder={archive ? "رقم الكشف" : "رقم الفاتورة أو السند"}
                      onChange={e => {
                        setPage(0);
                        setSearch(e.target.value);
                      }}
                    />
                  </label>
                </fieldset>
              )}
              {!!notice && (
                <p role="alert" className="text-destructive">
                  {notice}
                </p>
              )}
              {!own && people.error && <p role="alert">{people.error.message}</p>}
              {preparing && delegateId && (
                <section className={box + " space-y-3 border-primary/30"}>
                  <h2 className="font-bold">
                    {preview ? "مراجعة الكشف قبل الإصدار" : "الفواتير المختارة"} ·{" "}
                    {people.data?.find(p => p.id === delegateId)?.name} · {selected.length} / 18
                  </h2>
                  {late.error ? (
                    <p role="alert">
                      {late.error.message}{" "}
                      <Button variant="outline" onClick={() => void late.refetch()}>
                        إعادة الفحص
                      </Button>
                    </p>
                  ) : late.isFetching ? (
                    <p>جاري فحص المرتجعات السابقة…</p>
                  ) : (
                    late.data?.map(i => <Credits key={i.header.id} invoice={i} />)
                  )}
                  {selected.map(i => (
                    <div
                      key={i.header.id}
                      className="flex flex-wrap items-start justify-between gap-3 border-t pt-3"
                    >
                      <InvoiceInfo invoice={i} />
                      {targets(i).every(t => uploads[key(t)]) && (
                        <span className="flex gap-1 text-emerald-700">
                          <CheckCircle2 size={16} />
                          اكتملت المرفقات
                        </span>
                      )}
                      {!preview && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={locked}
                          onClick={() => removeSelection(i)}
                        >
                          إزالة
                        </Button>
                      )}
                    </div>
                  ))}
                  {pending && (
                    <div className="rounded-lg bg-muted p-3">
                      <label className="flex flex-wrap items-center gap-3">
                        <Paperclip size={16} />
                        {sending ? "جاري رفع الصورة…" : "ارفع صورة " + pending.title}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={locked || !!late.error}
                          className="max-w-full"
                          onChange={e => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (file) void upload(pending, file);
                          }}
                        />
                      </label>
                      <p className="mt-2 text-xs">
                        يتاح اختيار الفاتورة التالية بعد قبول جميع الصور المطلوبة.
                      </p>
                    </div>
                  )}
                  {selected.length > 0 && (
                    <>
                      <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-lg bg-primary/5 p-3">
                        <span>الفواتير {amount(gross / 100)}</span>
                        <span>
                          المرتجعات <bdi>{amount(deductions / 100)}</bdi>
                        </span>
                        <strong className="text-primary">
                          الصافي {amount((gross + deductions) / 100)} ريال
                        </strong>
                      </div>
                      <label className="block">
                        ملاحظات
                        <Input
                          value={notes}
                          maxLength={10000}
                          disabled={preview || locked}
                          onChange={e => setNotes(e.target.value)}
                        />
                      </label>
                      {preview ? (
                        <div className="flex flex-wrap items-center gap-3">
                          <span>إعداد {name} · سيُحفظ الكشف نهائيًا عند الإصدار.</span>
                          <Button
                            variant="outline"
                            disabled={locked}
                            onClick={() => {
                              setPreview(false);
                              setNotice("");
                            }}
                          >
                            العودة للتعديل
                          </Button>
                          <Button disabled={!ready} onClick={submit}>
                            {issue.isPending ? "جاري الإصدار…" : "تأكيد إصدار الكشف"}
                          </Button>
                        </div>
                      ) : (
                        <Button
                          disabled={!ready}
                          onClick={() => {
                            setToken(crypto.randomUUID());
                            setPreview(true);
                            setNotice("");
                          }}
                        >
                          مراجعة الكشف
                        </Button>
                      )}
                    </>
                  )}
                </section>
              )}
              {!preview &&
                (!valid ? (
                  <p role="alert">راجع ترتيب التاريخين. يبدأ النطاق في 1 يناير 2027.</p>
                ) : tab === "prepare" && !delegateId ? (
                  <p className={box}>اختر صاحب العهدة لعرض فواتيره المتاحة.</p>
                ) : current.error ? (
                  <p role="alert">
                    {current.error.message}{" "}
                    <Button variant="outline" onClick={() => void current.refetch()}>
                      إعادة المحاولة
                    </Button>
                  </p>
                ) : current.isFetching ? (
                  <p role="status">جاري تحميل البيانات…</p>
                ) : (
                  <>
                    {archive
                      ? issued.data?.statements.map(s => (
                          <button
                            key={s.id}
                            className={
                              box +
                              " flex w-full flex-wrap items-center justify-between gap-3 text-start hover:border-primary"
                            }
                            onClick={() => setOpened(s.id)}
                          >
                            <b className="flex items-center gap-2 text-primary">
                              <FileText size={16} />
                              <bdi>{s.statementCode}</bdi>
                            </b>
                            <span>{s.delegateName}</span>
                            <bdi>{s.statementDate}</bdi>
                            <span>
                              {s.invoiceCount} فاتورة · {s.returnCount} مرتجع
                            </span>
                            <strong>{amount(s.netTotal)} ريال</strong>
                            <span>استعراض</span>
                          </button>
                        ))
                      : list.data?.invoices.map(i => {
                          const chosen = selected.some(s => s.header.id === i.header.id);
                          return (
                            <article
                              key={i.header.id}
                              className={box + " flex flex-wrap items-start gap-4"}
                            >
                              <InvoiceInfo invoice={i} />
                              {preparing && (
                                <Button
                                  size="sm"
                                  disabled={
                                    locked ||
                                    chosen ||
                                    !!pending ||
                                    selected.length >= 18 ||
                                    !late.data ||
                                    !!late.error ||
                                    late.isFetching
                                  }
                                  onClick={() => setSelected(prev => [...prev, i])}
                                >
                                  {chosen ? "تم الاختيار" : "اختيار الفاتورة"}
                                </Button>
                              )}
                            </article>
                          );
                        })}
                    {(archive ? !issued.data?.statements.length : !list.data?.invoices.length) && (
                      <p className={box}>
                        {current.data?.more
                          ? "لا توجد نتائج مطابقة ضمن سندات هذه الصفحة. تابع إلى الصفحة التالية."
                          : "لا توجد نتائج مطابقة في هذه الصفحة."}
                      </p>
                    )}
                    {(page > 0 || current.data?.more) && (
                      <div className="flex items-center justify-center gap-3">
                        <Button
                          variant="outline"
                          disabled={!page || locked}
                          onClick={() => setPage(page - 1)}
                        >
                          السابق
                        </Button>
                        <span>
                          {archive ? "صفحة" : "صفحة السندات"} {page + 1}
                        </span>
                        <Button
                          variant="outline"
                          disabled={!current.data?.more || locked}
                          onClick={() => setPage(page + 1)}
                        >
                          التالي
                        </Button>
                      </div>
                    )}
                  </>
                ))}
            </>
          )}
        </TabsContent>
      </Tabs>
    </main>
  );
}
