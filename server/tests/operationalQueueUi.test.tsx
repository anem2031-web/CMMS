import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OPERATIONAL_QUEUE_PAGE_SIZE } from "../../shared/operational-queue";
import { operationalIssueText } from "../../client/src/i18n/operationalIssues";
import { operationalQueueText } from "../../client/src/pages/operational-issues/OperationalQueueFilters";

const f = vi.hoisted(() => ({
  language: "ar" as "ar" | "en" | "ur", role: "warehouse", total: 47,
  cells: [] as any[], cursor: 0, effects: [] as Array<() => void>,
  buttons: [] as any[], selects: [] as any[], inputs: [] as any[], combos: [] as any[], cards: [] as any[],
  queries: [] as Array<{ name: string; input: any; options: any }>,
  error: null as null | { message: string }, refetch: vi.fn(), approve: vi.fn(),
  holdFocusPage: false, details: new Map<number, any>(),
  recipients: [{ id: 30, name: "Zaid" }, { id: 10, name: "Ahmed" }, { id: 20, name: "Majid" }],
}));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: (initial: any) => {
    const index = f.cursor++;
    if (!(index in f.cells)) f.cells[index] = typeof initial === "function" ? initial() : initial;
    return [f.cells[index], (value: any) => { f.cells[index] = typeof value === "function" ? value(f.cells[index]) : value; }];
  },
  useRef: (initial: any) => {
    const index = f.cursor++;
    if (!(index in f.cells)) f.cells[index] = { current: initial };
    return f.cells[index];
  },
  useEffect: (effect: () => void, deps?: any[]) => {
    const index = f.cursor++;
    const previous = f.cells[index];
    if (!previous || !deps || deps.some((value, position) => !Object.is(value, previous.deps?.[position]))) f.effects.push(effect);
    f.cells[index] = { deps };
  },
}));
vi.mock("react/jsx-runtime", async original => {
  const runtime = await original<typeof import("react/jsx-runtime")>();
  const capture = (type: any, props: any) => { if (type === "select") f.selects.push(props); };
  return { ...runtime,
    jsx: (type: any, props: any, key: any) => { capture(type, props); return runtime.jsx(type, props, key); },
    jsxs: (type: any, props: any, key: any) => { capture(type, props); return runtime.jsxs(type, props, key); },
  };
});
vi.mock("react/jsx-dev-runtime", async original => {
  const runtime = await original<typeof import("react/jsx-dev-runtime")>();
  return { ...runtime, jsxDEV: (type: any, props: any, ...rest: any[]) => {
    if (type === "select") f.selects.push(props);
    return (runtime.jsxDEV as any)(type, props, ...rest);
  } };
});
vi.mock("../../client/src/_core/hooks/useAuth", () => ({ useAuth: () => ({
  authenticatedUser: { id: 4, role: f.role, isActive: 1 }, user: { id: 4, role: f.role, isActive: 1 },
}) }));
vi.mock("../../client/src/contexts/LanguageContext", () => ({ useTranslation: () => ({ language: f.language, dir: f.language === "en" ? "ltr" : "rtl" }) }));
vi.mock("../../client/src/components/ui/button", () => ({ Button: ({ children, variant, ...props }: any) => {
  f.buttons.push({ children, variant, ...props }); return <button {...props}>{children}</button>;
} }));
vi.mock("../../client/src/components/ui/input", () => ({ Input: (props: any) => { f.inputs.push(props); return <input {...props}/>; } }));
vi.mock("../../client/src/components/ui/label", () => ({ Label: (props: any) => <label {...props}/> }));
vi.mock("../../client/src/components/ui/badge", () => ({ Badge: ({ children }: any) => <span>{children}</span> }));
vi.mock("../../client/src/components/ui/card", () => ({
  Card: (props: any) => { f.cards.push(props); return <article {...props}/>; },
  CardContent: (props: any) => <div {...props}/>, CardHeader: (props: any) => <header {...props}/>, CardTitle: (props: any) => <h3 {...props}/>,
}));
vi.mock("../../client/src/components/tickets/TechnicianCombobox", () => ({ TechnicianCombobox: (props: any) => {
  f.combos.push(props); return <div role="combobox" data-search-placeholder={props.searchPlaceholder}>{props.options.map((option: any) => <span key={option.value}>{option.label}</span>)}</div>;
} }));
vi.mock("../../client/src/pages/operational-issues/OperationalStockPanel", () => ({ OperationalStockPanel: () => <div>UNCHANGED-STOCK-PANEL</div> }));
vi.mock("../../client/src/pages/operational-issues/PreparedDispatchPanel", () => ({ PreparedDispatchPanel: () => <div>UNCHANGED-DISPATCH-PANEL</div> }));
vi.mock("../../client/src/lib/trpc", () => {
  const order = (id: number) => ({ id, orderNumber: `OPR-${id}`, collectorName: `Recipient ${id}`, creatorName: "Creator", siteName: "Site", sectionName: "Section", createdAt: "2026-12-14 21:30:00", status: "pending", revision: 7, reason: `DETAIL-${id}` });
  const proxy = (path = ""): any => new Proxy(() => {}, { get: (_, property) => {
    if (property === "useMutation") return () => ({ isPending: false, mutateAsync: path === "operationalIssues.approve" ? f.approve : vi.fn() });
    if (property === "useQuery") return (input: any, options: any) => {
      f.queries.push({ name: path, input, options });
      const result = { isLoading: false, isFetching: false, error: null as any, data: undefined as any, refetch: f.refetch };
      if (options?.enabled === false) return result;
      if (path === "operationalIssues.list") {
        if (f.error) return { ...result, error: f.error };
        const paged = input?.page != null;
        const page = paged && input.focusOrderId && !f.holdFocusPage
          ? Math.floor((f.total - input.focusOrderId) / OPERATIONAL_QUEUE_PAGE_SIZE) + 1 : input?.page || 1;
        const size = paged ? OPERATIONAL_QUEUE_PAGE_SIZE : 3;
        const start = f.total - (paged ? (page - 1) * OPERATIONAL_QUEUE_PAGE_SIZE : 0);
        result.data = { enabled: true, orders: Array.from({ length: Math.max(0, Math.min(size, start)) }, (_, index) => order(start - index)), ...(paged ? { total: f.total, page, recipients: f.recipients } : {}) };
      } else if (path === "operationalIssues.detail") {
        if (!f.details.has(input.id)) f.details.set(input.id, { order: order(input.id), items: [], deliveries: [], cost: { issued: 0, returned: 0, net: 0 } });
        result.data = f.details.get(input.id);
      } else if (path === "operationalIssues.availability") result.data = { items: [], procurementReady: false };
      return result;
    };
    return proxy(path ? `${path}.${String(property)}` : String(property));
  } });
  return { trpc: proxy() };
});
import { OperationalIssueQueue } from "../../client/src/pages/operational-issues/OperationalIssueQueue";
import OperationalWarehouseRequests from "../../client/src/pages/operational-issues/OperationalWarehouseRequests";

