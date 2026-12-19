import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { setImmediate as tick } from "node:timers/promises";
import { createTRPCUntypedClient } from "@trpc/client";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import superjson from "superjson";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { interfaceTabs, uiHeader } from "../../shared/interface-timestamps";
import type { SystemUsageRecordInput } from "../../shared/system-usage";
import { attachSystemUsageTracking } from "../../client/src/lib/system-usage-tracker";
import { createReadTransport } from "../../client/src/lib/read-transport";
import {
  markGesture,
  noteChoice,
  controlTrace,
} from "../../client/src/lib/interface-timestamps";
import { createSystemUsageService } from "../services/system-usage/service";
import {
  interfacePages,
  interfacePage,
} from "../services/timestamp-audit/pages";
import { originatingEvent } from "../services/timestamp-audit/interface";
import { router } from "../_core/trpc";
import { warehouseRouter } from "../routers/inventory/warehouse.router";

const runtime = vi.hoisted(() => ({
  getDb: vi.fn(),
  execute: vi.fn(),
  updatePOItem: vi.fn(),
  createAuditLog: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: runtime.getDb }));
vi.mock("../_core/db", () => runtime);
const dialect = new MySqlDialect();
const actor = { id: 11, role: "owner", isActive: 1 };
type Entry = SystemUsageRecordInput["events"][number];
const row = (overrides: Partial<Entry> = {}): Entry => ({
  eventId: randomUUID(),
  kind: "interaction",
  path: "/scheduled-maintenance/warehouse-requests",
  trace: {
    action: "details",
    eventMs: 1800000000000,
    tab: "operational",
    target: "operational_issue",
    targetId: 54,
  },
  reference: "OPR-2026-000054",
  ...overrides,
});
const stored = () =>
  runtime.execute.mock.calls.map(([statement]) => {
    const { sql, params } = dialect.sqlToQuery(statement);
    const fields = /INSERT INTO timestamp_audit_events\s*\(([^)]+)\)/.exec(
      sql
    )![1]!;
    return Object.fromEntries(
      fields.split(",").map((key, i) => [key.trim(), params[i]])
    );
  });
