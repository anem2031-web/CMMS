import { createRequire } from "node:module";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { operationalDateRange, operationalQueueInputSchema } from "../../shared/operational-queue";
import { readOperationalQueue } from "../services/operational-issues/queue-read";
import { OperationalIssueService } from "../services/operational-issues/service";
import { createOperationalIssuesRouter } from "../routers/operational-issues/router";
import { router } from "../routers/_shared/procedures";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
const warehouse = { id: 20, role: "warehouse", isActive: 1 };
const manager = { id: 10, role: "maintenance_manager", isActive: 1 };
const disposables: Array<() => void> = [];
afterEach(() => { while (disposables.length) disposables.pop()!(); });

/** Execute the real reader's parameterized SQL in a disposable database.
 * No application pool, environment, network or business writer is loaded. */
function fixture(prepared = true) {
  const memory = new DatabaseSync(":memory:");
  disposables.push(() => memory.close());
  memory.exec(`
    CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT,role TEXT,isActive INTEGER);
    CREATE TABLE sites(id INTEGER PRIMARY KEY,name TEXT);
    CREATE TABLE sections(id INTEGER PRIMARY KEY,siteId INTEGER,name TEXT);
    CREATE TABLE operational_issue_orders(
      id INTEGER PRIMARY KEY,orderNumber TEXT,createdById INTEGER,collectorId INTEGER,
      siteId INTEGER,sectionId INTEGER,reason TEXT,status TEXT,revision INTEGER,createdAt TEXT);
    CREATE TABLE operational_issue_items(
      id INTEGER PRIMARY KEY,orderId INTEGER,catalogItemId INTEGER,itemName TEXT,unit TEXT,
      quantity NUMERIC${prepared ? ",dispatchContext TEXT" : ""});
    CREATE TABLE operational_issue_deliveries(id INTEGER PRIMARY KEY,orderItemId INTEGER,deliveryDocumentId INTEGER);
    CREATE TABLE delivery_documents(id INTEGER PRIMARY KEY,deliveredToId INTEGER,deliveredToName TEXT);
    INSERT INTO users VALUES (10,'Creator A','maintenance_manager',1),(11,'Creator B','maintenance_manager',1),
      (20,'Warehouse','warehouse',1),(101,'Zaid','technician',1),(102,'Ali','technician',0),
      (201,'Planned A','technician',1),(202,'Planned B','technician',1),(301,'Actual recipient','technician',1);
    INSERT INTO sites VALUES (1,'Main site');
    INSERT INTO sections VALUES (2,1,'Main section');
  `);
  // SQLite's JSON_EXTRACT already returns an unquoted SQL scalar.
  memory.function("JSON_UNQUOTE", (value: any) => value);
  const queries: Array<{ sql: string; params: any[] }> = [];
  const dialect = new MySqlDialect();
  const db = { execute: async (statement: any) => {
    const raw = typeof statement === "string" ? { sql: statement, params: [] } : dialect.sqlToQuery(statement);
    queries.push(raw);
    if (!/^\s*(SELECT|WITH)\b/i.test(raw.sql)) throw Error("Queue reader attempted a write: " + raw.sql);
    if (raw.sql.includes("information_schema.COLUMNS")) return [prepared ? [{ COLUMN_NAME: "dispatchContext" }] : [], []];
    const params = raw.params.map((value: any) => value instanceof Date ? value.toISOString().slice(0, 19).replace("T", " ") : value);
    return [memory.prepare(raw.sql).all(...params), []];
  } };
  let lineId = 0, documentId = 0;
  const order = (id: number, extra: Partial<{ createdById: number; collectorId: number; createdAt: string; reason: string }> = {}, context?: { id: number; name: string } | null) => {
    const data = { createdById: 10, collectorId: 101, createdAt: "2026-12-15 06:00:00", reason: "Routine issue", ...extra };
    memory.prepare("INSERT INTO operational_issue_orders VALUES (?,?,?,?,?,?,?,?,?,?)").run(id, `OPR-${id}`, data.createdById, data.collectorId, 1, 2, data.reason, "approved", 0, data.createdAt);
    return line(id, context);
  };
  const line = (orderId: number, context?: { id: number; name: string } | null, name = "Required item") => {
    const id = ++lineId;
    const json = context ? JSON.stringify({ version: 1, warehouseId: 1, warehouseName: "Main", siteId: 1, siteName: "Main site", sectionId: 2, sectionName: "Main section", collectorId: context.id, collectorName: context.name, source: "inventory" }) : null;
    memory.prepare(`INSERT INTO operational_issue_items VALUES (?,?,?,?,?,?${prepared ? ",?" : ""})`).run(...[id, orderId, 50, name, "piece", 1, ...(prepared ? [json] : [])]);
    return id;
  };
  const delivery = (itemId: number, recipient: { id: number; name: string }) => {
    const id = ++documentId;
    memory.prepare("INSERT INTO delivery_documents VALUES (?,?,?)").run(id, recipient.id, recipient.name);
    memory.prepare("INSERT INTO operational_issue_deliveries VALUES (?,?,?)").run(id, itemId, id);
  };
  const read = (input: { page: number; search?: string; recipientId?: number; dateFrom?: string; dateTo?: string; focusOrderId?: number } = { page: 1 }, actor = warehouse) => readOperationalQueue(db, actor, input);
  return { db, memory, queries, order, line, delivery, read };
}