const content = (value: any): string => Array.isArray(value) ? value.map(content).join("") : React.isValidElement(value) ? content((value.props as any).children) : value == null ? "" : String(value);
const render = (element = <OperationalIssueQueue process queueView/>) => {
  f.cursor = 0; f.buttons = []; f.selects = []; f.inputs = []; f.combos = []; f.cards = []; f.effects = []; f.queries = [];
  return renderToStaticMarkup(element);
};
const listQuery = () => f.queries.find(query => query.name === "operationalIssues.list")!;
const button = (text: string) => f.buttons.find(button => content(button.children) === text)!;
const preset = () => f.selects.find(select => select.id === "operational-date-filter")!;
const changePreset = (value: string) => preset().onChange({ target: { value } });
const flushEffects = () => { const effects = f.effects.splice(0); for (const effect of effects) effect(); };
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-14T21:30:00Z"));
  f.language = "ar"; f.role = "warehouse"; f.total = 47; f.cells = []; f.error = null; f.holdFocusPage = false; f.details.clear();
  vi.clearAllMocks(); f.approve.mockResolvedValue({}); f.refetch.mockResolvedValue({});
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("operational warehouse queue view", () => {
  it("requests server pages of 20 and uses the server total while navigating to the final partial page", () => {
    let html = render();
    expect(listQuery().input).toMatchObject({ page: 1, search: "" });
    expect(f.cards).toHaveLength(20); expect(html).toContain("OPR-47"); expect(html).not.toContain("OPR-27");
    expect(html).toContain("47"); expect(html).toContain("الصفحة 1 من 3"); expect(button("السابق").disabled).toBe(true);
    button("التالي").onClick(); html = render();
    expect(listQuery().input.page).toBe(2); expect(f.cards).toHaveLength(20); expect(html).toContain("OPR-27"); expect(html).not.toContain("OPR-47");
    button("التالي").onClick(); html = render();
    expect(listQuery().input.page).toBe(3); expect(f.cards).toHaveLength(7); expect(html).toContain("OPR-1"); expect(button("التالي").disabled).toBe(true);
    button("السابق").onClick(); render(); expect(listQuery().input.page).toBe(2);
  });

  it("renders the selected details immediately between their summary card and the following card", () => {
    render(); button(operationalIssueText.ar.details).onClick();
    const html = render();
    expect(html).toContain('id="work-operational-order-47"');
    expect(html.indexOf("DETAIL-47")).toBeGreaterThan(html.indexOf("OPR-47"));
    expect(html.indexOf("DETAIL-47")).toBeLessThan(html.indexOf("OPR-46"));
    expect(html.match(/id="work-operational-order-/g)).toHaveLength(1);
    expect(f.queries.find(query => query.name === "operationalIssues.detail")).toMatchObject({ input: { id: 47 }, options: { enabled: true } });
  });

  it("retries the your-work focus when its page arrives after the unchanged cached detail", () => {
    const target = { scrollIntoView: vi.fn(), setAttribute: vi.fn(), focus: vi.fn(), classList: { add: vi.fn() } };
    const lookup = vi.fn((id: string) => id === "work-operational-line-50" && f.cards.some(card => card.id === "work-operational-order-5") ? target : null);
    vi.stubGlobal("window", { location: { search: "?source=operational&orderId=5&workLine=50" } });
    vi.stubGlobal("document", { getElementById: lookup });
    f.holdFocusPage = true;
    render(); flushEffects();
    render(); const cachedDetail = f.details.get(5); flushEffects();
    expect(listQuery().input).toMatchObject({ page: 1, focusOrderId: 5 });
    expect(target.focus).not.toHaveBeenCalled(); expect(lookup).toHaveBeenCalledWith("work-operational-line-50");
    f.holdFocusPage = false;
    const html = render(); expect(f.details.get(5)).toBe(cachedDetail); flushEffects();
    expect(html).toContain("الصفحة 3 من 3"); expect(html).toContain('id="work-operational-order-5"');
    expect(target.scrollIntoView).toHaveBeenCalledOnce(); expect(target.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(target.classList.add).toHaveBeenCalledWith("ring-2", "ring-primary", "ring-offset-2");
    render(); flushEffects(); expect(target.focus).toHaveBeenCalledOnce();
  });

  it.each(["ar", "en", "ur"] as const)("translates filters and navigation and preserves the %s direction", language => {
    f.language = language;
    const html = render(); const labels = operationalQueueText[language];
    expect(html).toContain(`dir="${language === "en" ? "ltr" : "rtl"}"`);
    for (const label of [labels.recipient, labels.date, labels.today, labels.yesterday, labels.custom, labels.previous, labels.next]) expect(html).toContain(label);
    expect(f.combos[0]).toMatchObject({ searchPlaceholder: labels.searchRecipients, emptyText: labels.noRecipients });
    expect(f.combos[0].options.map((option: any) => option.label)).toEqual([labels.allRecipients, "Ahmed", "Majid", "Zaid"]);
  });

  it("combines a searchable recipient selection with Riyadh today/yesterday/custom dates and resets the page", () => {
    render(); button("التالي").onClick(); render(); expect(listQuery().input.page).toBe(2);
    f.combos[0].onValueChange("20"); render();
    expect(listQuery().input).toMatchObject({ page: 1, recipientId: 20 });
    button("التالي").onClick(); render(); changePreset("today"); render();
    expect(listQuery().input).toMatchObject({ page: 1, recipientId: 20, dateFrom: "2026-12-15", dateTo: "2026-12-15" });
    changePreset("yesterday"); render();
    expect(listQuery().input).toMatchObject({ dateFrom: "2026-12-14", dateTo: "2026-12-14" });
    changePreset("custom"); render();
    f.inputs.find(input => input.id === "operational-date-from").onChange({ target: { value: "2026-12-01" } }); render();
    f.inputs.find(input => input.id === "operational-date-to").onChange({ target: { value: "2026-12-15" } }); render();
    expect(listQuery().input).toMatchObject({ page: 1, recipientId: 20, dateFrom: "2026-12-01", dateTo: "2026-12-15" });
    expect(f.inputs.filter(input => input.type === "date").every(input => input.dir === "ltr")).toBe(true);
    f.combos[0].onValueChange("all"); render(); changePreset("all"); render();
    expect(listQuery().input.recipientId).toBeUndefined(); expect(listQuery().input.dateFrom).toBeUndefined(); expect(listQuery().input.dateTo).toBeUndefined();
  });

  it("stops an invalid custom range without hiding its correction controls", () => {
    render(); changePreset("custom"); render();
    f.inputs.find(input => input.id === "operational-date-from").onChange({ target: { value: "2026-12-15" } }); render();
    f.inputs.find(input => input.id === "operational-date-to").onChange({ target: { value: "2026-12-01" } });
    const html = render();
    expect(listQuery().options.enabled).toBe(false); expect(html).toContain(operationalQueueText.ar.invalidRange);
    expect(f.inputs.filter(input => input.type === "date")).toHaveLength(2); expect(f.cards).toHaveLength(0);
  });

  it.each([{ process: true }, { process: true, returnsOnly: true, queueView: true }, { queueView: true }])("keeps legacy or returns-only invocation %j unpaginated with no new filter", props => {
    let html = render(<OperationalIssueQueue {...props}/>);
    expect(listQuery().input).toBeUndefined(); expect(f.cards).toHaveLength(3); expect(f.combos).toHaveLength(0); expect(preset()).toBeUndefined();
    expect(html).not.toContain('aria-label="الصفحة"');
    button(operationalIssueText.ar.details).onClick(); html = render(<OperationalIssueQueue {...props}/>);
    expect(html.indexOf("DETAIL-47")).toBeGreaterThan(html.indexOf("OPR-45"));
    if (props.returnsOnly) {
      expect(f.queries.find(query => query.name === "operationalIssues.availability")!.options.enabled).toBe(false);
      expect(f.buttons.some(row => content(row.children) === operationalIssueText.ar.approve)).toBe(false);
    }
  });

  it("retains visible filter and refresh controls after a list error", () => {
    f.error = { message: "Queue temporarily unavailable" };
    const html = render();
    expect(html).toContain('role="alert"'); expect(html).toContain(f.error.message); expect(html).not.toContain(operationalIssueText.ar.empty);
    expect(f.combos).toHaveLength(1); expect(preset()).toBeDefined(); expect(button(operationalIssueText.ar.refresh)).toBeDefined();
  });

  it("opts in only through the warehouse wrapper property", () => {
    render(<OperationalWarehouseRequests queueView/>); expect(listQuery().input.page).toBe(1); expect(f.combos).toHaveLength(1);
    f.cells = []; render(<OperationalWarehouseRequests/>); expect(listQuery().input).toBeUndefined(); expect(f.combos).toHaveLength(0);
  });

  it.each(["owner","admin","senior_management","warehouse","observer"])("limits cancellation to eligible orders and roles in operations (%s)", role => {
    f.role = role;
    render(); button(operationalIssueText.ar.details).onClick(); render();
    const detail = f.details.get(47);
    const allowed = ["owner","admin","senior_management"].includes(role);
    for (const status of ["pending","approved","completed","cancelled"]) {
      detail.order.status = status;
      render();
      expect(!!button(operationalIssueText.ar.cancelIssue)).toBe(allowed && ["pending","approved"].includes(status));
    }
    detail.order.status = "approved";
    detail.items = [{ id:1, issuedQuantity:1 }];
    render(); expect(button(operationalIssueText.ar.cancelIssue)).toBeUndefined();
    detail.items = [];
    render(<OperationalIssueQueue/>); expect(button(operationalIssueText.ar.cancelIssue)).toBeUndefined();
    render(<OperationalIssueQueue process returnsOnly/>); expect(button(operationalIssueText.ar.cancelIssue)).toBeUndefined();
  });
  it("keeps the original warehouse approval identity and revision payload", async () => {
    render(); button(operationalIssueText.ar.details).onClick(); render();
    button(operationalIssueText.ar.approve).onClick();
    expect(f.approve).toHaveBeenCalledOnce(); expect(f.approve).toHaveBeenCalledWith({ id: 47, revision: 7 });
    await Promise.resolve(); await Promise.resolve();
    expect(f.refetch).toHaveBeenCalled();
  });
});