function legacy(accepted = 1, person = actor) {
  const execute = vi.fn(async (s: SQL) => {
    const { sql } = dialect.sqlToQuery(s);
    if (sql.startsWith("SELECT id,role,isActive")) return [[person]];
    if (sql.startsWith("INSERT IGNORE INTO system_usage_events"))
      return [{ affectedRows: accepted }];
    throw Error("unexpected database operation");
  });
  const service = createSystemUsageService({
    getDb: async () => ({ execute }),
  });
  return {
    record: (...events: Entry[]) => service.record(actor, { events }),
    execute,
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  for (const name of [
    "SYSTEM_USAGE_TRACKING_ENABLED",
    "TIMESTAMP_AUDIT_UI_ENABLED",
    "TIMESTAMP_AUDIT_ENABLED",
  ])
    vi.stubEnv(name, "true");
  runtime.getDb.mockResolvedValue({ execute: runtime.execute });
  runtime.execute.mockResolvedValue([
    { affectedRows: 1, warningStatus: 0 },
    undefined,
  ]);
});
const cleanups: (() => void)[] = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  vi.useRealTimers();
  await tick();
  vi.unstubAllEnvs();
});
describe("UI signals in the isolated server", () => {
  it("accepts only a reviewed final search term and never writes it to the usage title", async () => {
    vi.stubEnv("VITE_TIMESTAMP_AUDIT_SEARCH_ENABLED", "true");
    const source = legacy();
    await source.record(row({ path: "/purchase-orders/new",
      trace: { action: "search", eventMs: 20, search: { field: "catalog", text: "  أسمنت  أبيض  " } }
    }));
    await tick();
    expect(stored()[0]).toMatchObject({actionCode:"ui.CreatePurchaseOrder.search",searchText:"أسمنت أبيض"});
    expect(JSON.stringify(source.execute.mock.calls.map(([s]) => dialect.sqlToQuery(s).params))).not.toContain("أسمنت");
  });
  it("keeps ordinary search metadata when disabled, sensitive, forged or on the wrong page", async () => {
    const candidate = (path: string, field: string, text: string, action: "search" | "button" = "search") =>
      row({path, trace:{eventMs:10, action, search:{field,text}}});
    vi.stubEnv("VITE_TIMESTAMP_AUDIT_SEARCH_ENABLED","false");
    await legacy().record(candidate("/tickets","tickets","old"));
    await tick();
    vi.stubEnv("VITE_TIMESTAMP_AUDIT_SEARCH_ENABLED","true");
    const items = [
      candidate("/inventory","orders","wrong"),
      candidate("/inventory","items","password test"),
      candidate("/tickets","tickets","test@example.org"),
      candidate("/inventory","items","0551234567"),
      candidate("/tickets","tickets","test","button"),
      candidate("/purchase-orders","orders","https://invalid.example"),
    ];
    await legacy(items.length).record(...items);
    await tick();
    expect(stored()).toHaveLength(1 + items.length);
    expect(stored().every(e=>!("searchText" in e))).toBe(true);
  });
  it("degrades gracefully on a server without the optional column", async () => {
    vi.stubEnv("VITE_TIMESTAMP_AUDIT_SEARCH_ENABLED","true");
    runtime.execute.mockRejectedValueOnce({code:"ER_BAD_FIELD_ERROR"});
    await legacy().record(row({path:"/tickets",trace:{action:"search",eventMs:100,
      search:{field:"tickets",text:"MT-2026-00924"}}}));
    await tick();
    const [first, fallback] = stored();
    expect(first?.searchText).toBe("MT-2026-00924");
    expect(fallback?.eventId).toBe(first?.eventId);
    expect(fallback).not.toHaveProperty("searchText");
  });
  it("links the authorized page in one batch with both actor and exact UI event identity", async () => {
    vi.stubEnv("VITE_TIMESTAMP_AUDIT_SEARCH_ENABLED","true");
    const uid=randomUUID(), other=randomUUID(), at="2026-12-18 18:51:00.000";
    const rows = Array.from({length:50},(_,i)=>({id:i+1, userId:11, source:"client",kind:"interaction",
      eventId:i===0?uid:i===1?other:randomUUID(),occurredAt:at, path:"/inventory", title:"Search"}));
    const execute=vi.fn(async (s:SQL)=>{
      const query=dialect.sqlToQuery(s);
      if(query.sql.startsWith("SELECT id,role")) return [[actor]];
      if(query.sql.startsWith("SELECT COUNT")) return [[{total:50}]];
      if(query.sql.includes("FROM system_usage_events")) return [rows];
      if(query.sql.includes("FROM timestamp_audit_events")) {
        expect(query.params).toContain(uid);
        expect(query.params).toContain("2026-11-18 18:51:02.000");
        return [[
          {userId:11,sessionTraceId:uid,actionCode:"ui.Inventory.search",matchedText:"طبلون"},
          {userId:12,sessionTraceId:uid,actionCode:"ui.Inventory.search",matchedText:"wrong user"},
          {userId:11,sessionTraceId:other,actionCode:"ui.Tickets.search",matchedText:"wrong page"},
        ]];
      }
      throw Error("unexpected read");
    });
    const svc=createSystemUsageService({getDb:async()=>({execute}),now:()=>Date.parse("2026-12-18T18:51:02Z")});
    const input={day:"2026-12-18",page:1,pageSize:50};
    await expect(svc.timeline({...actor,role:"warehouse"},input)).rejects.toMatchObject({code:"FORBIDDEN"});
    expect(execute).not.toHaveBeenCalled();
    const report=await svc.timeline(actor,input);
    expect(report.rows[0]?.searchText).toBe("طبلون");
    expect(report.rows.filter(x=>x.searchText)).toHaveLength(1);
    expect(execute).toHaveBeenCalledTimes(4);
  });

  it("matches current approved pages and tab codes, with no arbitrary paths", () => {
    const review = readFileSync("tools/timestamp-audit/coverage.txt", "utf8")
      .split(/\r?\n/)
      .map(line => line.split(" "));
    const pages = review.filter(
      ([, kind, , page]) =>
        kind === "page" && !["Login", "NotFound", "NfcRedirect"].includes(page!)
    );
    expect(Object.entries(interfacePages)).toEqual(
      pages.map(([, , path, page]) => [path, page])
    );
    for (const [, , path, page] of pages)
      expect(interfacePage(path!.replace(":id", "37"))?.code).toBe(page);
    for (const [, , file, value] of review.filter(([, k]) => k === "tab"))
      expect(interfaceTabs, file).toContain(value);
    for (const path of [
      "/tickets/42?private=true",
      "/login",
      "/tag/abc",
      "/purchase-orders/not-an-id",
      "/tickets/0",
      "/future",
    ])
      expect(interfacePage(path)).toBeUndefined();
  });
  it.each(["TIMESTAMP_AUDIT_ENABLED", "TIMESTAMP_AUDIT_UI_ENABLED"])(
    "keeps ordinary telemetry with %s absent",
    async name => {
      vi.stubEnv(name, undefined);
      const { record } = legacy();
      expect(await record(row())).toEqual({ enabled: true, accepted: 1 });
      await tick();
      expect(runtime.getDb).not.toHaveBeenCalled();
    }
  );
  it("records each device time and only the server-checked account and stable metadata", async () => {
    const a = row({ title: "private label" }),
      b = row({
        kind: "page",
        path: "/tickets/100",
        trace: { action: "page", eventMs: 1800000000531 },
      });
    const { record, execute } = legacy(2);
    expect((await record(a, b)).accepted).toBe(2);
    await vi.waitFor(() => expect(runtime.execute).toHaveBeenCalledTimes(2));
    expect(execute).toHaveBeenCalledTimes(2);
    expect(stored()[0]).toMatchObject({
      category: "activity",
      userId: 11,
      roleSnapshot: "owner",
      actionCode: "ui.WarehouseRequestsPage.details",
      sessionTraceId: a.eventId,
      tabCode: "operational",
      entityId: 54,
      referenceNumber: a.reference,
      eventAt: "2027-01-15 08:00:00.000",
    });
    expect(stored()[1]).toMatchObject({
      actionCode: "ui.TicketDetail.page",
      entityId: 100,
      referenceNumber: null,
      eventAt: "2027-01-15 08:00:00.531",
    });
    expect(JSON.stringify(stored())).not.toContain("private label");
  });
  it("does not persist arbitrary text, invalid event kinds or metadata for a different screen", async () => {
    const { record } = legacy(4);
    const invalid = {
      action: "search",
      eventMs: 1,
      query: "secret",
    } as Entry["trace"];
    await record(
      row({ trace: invalid }),
      row({ kind: "page" }),
      row({ path: "/inventory" }),
      row({ trace: undefined })
    );
    await tick();
    expect(runtime.execute).not.toHaveBeenCalled();
  });
  it("does not replay ignored batches or accept inactive and stale identities", async () => {
    await legacy(0).record(row());
    await legacy(1).record(row(), row());
    await legacy(1, { ...actor, isActive: 0 }).record(row());
    await legacy(1, { ...actor, role: "warehouse" }).record(row());
    await tick();
    expect(runtime.execute).not.toHaveBeenCalled();
  });
  it("never treats an interaction as a posted transaction, and matches its immediate warehouse call", async () => {
    const a = row({
      path: "/inventory",
      trace: { action: "button", eventMs: 1800000000123 },
    });
    await legacy().record(a);
    const api = router({ warehouse: warehouseRouter });
    const client = api.createCaller({
      user: actor,
      req: { headers: { [uiHeader]: a.eventId } },
      res: {},
    } as unknown as Parameters<typeof api.createCaller>[0]);
    await expect(
      client.warehouse.confirmDeliveryToWarehouse({ itemId: 95 })
    ).resolves.toEqual({ success: true });
    await vi.waitFor(() => expect(runtime.execute).toHaveBeenCalledTimes(2));
    const rows = stored();
    const ui = rows.find(row => row.category === "activity");
    const rpc = rows.find(row => row.category === "transaction");
    expect(ui).toMatchObject({
      category: "activity",
      sessionTraceId: a.eventId,
      entityId: null,
    });
    expect(rpc).toMatchObject({
      category: "transaction",
      sessionTraceId: a.eventId,
      entityId: 95,
      outcome: "success",
    });
    expect(ui?.eventId).not.toBe(rpc?.eventId);
    expect(runtime.updatePOItem).toHaveBeenCalledOnce();
  });
  it("accepts only the corresponding bounded, well-formed batch slot", () => {
    const a = randomUUID(),
      b = randomUUID();
    const headers = { [uiHeader]: [a, "-", b].join(",") };
    expect(originatingEvent(headers, 0)).toBe(a);
    expect(originatingEvent(headers, 2)).toBe(b);
    for (const index of [-1, 1, 3, 20])
      expect(originatingEvent(headers, index)).toBeUndefined();
    for (const key of [
      a + ",secret",
      a + " ",
      Array(21).fill(a).join(","),
      "1234",
    ])
      expect(originatingEvent({ [uiHeader]: key }, 0)).toBeUndefined();
  });
});
function browser(timestamps = true, searchTextEnabled = false) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-15T07:00:00Z"));
  const surface = () => {
    const handlers = new Map<string, (event: unknown) => void>();
    return {
      addEventListener: (name: string, fn: (event: unknown) => void) =>
        handlers.set(name, fn),
      removeEventListener: (name: string) => handlers.delete(name),
      fire: (
        name: string,
        target: unknown,
        isTrusted = true,
        commit?: () => void
      ) => {
        const event = { target, isTrusted, eventPhase: 1 };
        handlers.get(name)?.(event);
        commit?.();
        event.eventPhase = 0;
      },
    };
  };
  const doc = {
    ...surface(),
    visibilityState: "visible",
    activeElement: null as unknown,
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
  };
  const win = {
    ...surface(),
    navigator: { onLine: true },
    setTimeout,
    clearTimeout,
  };
  const sent: Entry[][] = [];
  const tracker = attachSystemUsageTracking({
    timestamps, searchTextEnabled,
    document: doc as unknown as Document,
    window: win as unknown as Window,
    initialPath: "/inventory?ignored=secret",
    uuid: randomUUID,
    captions: {
      page: () => "Inventory",
      search: "Search",
      dialog: "Dialog",
      filter: "Filter",
      button: "Click",
    },
    send: async input => {
      sent.push(input.events);
      return { enabled: true };
    },
  });
  cleanups.push(tracker.stop);
  return { doc, tracker, sent, rows: () => sent.flat() };
}
function control(attrs: Record<string, string>, tag = "BUTTON") {
  const element = {
    tagName: tag,
    textContent: "Details",
    getAttribute: (name: string) => attrs[name] ?? null,
    hasAttribute: (name: string) => Object.hasOwn(attrs, name),
    type: attrs.type ?? "button",
    matches: () => tag === "BUTTON",
    closest: (selector: string): unknown =>
      selector.startsWith("button,") ||
      (selector.startsWith('[role="option"]') &&
        ["combobox", "option"].includes(attrs.role!)) ||
      (selector.startsWith("tr[") && tag === "TR") ||
      (selector === '[role="tab"]' && attrs.role === "tab") ||
      (selector === "[data-audit-filter]" && attrs.filter)
        ? element
        : null,
    get value() {
      throw Error("field values must never be read");
    },
  };
  return element;
}
describe("browser events and transport", () => {
  it("uses the reviewed control label and stable action for icon-only buttons", async () => {
    const f=browser();
    const b=control({title:"Delete order","data-audit-action":"requestDelete"});
    b.textContent="";
    f.doc.fire("click", b);
    await vi.advanceTimersByTimeAsync(520);
    expect(f.rows()[1]).toMatchObject({title:"Click: Delete order",trace:{action:"requestDelete"}});
  });
  it("reads the settled allowlisted search exactly once, ignoring intermediate input", async () => {
    const f=browser(true,true);
    const c=control({type:"search","data-audit-search":"items"},"INPUT");
    const get=vi.fn(()=>"أسمنت أبيض");
    Object.defineProperty(c,"value",{get});
    f.doc.fire("input",c);
    await vi.advanceTimersByTimeAsync(200);
    f.doc.fire("input",c);
    await vi.advanceTimersByTimeAsync(650);
    expect(get).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(600);
    expect(get).toHaveBeenCalledTimes(1);
    expect(f.rows().filter(x=>x.trace?.search).map(x=>x.trace?.search)).toEqual([{field:"items",text:"أسمنت أبيض"}]);
  });
  it("does not access unapproved controls or a marked field when switched off",async()=>{
    for (const enabled of [true,false]) {
      const f=browser(true,enabled);
      const c=control({type:"text","data-audit-search":enabled?"tickets":"items"},"INPUT");
      const get=vi.fn(()=>"private");
      Object.defineProperty(c,"value",{get});
      f.doc.fire("input",c);
      await vi.advanceTimersByTimeAsync(1300);
      expect(get).not.toHaveBeenCalled();
      f.tracker.stop();
    }
  });

  it("is opt-in and ignores synthetic activity", async () => {
    const b = browser(false);
    b.doc.fire("click", control({}), false);
    await vi.advanceTimersByTimeAsync(510);
    expect(b.rows()).toHaveLength(0);
    b.doc.fire("click", control({}));
    await vi.advanceTimersByTimeAsync(510);
    expect(b.rows().map(r => r.kind)).toEqual(["page", "interaction"]);
    expect(b.rows().some(r => "trace" in r)).toBe(false);
  });
  it("distinguishes two inline detail targets and closing with independent times in one batch", async () => {
    const f = browser();
    const at = Date.now();
    for (const id of ["1", "2"]) {
      f.doc.fire(
        "click",
        control({
          "data-audit-action": "details",
          "data-audit-target": "catalog_item",
          "data-audit-id": id,
        })
      );
      await vi.advanceTimersByTimeAsync(71);
    }
    f.doc.fire(
      "click",
      control({
        "data-audit-action": "details",
        "data-audit-target": "catalog_item",
        "data-audit-id": "2",
        "aria-expanded": "true",
      })
    );
    await vi.advanceTimersByTimeAsync(500);
    expect(f.sent).toHaveLength(1);
    expect(
      f.rows().map(r => [r.trace?.action, r.trace?.targetId, r.trace?.eventMs])
    ).toEqual([
      ["page", undefined, at],
      ["details", 1, at],
      ["details", 2, at + 71],
      ["collapse", 2, at + 142],
    ]);
    expect(JSON.stringify(f.sent)).not.toContain("secret");
  });
  it("captures delayed searches at the interaction time, keeps filter types separate, never reads values", async () => {
    const f = browser(),
      at = Date.now();
    f.doc.fire("input", control({ type: "search" }, "INPUT"));
    await vi.advanceTimersByTimeAsync(1300);
    f.doc.fire("change", control({ filter: "yes" }, "SELECT"));
    f.doc.fire("change", control({ type: "checkbox" }, "INPUT"));
    await vi.advanceTimersByTimeAsync(520);
    expect(f.rows().map(r => r.trace?.action)).toEqual([
      "page",
      "search",
      "filter",
      "controlChange",
    ]);
    expect(f.rows()[1]?.trace?.eventMs).toBe(at);
    f.doc.fire("input", control({ type: "password" }, "INPUT"));
    f.doc.fire("input", control({ type: "search" }, "INPUT"));
    f.tracker.navigate("/tickets");
    await vi.advanceTimersByTimeAsync(1500);
    expect(f.rows().filter(r => r.trace?.action === "search")).toHaveLength(1);
  });
  it("records a committed custom choice only during a trusted event and omits the displayed recipient", async () => {
    const f = browser();
    const field = control({ role: "combobox" });
    field.textContent = "private recipient";
    f.doc.fire("click", field);
    noteChoice("filter");
    const option = control({ role: "option" }, "DIV");
    f.doc.fire("pointerup", option, false, () => noteChoice("filter"));
    f.doc.fire("pointerup", option, true, () => {
      noteChoice("filter");
      noteChoice("filter");
    });
    await vi.advanceTimersByTimeAsync(550);
    expect(f.rows().map(row => row.trace?.action)).toEqual([
      "page",
      "button",
      "filter",
    ]);
    expect(JSON.stringify(f.sent)).not.toContain("private recipient");
  });
  it("matches the keyboard action on the current work row and discards a deferred choice", async () => {
    const f = browser();
    f.tracker.navigate("/your-work");
    const row = control(
      {
        "data-audit-target": "work_item",
        "data-audit-action": "details",
        "data-audit-reference": "MT-2026-00880",
      },
      "TR"
    );
    f.doc.fire("keydown", row);
    noteChoice("row");
    f.doc.fire("keydown", row, true, () => noteChoice("row"));
    await vi.advanceTimersByTimeAsync(550);
    expect(f.rows()).toHaveLength(2);
    expect(f.rows()[1]).toMatchObject({
      trace: { action: "details", target: "work_item" },
      reference: "MT-2026-00880",
    });
  });
  it("associates a tab click or keyboard change with the stable tab code", async () => {
    const f = browser();
    const a = control({
      role: "tab",
      "data-audit-tab": "operations",
      "aria-selected": "true",
    });
    const b = control({
      role: "tab",
      "data-audit-tab": "documents",
      "aria-selected": "true",
    });
    f.doc.activeElement = a;
    f.doc.fire("click", a);
    f.doc.fire("keydown", a);
    f.doc.activeElement = b;
    await vi.advanceTimersByTimeAsync(600);
    expect(
      f
        .rows()
        .filter(r => r.trace?.action === "tab")
        .map(r => r.trace?.tab)
    ).toEqual(["operations", "documents"]);
  });
  it.each(["preview", "download", "print"])(
    "marks %s as a document interaction with a bounded ID",
    action => {
      const el = control({
        "data-audit-action": action,
        "data-audit-target": "document",
        "data-audit-id": "12",
      });
      expect(
        controlTrace(el as unknown as Element, {} as Document, 22)
      ).toMatchObject({ action, target: "document", targetId: 12 });
    }
  );
  it("drops cross-account, offline and hidden pending signals", async () => {
    const f = browser();
    f.doc.fire("click", control({}));
    f.doc.visibilityState = "hidden";
    f.doc.fire("visibilitychange", null);
    await vi.advanceTimersByTimeAsync(500);
    f.doc.visibilityState = "visible";
    f.doc.fire("click", control({}));
    f.tracker.stop();
    await vi.advanceTimersByTimeAsync(500);
    expect(f.rows()).toHaveLength(0);
  });
  it("separates one gesture per mutation in a real tRPC batch without modifying requests or automatic reads", async () => {
    const calls: Headers[] = [];
    const fetcher: typeof fetch = async (input, init) => {
      const url = new URL(String(input));
      calls.push(new Headers(init?.headers));
      const result = { result: { data: superjson.serialize("ok") } };
      return new Response(
        JSON.stringify(
          url.pathname
            .split("/")
            .pop()!
            .split(",")
            .map(() => result)
        ),
        { headers: { "content-type": "application/json" } }
      );
    };
    const client = createTRPCUntypedClient({
      links: [createReadTransport("https://fixture.test/trpc", fetcher)],
    });
    const a = randomUUID(),
      b = randomUUID(),
      owner = Symbol();
    const mark = (key: string) =>
      markGesture(owner, key, { setTimeout } as unknown as Window, () => true);
    mark(a);
    const first = client.mutation("warehouse.confirmDeliveryToWarehouse");
    const internal = client.mutation("systemUsage.record");
    mark(b);
    await Promise.all([
      first,
      internal,
      client.mutation("operationalIssues.approve"),
    ]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.get(uiHeader)).toBe([a, "-", b].join(","));
    await client.query("inventory.list");
    await client.mutation("operationalIssues.approve");
    expect(calls).toHaveLength(3);
    expect(
      calls.slice(1).filter(headers => headers.has(uiHeader))
    ).toHaveLength(0);
  });
});

it("retains the interaction but drops a cross-family or mismatched operational reference", async () => {
  const { record } = legacy(5);
  const ticket = {
    path: "/tickets",
    trace: {
      action: "details",
      target: "ticket",
      targetId: 27,
      eventMs: 1800000000000,
    },
  } as const;
  const events = [
    row({ reference: "PR-2026-000054" }),
    row({ reference: "OPR-2026-000055" }),
    row({ ...ticket, reference: "OPR-2026-000027" }),
    row({ ...ticket, reference: "MT-2026-00880-01" }),
    row(),
  ];
  expect((await record(...events)).accepted).toBe(events.length);
  await vi.waitFor(() =>
    expect(runtime.execute).toHaveBeenCalledTimes(events.length)
  );
  expect(stored().map(x => x.referenceNumber)).toEqual([
    null,
    null,
    null,
    "MT-2026-00880-01",
    "OPR-2026-000054",
  ]);
});