describe("Operational warehouse queue: server-side filters and twenty-order pages", () => {
  it("counts only scoped orders and filters by status before paging in either order",async()=>{
    const f=fixture();
    for(let id=1;id<=45;id++) f.order(id,{createdById:id===2?11:10});
    f.memory.exec("UPDATE operational_issue_orders SET status='pending' WHERE id<=3");
    const input={overview:true,page:1,status:"approved" as const,oldest:true};
    const page=await readOperationalQueue(f.db,manager,input);
    expect(page.overviewCounts).toEqual({pending:2,approved:42});
    expect(page.orders.map(o=>o.id)).toEqual(Array.from({length:20},(_,i)=>i+4));
    expect((await readOperationalQueue(f.db,warehouse,{...input,focusOrderId:45})).page).toBe(3);
    expect((await readOperationalQueue(f.db,warehouse,{...input,status:"pending"})).orders.map(o=>o.id)).toEqual([1,2,3]);
  });
  it("returns twenty orders per page in the existing newest-ID order and clamps the last page", async () => {
    const f = fixture();
    for (let id = 1; id <= 48; id++) f.order(id);
    const first = await f.read(), second = await f.read({ page: 2 }), last = await f.read({ page: 99 });
    expect(first.total).toBe(48); expect(first.page).toBe(1);
    expect(first.orders.map(row => Number(row.id))).toEqual(Array.from({ length: 20 }, (_, n) => 48 - n));
    expect(second.orders.map(row => Number(row.id))).toEqual(Array.from({ length: 20 }, (_, n) => 28 - n));
    expect(last.page).toBe(3); expect(last.orders.map(row => Number(row.id))).toEqual([8,7,6,5,4,3,2,1]);
  });

  it("filters before pagination and can find an old recipient beyond the former 500-row cap", async () => {
    const f = fixture(); f.order(1, { collectorId: 101 });
    for (let id = 2; id <= 525; id++) f.order(id, { collectorId: 102 });
    const result = await f.read({ page: 1, recipientId: 101 });
    expect(result.total).toBe(1); expect(result.orders.map(row => Number(row.id))).toEqual([1]);
    // Inactive historical receivers remain usable in a read-only filter.
    expect(result.recipients).toEqual(expect.arrayContaining([{ id: 101, name: "Zaid" }, { id: 102, name: "Ali" }]));
  });

  it("uses each line's actual recipient, falls back to its requested recipient, and counts an order only once", async () => {
    const f = fixture();
    const issued = f.order(1, {}, { id: 201, name: "Planned A" });
    f.delivery(issued, { id: 301, name: "Actual recipient" });
    f.delivery(issued, { id: 301, name: "Actual recipient" });
    f.line(1, { id: 202, name: "Planned B" });
    f.order(2);
    const actual = await f.read({ page: 1, recipientId: 301 });
    expect(actual.total).toBe(1); expect(actual.orders.map(row => Number(row.id))).toEqual([1]);
    expect((await f.read({ page: 1, recipientId: 202 })).orders.map(row => Number(row.id))).toEqual([1]);
    expect((await f.read({ page: 1, recipientId: 201 })).total).toBe(0);
    expect((await f.read({ page: 1, recipientId: 101 })).orders.map(row => Number(row.id))).toEqual([2]);
    expect(actual.recipients).toHaveLength(3);
    expect(actual.recipients.map(row => Number(row.id)).sort((a,b) => a-b)).toEqual([101,202,301]);
  });

  it("keeps creator scope on orders, counts, recipient choices and focused links, with no cross-request scope cache", async () => {
    const f = fixture(); f.order(1); f.order(2, { createdById: 11, collectorId: 102 });
    const own = await f.read({ page: 1, focusOrderId: 2 }, manager);
    expect(own.total).toBe(1); expect(own.orders.map(row => Number(row.id))).toEqual([1]);
    expect(own.recipients).toEqual([{ id: 101, name: "Zaid" }]);
    const other = await f.read({ page: 1 }, { ...manager, id: 11 });
    expect(other.total).toBe(1); expect(other.orders.map(row => Number(row.id))).toEqual([2]);
    expect(other.recipients).toEqual([{ id: 102, name: "Ali" }]);
    expect((await f.read()).total).toBe(2);
  });

  it("locates an older direct-linked order on its real page without bypassing filters", async () => {
    const f = fixture(); for (let id = 1; id <= 525; id++) f.order(id);
    const focused = await f.read({ page: 1, focusOrderId: 4 });
    expect(focused.page).toBe(27); expect(focused.orders.map(row => Number(row.id))).toContain(4);
    expect((await f.read({ page: 1, focusOrderId: 4, recipientId: 102 })).total).toBe(0);
  });

  it("treats custom dates as inclusive Riyadh calendar days, including the exact next-day boundary", async () => {
    const f = fixture();
    f.order(1, { createdAt: "2026-12-14 20:59:59" });
    f.order(2, { createdAt: "2026-12-14 21:00:00" });
    f.order(3, { createdAt: "2026-12-15 20:59:59.999" });
    f.order(4, { createdAt: "2026-12-15 21:00:00" });
    const result = await f.read({ page: 1, dateFrom: "2026-12-15", dateTo: "2026-12-15" });
    expect(result.orders.map(row => Number(row.id))).toEqual([3,2]); expect(result.total).toBe(2);
    expect((await f.read({ page: 1, dateFrom: "2026-12-14", dateTo: "2026-12-15" })).total).toBe(3);
  });

  it("combines literal item search, recipient and date filters rather than filtering just the current page", async () => {
    const f = fixture();
    f.order(1); f.line(1, null, "75%_A material");
    f.order(2, { collectorId: 102 }); f.line(2, null, "75%_A material");
    f.order(3); f.line(3, null, "75XXA material");
    f.order(4, { createdAt: "2026-12-13 06:00:00" }); f.line(4, null, "75%_A material");
    const result = await f.read({ page: 1, search: "75%_A", recipientId: 101, dateFrom: "2026-12-15", dateTo: "2026-12-15" });
    expect(result.orders.map(row => Number(row.id))).toEqual([1]); expect(result.total).toBe(1);
  });

  it("supports legacy installations without the optional dispatchContext column", async () => {
    const f = fixture(false); const issued = f.order(1); f.delivery(issued, { id: 301, name: "Actual recipient" }); f.order(2, { collectorId: 102 });
    expect((await f.read({ page: 1, recipientId: 301 })).orders.map(row => Number(row.id))).toEqual([1]);
    expect((await f.read({ page: 1, recipientId: 101 })).total).toBe(0);
    expect(f.queries.filter(query => !query.sql.includes("information_schema")).every(query => !query.sql.includes("dispatchContext"))).toBe(true);
  });

  it("keeps query count bounded as the queue grows and performs reads only", async () => {
    const f = fixture(); f.order(1); await f.read(); const first = f.queries.length;
    f.queries.length = 0; for (let id = 2; id <= 525; id++) f.order(id);
    const result = await f.read();
    expect(result.total).toBe(525); expect(result.orders).toHaveLength(20);
    expect(f.queries.length).toBe(first); expect(f.queries.length).toBeLessThanOrEqual(6);
    expect(f.queries.every(query => /^\s*(SELECT|WITH)\b/i.test(query.sql))).toBe(true);
  });
});

describe("Operational queue date and pagination input", () => {
  it("derives Today and Yesterday from Riyadh midnight rather than device timezone", () => {
    const before = new Date("2026-12-14T20:59:59Z"), after = new Date("2026-12-14T21:00:00Z");
    expect(operationalDateRange("today", "", "", before)).toEqual({ dateFrom: "2026-12-14", dateTo: "2026-12-14" });
    expect(operationalDateRange("today", "", "", after)).toEqual({ dateFrom: "2026-12-15", dateTo: "2026-12-15" });
    expect(operationalDateRange("yesterday", "", "", after)).toEqual({ dateFrom: "2026-12-14", dateTo: "2026-12-14" });
    expect(operationalDateRange("all", "2026-12-01", "2026-12-15", after)).toEqual({});
  });
  it.each(["2026-02-30", "2026-13-01", "15-12-2026", "2026-12-15T00:00:00Z"])("rejects invalid calendar date %s", dateFrom => {
    expect(operationalQueueInputSchema.safeParse({ page: 1, dateFrom }).success).toBe(false);
  });
  it("rejects an inverted range and nonpositive page, receiver and focus IDs", () => {
    for (const input of [{ page: 1, dateFrom: "2026-12-16", dateTo: "2026-12-15" }, { page: 0 }, { page: 1, recipientId: 0 }, { page: 1, focusOrderId: -1 }])
      expect(operationalQueueInputSchema.safeParse(input).success).toBe(false);
    expect(operationalQueueInputSchema.safeParse({ page: 1, dateFrom: "2028-02-29", dateTo: "2028-02-29" }).success).toBe(true);
  });
});

function boundaries(f: ReturnType<typeof fixture>, enabled = true) {
  const ports = {
    database: vi.fn(async () => f.db),
    issue: vi.fn(async () => { throw Error("Queue read must not issue inventory"); }),
    resolveLot: vi.fn(async () => { throw Error("Queue read must not resolve stock"); }),
    returnDelivery: vi.fn(async () => { throw Error("Queue read must not return inventory"); }),
  };
  const service = new OperationalIssueService(ports);
  const api = router({ operationalIssues: createOperationalIssuesRouter(ports, () => enabled) });
  const caller = (actor: { id: number; role: string; isActive: number } | null) => api.createCaller({
    user: actor, authenticatedUser: actor, req: {}, res: {},
  } as any).operationalIssues;
  return { ports, service, caller };
}

describe("Operational paginated queue service and RPC authorization boundaries", () => {
  it.each(["warehouse", "owner", "admin", "observer", "senior_management"])("preserves full read scope for %s in both legacy and paginated reads", async role => {
    const f = fixture(); f.order(1); f.order(2, { createdById: 11, collectorId: 102 });
    const b = boundaries(f), actor = { ...warehouse, role };
    const page = await b.service.page(actor, { page: 1 });
    expect(page.total).toBe(2); expect(page.orders.map(row => Number(row.id))).toEqual([2,1]);
    expect((await b.service.list(actor)).map(row => Number(row.id))).toEqual([2,1]);
    const rpcPage = await b.caller(actor).list({ page: 1 });
    expect(rpcPage).toMatchObject({ enabled: true, total: 2, page: 1 });
    expect(rpcPage.orders.map(row => Number(row.id))).toEqual([2,1]);
    expect(b.ports.issue).not.toHaveBeenCalled(); expect(b.ports.resolveLot).not.toHaveBeenCalled(); expect(b.ports.returnDelivery).not.toHaveBeenCalled();
  });

  it.each(["maintenance_manager", "general_maintenance_manager", "construction_procurement_manager", "it_manager"])("preserves creator-only scope for %s and independent consecutive actors", async role => {
    const f = fixture(); f.order(1); f.order(2, { createdById: 11, collectorId: 102 });
    const b = boundaries(f), firstActor = { ...manager, role }, nextActor = { ...manager, id: 11, role };
    const first = await b.service.page(firstActor, { page: 1, focusOrderId: 2 });
    expect(first.total).toBe(1); expect(first.orders.map(row => Number(row.id))).toEqual([1]);
    expect(first.recipients).toEqual([{ id: 101, name: "Zaid" }]);
    expect((await b.service.list(firstActor)).map(row => Number(row.id))).toEqual([1]);
    const next = await b.service.page(nextActor, { page: 1 });
    expect(next.total).toBe(1); expect(next.orders.map(row => Number(row.id))).toEqual([2]);
    expect(next.recipients).toEqual([{ id: 102, name: "Ali" }]);
    const rpcFirst = await b.caller(firstActor).list({ page: 1 });
    expect(rpcFirst.orders.map(row => Number(row.id))).toEqual([1]);
    const rpcNext = await b.caller(nextActor).list({ page: 1, recipientId: 101 });
    expect(rpcNext.total).toBe(0); expect(rpcNext.orders).toEqual([]);
    expect(rpcNext.recipients).toEqual([{ id: 102, name: "Ali" }]);
  });

  it.each(["technician", "delegate", "accountant", "user"])("rejects an unauthorized %s before acquiring a database", async role => {
    const f = fixture(), b = boundaries(f), actor = { ...manager, role };
    await expect(b.service.page(actor, { page: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(b.caller(actor).list({ page: 1, recipientId: 101 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(b.ports.database).not.toHaveBeenCalled(); expect(f.queries).toEqual([]);
  });

  it("rejects inactive identities at both boundaries and unauthenticated direct RPC calls before a read", async () => {
    const f = fixture(), b = boundaries(f), inactive = { ...warehouse, isActive: 0 };
    await expect(b.service.page(inactive, { page: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(b.caller(inactive).list({ page: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(b.caller(null).list({ page: 1 })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(b.ports.database).not.toHaveBeenCalled(); expect(f.queries).toEqual([]);
  });

  it("does not access optional tables when rollout is disabled, including paginated filter inputs", async () => {
    const f = fixture(), b = boundaries(f, false);
    expect(await b.caller(warehouse).list({ page: 2, recipientId: 101, dateFrom: "2026-12-01", dateTo: "2026-12-15", focusOrderId: 4 })).toEqual({ enabled: false, orders: [] });
    await expect(b.caller({ ...warehouse, isActive: 0 }).list({ page: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(b.ports.database).not.toHaveBeenCalled(); expect(f.queries).toEqual([]);
  });

  it.each(["senior_management", "observer", "maintenance_manager", "general_maintenance_manager", "construction_procurement_manager", "it_manager"])("does not turn %s queue visibility into warehouse approval permission", async role => {
    const f = fixture(), b = boundaries(f), actor = { ...manager, role };
    await expect(b.caller(actor).approve({ id: 1, revision: 0 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(b.ports.database).not.toHaveBeenCalled(); expect(f.queries).toEqual([]);
  });

  it("propagates infrastructure failures instead of returning an empty or partially authorized queue", async () => {
    const f = fixture(), b = boundaries(f), failure = new Error("Queue storage unavailable");
    const failing = { execute: vi.fn(async () => { throw failure; }) };
    b.ports.database.mockResolvedValue(failing as any);
    await expect(b.service.page(warehouse, { page: 1 })).rejects.toBe(failure);
    await expect(b.caller(warehouse).list({ page: 1 })).rejects.toThrow("Queue storage unavailable");
    expect(b.ports.database).toHaveBeenCalledTimes(2); expect(failing.execute).toHaveBeenCalledTimes(2);
    expect(b.ports.issue).not.toHaveBeenCalled(); expect(b.ports.returnDelivery).not.toHaveBeenCalled();
  });
});
