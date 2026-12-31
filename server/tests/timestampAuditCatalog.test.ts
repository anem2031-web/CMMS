import { setImmediate as tick } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { router } from "../_core/trpc";
import type { TrpcContext } from "../_core/context";
import { createTransactionObserver } from "../services/timestamp-audit/observer";
import { createTimestampAudit } from "../services/timestamp-audit/service";
const storage = vi.hoisted(() => ({ getDb: vi.fn(), execute: vi.fn() }));

import { catalogRouter } from "../routers/catalog/catalog.router";
import { centerCategoriesRouter } from "../routers/purchase/purchase-categories.router";
const db = vi.hoisted(() => ({
  getDb: vi.fn(),
  createCenterCategory: vi.fn(),
  updateCenterCategory: vi.fn(),
  deleteCenterCategory: vi.fn(),
  getCenterCategoryById: vi.fn(),
  getCenterCategoryUsageCount: vi.fn(),
  createAuditLog: vi.fn(),
}));
const services = vi.hoisted(() => ({
  preview: vi.fn(),
  move: vi.fn(),
  commit: vi.fn(),
  parse: vi.fn(),
  validate: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: storage.getDb }));
vi.mock("../_core/db", () => db);
vi.mock("../services/translation/translation", () => ({
  detectLanguage: async () => "ar",
}));
vi.mock("../services/translation/translationEngine", () => ({
  queueTranslation: async () => {},
}));
vi.mock("../services/translation/localizedMasterData", () => ({}));
vi.mock("../services/catalog/catalogImport.service", () => ({
  commitCatalogImport: services.commit,
  parseCatalogImportFile: services.parse,
}));
vi.mock("../services/catalog/catalogValidation.service", () => ({
  validateCatalogImport: services.validate,
}));
vi.mock("../services/catalog/catalogExport.service", () => ({}));
vi.mock("../services/catalog/catalogTaxonomyMove.service", () => ({
  executeCatalogTaxonomyMove: services.move,
  previewCatalogTaxonomyMove: services.preview,
}));
vi.mock("../routers/catalog/item-image", async () => ({
  catalogItemImageSchema: (await import("zod")).z.any(),
}));
vi.mock("../_core/inventory-lots", () => ({}));
vi.mock("../services/inventory-book-summary", () => ({}));
vi.mock("../_core/catalog-item-matching", () => ({}));
vi.mock("../_core/catalog-item-identity-publication", () => ({}));
const app = router({
  catalog: catalogRouter,
  centerCategories: centerCategoriesRouter,
  purchaseCategories: centerCategoriesRouter,
});
const actor = { id: 27, role: "senior_management" as const, isActive: 1 };
function caller(role = "senior_management") {
  const user = { ...actor, role };
  return app.createCaller({
    user,
    authenticatedUser: user,
    req: { headers: {} },
    res: {},
  } as unknown as TrpcContext);
}
const dialect = new MySqlDialect();
function event(statement: SQL) {
  const { sql, params } = dialect.sqlToQuery(statement);
  const cols = /INSERT INTO timestamp_audit_events\s*\(([^)]+)\)/.exec(sql);
  if (!cols) throw Error("Unexpected SQL");
  const raw = Object.fromEntries(
    cols[1]!.split(",").map((name, i) => [name.trim(), params[i]])
  );
  return {
    action: raw.actionCode,
    outcome: raw.outcome,
    target: raw.entityId,
    type: raw.entityType,
    ref: raw.referenceNumber,
    reason: raw.reasonCode,
    after: typeof raw.afterJson === "string" ? JSON.parse(raw.afterJson) : null,
  };
}
async function events(n: number) {
  await vi.waitFor(() => expect(storage.execute).toHaveBeenCalledTimes(n));
  const all = storage.execute.mock.calls.map(([statement]) => event(statement));
  expect(JSON.stringify(all)).not.toContain("private");
  return all;
}
function sample(name: string, input: unknown, data: unknown) {
  const entry = vi.fn(),
    warn = vi.fn();
  const attempt = createTransactionObserver({
    warn,
    enqueue(ready) {
      void ready.appendTo({
        async execute(statement) {
          entry(event(statement));
        },
      });
    },
  })(name, actor)!;
  attempt.capture?.(input);
  attempt.finish({ ok: true, data });
  attempt.finish({ ok: false });
  expect(warn).not.toHaveBeenCalled();
  expect(entry).toHaveBeenCalledOnce();
  expect(JSON.stringify(entry.mock.calls)).not.toContain("private");
  return entry.mock.calls[0]?.[0];
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
  vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "false");
  storage.getDb.mockResolvedValue({ execute: storage.execute });
  storage.execute.mockResolvedValue([
    { affectedRows: 1, warningStatus: 0 },
    undefined,
  ]);
  db.getDb.mockResolvedValue({});
});
afterEach(async () => {
  await tick();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const moveInput = { nodeId: 23, targetParentId: null };
const plan = {
  ...moveInput,
  oldParentId: 8,
  subtreeNodeIds: [23, 41],
  nodeChanges: [
    { id: 23, oldParentId: 8, newParentId: null },
    { id: 41, oldCode: "private" },
  ],
  itemChanges: [{ id: 55, newCode: "private" }],
};
const batchId = "taxonomy-move-1797400000000-27";
const moved = { blockers: [], plan, batchId };
const pair = { candidateId: 42, otherCandidateId: 24 };
const imported = "catalog.importExport.importCommit";
const parsed = {
  taxonomyNodes: [{ code: "private" }],
  items: [{ name: "private" }, { name: "private" }],
};
const counts = { taxonomyCount: 1, itemsCount: 2 };
const success = { success: true };
const incomplete = { outcome: "not_completed", target: null, after: null };
describe("Catalog actions through isolated tRPC routers", () => {
  it("keeps the void return and original transaction for deactivation by numeric ID", async () => {
    const values = vi.fn(),
      set = vi.fn(() => ({ where: vi.fn() }));
    const tx = { update: () => ({ set }), insert: () => ({ values }) };
    db.getDb.mockResolvedValue({
      select: () => ({
        from: () => ({
          where: () => ({ limit: async () => [{ id: 23, isActive: 1 }] }),
        }),
      }),
      transaction: async (work: (t: typeof tx) => Promise<void>) => work(tx),
    });
    await expect(caller().catalog.units.delete(23)).resolves.toBeUndefined();
    expect(set).toHaveBeenCalledWith({ isActive: 0 });
    expect(values).toHaveBeenCalledOnce();
    expect(await events(1)).toMatchObject([
      {
        action: "catalog.units.delete",
        target: 23,
        after: { status: "deactivated" },
      },
    ]);
  });
  it("keeps the existing role guard and never attributes a denied target", async () => {
    await expect(
      caller("warehouse").catalog.nodes.delete(23)
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(db.getDb).not.toHaveBeenCalled();
    expect(await events(1)).toMatchObject([
      {
        action: "catalog.nodes.delete",
        outcome: "denied",
        target: null,
        after: null,
      },
    ]);
  });
  it("records one completed batch for a move to the root and ignores preview", async () => {
    services.preview.mockResolvedValue({ blockers: [], plan });
    services.move.mockResolvedValue(moved);
    const nodes = caller().catalog.nodes;
    await nodes.previewMove(moveInput);
    await expect(nodes.moveSubtree(moveInput)).resolves.toEqual(moved);
    expect(await events(1)).toMatchObject([
      {
        action: "catalog.nodes.moveSubtree",
        outcome: "success",
        target: 23,
        after: {
          status: "subtree_moved",
          batchId,
          oldParentId: 8,
          targetParentId: null,
          nodeCount: 2,
          itemCount: 1,
        },
      },
    ]);
  });
  it("compares submitted and processed counts without recording the imported file", async () => {
    services.validate.mockResolvedValue({ valid: true });
    services.parse.mockResolvedValue(parsed);
    services.commit
      .mockResolvedValueOnce({ ...success, ...counts })
      .mockResolvedValueOnce({ ...success, ...counts, itemsCount: 1 });
    const io = caller().catalog.importExport;
    await io.importPreview({ fileBase64: "private" });
    await io.importCommit({ parsed });
    await io.importCommit({ parsed });
    expect(await events(2)).toMatchObject([
      {
        action: imported,
        type: "catalog_import",
        target: null,
        ref: null,
        outcome: "success",
        after: { status: "import_processed", ...counts },
      },
      { ...incomplete, action: imported, reason: "PARTIAL" },
    ]);
    expect(services.commit).toHaveBeenCalledTimes(2);
  });
  it("preserves validation failure without copying file errors or committing", async () => {
    services.validate.mockResolvedValue({
      valid: false,
      errors: [{ message: "private" }],
    });
    await expect(
      caller().catalog.importExport.importCommit({ parsed })
    ).rejects.toThrow();
    expect(services.commit).not.toHaveBeenCalled();
    expect(await events(1)).toMatchObject([
      { action: imported, outcome: "failure", target: null, after: null },
    ]);
  });
  it("captures each category call once under its actual route and keeps legacy logging", async () => {
    const row = { id: 61, name: "private", isActive: true };
    db.getCenterCategoryById.mockResolvedValue(row);
    db.createCenterCategory.mockResolvedValue(row);
    db.updateCenterCategory.mockResolvedValue({ ...row, isActive: false });
    db.getCenterCategoryUsageCount.mockResolvedValue({ total: 0 });
    const admin = caller("admin");
    await admin.centerCategories.create({ name: row.name });
    await admin.centerCategories.update({ id: 61, isActive: false });
    await admin.centerCategories.delete({ id: 61 });
    await admin.purchaseCategories.create({ name: row.name });
    expect(db.createAuditLog).toHaveBeenCalledTimes(4);
    expect(await events(4)).toMatchObject(
      [
        "centerCategories.create",
        "centerCategories.update",
        "centerCategories.delete",
        "purchaseCategories.create",
      ].map(action => ({
        action,
        type: "purchase_category",
        target: 61,
        outcome: "success",
      }))
    );
  });
  it("preserves the protected category and existing use checks", async () => {
    db.getCenterCategoryById
      .mockResolvedValueOnce({ id: 61, systemKey: "it" })
      .mockResolvedValueOnce({ id: 62 });
    db.getCenterCategoryUsageCount.mockResolvedValue({ total: 1 });
    for (const id of [61, 62])
      await expect(
        caller("admin").centerCategories.delete({ id })
      ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(db.deleteCenterCategory).not.toHaveBeenCalled();
    expect(await events(2)).toMatchObject(
      [61, 62].map(() => ({
        outcome: "failure",
        reason: "CONFLICT",
        target: null,
        after: null,
      }))
    );
  });
  it("leaves the original action alone when timestamp recording is disabled", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "false");
    services.move.mockResolvedValue(moved);
    await expect(
      caller().catalog.nodes.moveSubtree(moveInput)
    ).resolves.toEqual(moved);
    await tick();
    expect(services.move).toHaveBeenCalledOnce();
    expect(storage.getDb).not.toHaveBeenCalled();
  });
});

describe("Catalog timestamp contract", () => {
  it("distinguishes scalar deactivation from an object, and supplier acknowledgement from a void result", () => {
    for (const route of [
      "catalog.units.delete",
      "catalog.items.delete",
      "catalog.nodes.delete",
    ]) {
      expect(sample(route, 5, undefined)).toMatchObject({
        target: 5,
        after: { status: "deactivated" },
      });
      for (const input of [{ id: 5 }, 0, 1.1, "5"])
        expect(sample(route, input, undefined)).toMatchObject(incomplete);
      expect(sample(route, 5, success)).toMatchObject(incomplete);
    }
    expect(sample("catalog.suppliers.delete", 5, undefined)).toMatchObject(
      incomplete
    );
    expect(sample("catalog.suppliers.delete", 5, success)).toMatchObject({
      target: 5,
      after: { status: "deactivation_accepted" },
    });
  });
  it("requires a committed move of the expected branch to the expected destination by this actor", () => {
    for (const data of [
      { ...moved, batchId: undefined },
      { ...moved, batchId: batchId + "0" },
      { ...moved, blockers: ["private"] },
      ...[
        { nodeId: 9 },
        { oldParentId: 6 },
        { targetParentId: 8 },
        { nodeChanges: [] },
        { subtreeNodeIds: [23] },
      ].map(delta => ({ ...moved, plan: { ...plan, ...delta } })),
    ])
      expect(
        sample("catalog.nodes.moveSubtree", moveInput, data)
      ).toMatchObject(incomplete);
  });
  it("records the approved entity with only the corresponding candidate number", () => {
    const input = { candidateId: 42, name: "private", taxNo: "private" };
    for (const [path, key, status] of [
      ["catalog.itemCandidates.approveNew", "catalogItemId", "item_approved"],
      [
        "catalog.suppliers.candidates.approveNew",
        "supplierId",
        "supplier_approved",
      ],
    ] as const) {
      const data = {
        ...success,
        [key]: 49,
        catalogItemCode: "private",
        phone: "private",
      };
      const saved = sample(path, input, data);
      expect(saved.target).toBe(49);
      expect(saved.after).toEqual({ status, candidateId: 42 });
      expect(sample(path, {}, data)).toMatchObject(incomplete);
      expect(sample(path, input, success)).toMatchObject(incomplete);
    }
  });
  it("verifies the chosen primary and its peer on a same-item decision", () => {
    const path = "catalog.itemCandidates.markSameItem";
    const input = { ...pair, primaryCandidateId: 24 };
    const data = {
      ...success,
      primaryCandidateId: 24,
      secondaryCandidateId: 42,
    };
    expect(sample(path, input, data)).toMatchObject({
      target: 24,
      after: { status: "same_item", secondaryCandidateId: 42 },
    });
    for (const wrong of [
      { primaryCandidateId: 42, secondaryCandidateId: 24 },
      { primaryCandidateId: 18 },
      { secondaryCandidateId: 24 },
      { secondaryCandidateId: 50 },
    ])
      expect(sample(path, input, { ...data, ...wrong })).toMatchObject(
        incomplete
      );
  });
  it("keeps an unordered pair symmetric without inventing a primary candidate", () => {
    const path = "catalog.itemCandidates.markNotSameItem";
    for (const order of [pair, { candidateId: 24, otherCandidateId: 42 }])
      expect(sample(path, order, success)).toMatchObject({
        target: null,
        ref: null,
        type: "catalog_candidate_pair",
        after: {
          status: "different_items",
          candidateLowId: 24,
          candidateHighId: 42,
        },
      });
    expect(
      sample(path, { ...pair, otherCandidateId: 42 }, success)
    ).toMatchObject(incomplete);
  });
  it("does not claim a commit for malformed counts, read the contents or evaluate accessors", () => {
    const getter = vi.fn(() => {
      throw Error("private");
    });
    const items = Object.defineProperty([...parsed.items], "0", {
      get: getter,
    });
    expect(
      sample(
        imported,
        { parsed: { ...parsed, items } },
        { ...success, ...counts }
      )
    ).toMatchObject({ outcome: "success" });
    for (const itemsCount of [-1, 1.5, 3, "2", undefined])
      expect(
        sample(imported, { parsed }, { ...success, ...counts, itemsCount })
      ).toMatchObject({ ...incomplete, reason: "INCOMPLETE" });
    expect(
      sample(
        imported,
        { parsed: Object.defineProperty({}, "items", { get: getter }) },
        { ...success, ...counts }
      )
    ).toMatchObject(incomplete);
    expect(getter).not.toHaveBeenCalled();
  });
  it("never assumes a saved category from an empty or mismatched response", () => {
    for (const data of [null, undefined, { id: 62 }])
      expect(sample("centerCategories.update", { id: 61 }, data)).toMatchObject(
        incomplete
      );
    expect(sample("centerCategories.create", { id: 61 }, null)).toMatchObject(
      incomplete
    );
  });
  it("limits the aggregate exception to its own type, exact fields and no target or reference", () => {
    const after = { status: "import_processed", ...counts };
    function finish(
      extra: Record<string, unknown>,
      entityType = "catalog_import"
    ) {
      return createTimestampAudit({
        enabled: true,
        policies: {
          [imported]: {
            category: "transaction",
            entityType,
            statuses: [after.status],
          },
        },
      })
        .begin(imported, { actor: { kind: "user", id: 27, role: "admin" } })
        .finish({ outcome: "success", after, ...extra }).state;
    }
    expect(finish({})).toBe("ready");
    expect(finish({}, "catalog_item")).toBe("invalid");
    for (const extra of [
      { after: undefined },
      { after: { ...after, name: "private" } },
      { entityId: 12 },
      { referenceNumber: "PR-1234" },
      { before: after },
    ])
      expect(finish(extra)).toBe("invalid");
  });
});

// Exercise the router and its existing audit calls without connecting to a database.
function catalogStore(...reads: unknown[][]) {
  const select = vi.fn(() => ({
    from: () => ({
      where: () => {
        const rows = reads.shift();
        if (!rows) throw Error("Unexpected catalog read");
        return Object.assign([...rows], {
          limit: () => Object.assign([...rows], { for: async () => rows }),
          orderBy: async () => rows,
        });
      },
    }),
  }));
  const values = vi.fn(async (_row: unknown) => [{ insertId: 77 }]);
  const set = vi.fn((_row: unknown) => ({ where: vi.fn() }));
  const tx = { select, insert: () => ({ values }), update: () => ({ set }) };
  const transaction = vi.fn(async (work: (db: typeof tx) => Promise<void>) =>
    work(tx)
  );
  db.getDb.mockResolvedValue({ select, transaction });
  return { set, values, transaction, select };
}
const link = { itemId: 37, supplierId: 48 };
const assign = {
  ...link,
  price: 123.75,
  supplierItemCode: "private",
  notes: "private",
};
describe("Catalog maintenance and suppliers through isolated tRPC routers", () => {
  it("keeps numeric creation, void updates, reactivation and existing unit auditing", async () => {
    const store = catalogStore([{ id: 77 }], [{ id: 77, isActive: 0 }]);
    const units = caller().catalog.units;
    const id = await units.create({ nameAr: "private", nameEn: "private" });
    expect(id).toBe(77);
    await expect(
      units.update({ id, nameEn: "private" })
    ).resolves.toBeUndefined();
    await expect(units.reactivate(id)).resolves.toBeUndefined();
    expect(store.transaction).toHaveBeenCalledTimes(3);
    expect(store.set).toHaveBeenLastCalledWith({ isActive: 1 });
    expect(store.values).toHaveBeenCalledTimes(4);
    expect(await events(3)).toMatchObject(
      ["created", "update_accepted", "reactivated"].map(status => ({
        outcome: "success",
        type: "catalog_unit",
        target: 77,
        after: { status },
      }))
    );
  });
  it("preserves denial and already-active failures on reactivation", async () => {
    const store = catalogStore([{ id: 37, isActive: 1 }]);
    await expect(
      caller("warehouse").catalog.units.reactivate(37)
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller().catalog.units.reactivate(37)).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(store.transaction).not.toHaveBeenCalled();
    expect(await events(2)).toMatchObject([
      { outcome: "denied", target: null, after: null },
      { outcome: "failure", target: null, after: null, reason: "BAD_REQUEST" },
    ]);
  });
  it("carries an approved new supplier's declaration into the catalogue",async()=>{
    const store=catalogStore([{id:12,status:"pending",extractedName:"A",vatUnregistered:1,taxNumber:null}],[]);
    await expect(caller().catalog.suppliers.candidates.approveNew({candidateId:12,nameAr:"A",nameEn:"A"}))
      .resolves.toMatchObject({supplierId:77});
    expect(store.values).toHaveBeenCalledWith(expect.objectContaining({vatUnregistered:1,taxNumber:null}));
  });
  it("blocks linking a registered candidate to a VAT-free supplier",async()=>{
    const store=catalogStore([{id:12,status:"pending",vatUnregistered:0}],[{id:77,vatUnregistered:1}]);
    await expect(caller().catalog.suppliers.candidates.linkExisting({candidateId:12,supplierId:77}))
      .rejects.toMatchObject({code:"BAD_REQUEST"});
    expect(store.transaction).not.toHaveBeenCalled();
  });
  it("requires explicit registration before assigning a VAT number to a VAT-free master", async () => {
    const store = catalogStore([], [{ id: 77, vatUnregistered: 1 }]);
    const suppliers = caller().catalog.suppliers;
    const id = await suppliers.create({ nameAr:"A", nameEn:"A", vatUnregistered:true });
    expect(store.values).toHaveBeenCalledWith(expect.objectContaining({taxNumber:null,vatUnregistered:1}));
    await expect(suppliers.update({id,taxNumber:"310000000000003"})).rejects.toMatchObject({code:"BAD_REQUEST"});
    expect(store.set).not.toHaveBeenCalled();
  });
  it.each([{}, {taxNumber:"000"}, {vatUnregistered:true,taxNumber:"310000000000003"}])("rejects contradictory new supplier VAT data %j",async patch=>{
    const store=catalogStore();
    await expect(caller().catalog.suppliers.create({nameAr:"A",nameEn:"A",...patch})).rejects.toMatchObject({code:"BAD_REQUEST"});
    expect(store.transaction).not.toHaveBeenCalled();
  });
  it("rejects VAT numbers already assigned to inactive suppliers",async()=>{
    const store=catalogStore([{id:1,nameAr:"Other",taxNumber:"310000000000003",isActive:0}]);
    await expect(caller().catalog.suppliers.create({nameAr:"A",nameEn:"A",taxNumber:"٣١٠٠٠٠٠٠٠٠٠٠٠٠٣"})).rejects.toMatchObject({code:"CONFLICT"});
    expect(store.transaction).not.toHaveBeenCalled();
  });
  it.each([
    { id:77, vatUnregistered:0, taxNumber:"310000000000003", isActive:1 },
    { id:77, vatUnregistered:1, taxNumber:null, isActive:0 },
  ])("accepts the supplier's own VAT number or registration of a previously unregistered supplier %j", async existing => {
    const store=catalogStore([existing],existing.taxNumber ? [existing] : []);
    await caller().catalog.suppliers.update({id:77,vatUnregistered:false,taxNumber:"٣١٠٠٠٠٠٠٠٠٠٠٠٠٣"});
    expect(store.set).toHaveBeenCalledWith({vatUnregistered:0,taxNumber:"310000000000003"});
  });
  it("clears the number when deregistering and audits both values", async () => {
    const store=catalogStore([{id:77,vatUnregistered:0,taxNumber:"310000000000003"}]);
    await caller().catalog.suppliers.update({id:77,vatUnregistered:true});
    expect(store.set).toHaveBeenCalledWith({vatUnregistered:1,taxNumber:null});
    expect(store.values).toHaveBeenCalledWith(expect.objectContaining({
      entityType:"supplier",entityId:77,action:"update",
      oldValues:expect.stringContaining("310000000000003"),newValues:expect.stringContaining("vatUnregistered"),
    }));
  });
  it.each([{taxNumber:""},{taxNumber:"310000000000001"},{taxNumber:"3x3"},{phone:"555"},
    {vatUnregistered:true,taxNumber:"310000000000003"},{vatUnregistered:false}])("blocks invalid or incomplete changes %j",async patch=>{
    const store=catalogStore([{id:77,vatUnregistered:0,taxNumber:null}]);
    await expect(caller().catalog.suppliers.update({id:77,...patch})).rejects.toMatchObject({code:"BAD_REQUEST"});
    expect(store.set).not.toHaveBeenCalled();
  });
  it("lets a status-only action deactivate an incomplete supplier",async()=>{
    const store=catalogStore([{id:77,vatUnregistered:0,taxNumber:null}]);
    await caller().catalog.suppliers.update({id:77,isActive:false});
    expect(store.set).toHaveBeenCalledWith({isActive:false});
  });
  it("names other matching active and inactive suppliers but excludes the edited supplier",async()=>{
    const taxNumber="310000000000003";
    const row={id:77,nameAr:"SELF",vatUnregistered:0,taxNumber};
    const store=catalogStore([row],[row,{id:2,nameAr:"Red",taxNumber,isActive:1},{id:3,nameAr:"Blue",taxNumber,isActive:0}]);
    await expect(caller().catalog.suppliers.update({id:77,taxNumber})).rejects.toMatchObject({
      code:"CONFLICT",message:expect.stringMatching(/^(?!.*SELF).*Red.*Blue.*غير نشط/),
    });
    expect(store.set).not.toHaveBeenCalled();
  });
  it("takes only a numeric supplier ID, even for edits containing private contact details", async () => {
    const row = { id:77, taxNumber:"310000000000003", vatUnregistered:0 };
    const store = catalogStore([], [], [row], [row]);
    const suppliers = caller().catalog.suppliers;
    const id = await suppliers.create({
      nameAr: "private",
      nameEn: "private",
      taxNumber: "310000000000003",
    });
    const update = {
      phone: "private",
      notes: "private",
      isManufacturer: false,
    };
    await expect(suppliers.update({ id, ...update })).resolves.toEqual(success);
    expect(store.set).toHaveBeenCalledWith(update);
    expect(await events(2)).toMatchObject([
      {
        action: "catalog.suppliers.create",
        target: 77,
        after: { status: "created" },
      },
      {
        action: "catalog.suppliers.update",
        target: 77,
        after: { status: "update_accepted" },
      },
    ]);
    expect(
      JSON.stringify(
        storage.execute.mock.calls.map(([q]) => dialect.sqlToQuery(q).params)
      )
    ).not.toContain("private");
  });
  it("keeps the supplier candidate as context for the existing supplier", async () => {
    const store = catalogStore(
      [{ id: 12, status: "pending", extractedName: "" }],
      [{ id: 48, nameAr: "private" }]
    );
    await expect(
      caller().catalog.suppliers.candidates.linkExisting({
        candidateId: 12,
        supplierId: 48,
      })
    ).resolves.toEqual({ ...success, supplierId: 48 });
    expect(store.set).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "linked_existing",
        resolvedSupplierId: 48,
      })
    );
    expect(await events(1)).toMatchObject([
      {
        target: 48,
        type: "catalog_supplier",
        after: { status: "supplier_linked", candidateId: 12 },
      },
    ]);
  });
  it("uses the router's created or updated action including restored links, never the price", async () => {
    for (const existing of [undefined, 1, 0]) {
      const store = catalogStore(
        [{ id: 37 }],
        [{ id: 48 }],
        existing === undefined ? [] : [{ ...link, id: 63, isActive: existing }]
      );
      const created = existing === undefined;
      await expect(
        caller().catalog.itemSuppliers.assign(assign)
      ).resolves.toEqual({
        id: created ? 77 : 63,
        action: created ? "created" : "updated",
      });
      expect(store.transaction).toHaveBeenCalledOnce();
      expect(store.values).toHaveBeenCalledWith(
        expect.objectContaining({
          action: created
            ? "assign_supplier_to_item"
            : existing
              ? "update_item_supplier_link"
              : "restore_item_supplier_link",
        })
      );
    }
    const rows = await events(3);
    expect(rows.map(row => row.target)).toEqual([77, 63, 63]);
    expect(rows.map(row => row.after)).toEqual(
      ["created", "updated", "updated"].map(action => ({
        status: "link_saved",
        ...link,
        action,
      }))
    );
    expect(JSON.stringify(rows)).not.toContain("123.75");
  });
  it("makes the same acknowledgement for an absent, inactive or removed link", async () => {
    const store = catalogStore(
      [],
      [{ ...link, id: 63, isActive: 0 }],
      [{ ...link, id: 63, isActive: 1 }]
    );
    for (let n = 0; n < 3; n++)
      await expect(
        caller().catalog.itemSuppliers.remove(link)
      ).resolves.toEqual(success);
    expect(store.set).toHaveBeenCalledOnce();
    expect(store.set).toHaveBeenCalledWith({ isActive: 0 });
    for (const row of await events(3))
      expect(row).toMatchObject({
        target: null,
        ref: null,
        type: "catalog_item_supplier_pair",
        after: { status: "removal_accepted", ...link },
      });
  });
  it("acknowledges preference without claiming a write when the existing route changes no rows", async () => {
    const store = catalogStore(
      [],
      [{ ...link, id: 63, isPreferred: true }],
      [{ ...link, id: 63, isPreferred: false }]
    );
    const suppliers = caller().catalog.itemSuppliers;
    await suppliers.setPreferred(link);
    await suppliers.setPreferred(link);
    expect(store.set).not.toHaveBeenCalled();
    await suppliers.setPreferred(link);
    expect(store.set).toHaveBeenCalledOnce();
    expect(store.set).toHaveBeenCalledWith({ isPreferred: true });
    for (const row of await events(3))
      expect(row).toMatchObject({
        target: null,
        ref: null,
        after: { status: "preference_accepted", ...link },
      });
  });
  it("keeps the original write and legacy log when new recording is switched off", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "false");
    const store = catalogStore([{ ...link, id: 63, isActive: 1 }]);
    await expect(caller().catalog.itemSuppliers.remove(link)).resolves.toEqual(
      success
    );
    await tick();
    expect(store.values).toHaveBeenCalledOnce();
    expect(storage.getDb).not.toHaveBeenCalled();
  });
});

describe("Remaining catalog timestamp contracts", () => {
  it("rejects forged input IDs and malformed scalar creation results", () => {
    for (const group of ["items", "nodes", "suppliers", "units"]) {
      const path = "catalog." + group + ".create";
      const input = { id: 10, nameAr: "private", image: { url: "private" } };
      expect(sample(path, input, 41)).toMatchObject({
        target: 41,
        after: { status: "created" },
      });
      for (const data of [
        undefined,
        { id: 41 },
        "41",
        0,
        -1,
        41.5,
        Number.MAX_SAFE_INTEGER + 1,
      ])
        expect(sample(path, input, data)).toMatchObject(incomplete);
    }
  });
  it("requires a real update field and the correct acknowledgement without evaluating getters", () => {
    const get = vi.fn(() => {
      throw Error("private");
    });
    for (const group of ["items", "nodes", "units", "suppliers"]) {
      const path = "catalog." + group + ".update";
      const data = group === "suppliers" ? success : undefined;
      const input = { id: 8, nameAr: "private" };
      expect(sample(path, input, data)).toMatchObject({
        target: 8,
        after: { status: "update_accepted" },
      });
      expect(
        sample(path, input, group === "suppliers" ? undefined : success)
      ).toMatchObject(incomplete);
      expect(
        sample(
          path,
          Object.defineProperty({ id: 8, other: "private" }, "nameAr", { get }),
          data
        )
      ).toMatchObject(incomplete);
    }
    expect(get).not.toHaveBeenCalled();
    expect(
      sample("catalog.nodes.update", { id: 8, code: "10" }, undefined)
    ).toMatchObject(incomplete);
    expect(
      sample("catalog.items.update", { id: 8, code: " " }, undefined)
    ).toMatchObject(incomplete);
    expect(
      sample(
        "catalog.items.update",
        { id: 8, image: { url: "private" } },
        undefined
      )
    ).toMatchObject({ target: 8, outcome: "success" });
    expect(
      sample("catalog.nodes.update", { id: 8, isActive: false }, undefined)
    ).toMatchObject({ target: 8, outcome: "success" });
    expect(
      sample("catalog.suppliers.update", { id: 8, phone: "" }, success)
    ).toMatchObject({ target: 8, outcome: "success" });
  });
  it("binds reactivation only to a positive scalar and a successful void return", () => {
    for (const group of ["items", "nodes", "units"]) {
      const path = "catalog." + group + ".reactivate";
      expect(sample(path, 25, undefined)).toMatchObject({
        target: 25,
        after: { status: "reactivated" },
      });
      expect(sample(path, { id: 25 }, undefined)).toMatchObject(incomplete);
      expect(sample(path, 25, success)).toMatchObject(incomplete);
    }
  });
  it("matches both linkExisting outputs to the requested existing master and the submitted candidate", () => {
    for (const [path, key, status] of [
      ["catalog.itemCandidates.linkExisting", "catalogItemId", "item_linked"],
      [
        "catalog.suppliers.candidates.linkExisting",
        "supplierId",
        "supplier_linked",
      ],
    ] as const) {
      const data = { ...success, [key]: 19 };
      const input = { candidateId: 92, [key]: 19 };
      expect(sample(path, input, data)).toMatchObject({
        target: 19,
        after: { status, candidateId: 92 },
      });
      for (const delta of [
        { [key]: 22 },
        { [key]: undefined },
        { candidateId: 0 },
      ])
        expect(sample(path, { ...input, ...delta }, data)).toMatchObject(
          incomplete
        );
      expect(sample(path, input, { [key]: 19 })).toMatchObject(incomplete);
    }
  });
  it("requires both typed IDs and exact link evidence, even when the two table IDs coincide", () => {
    const pair = { itemId: 37, supplierId: 37 };
    const path = "catalog.itemSuppliers.";
    for (const name of ["assign", "remove", "setPreferred"]) {
      const result =
        name === "assign" ? { id: 90, action: "updated" } : success;
      expect(sample(path + name, pair, result)).toMatchObject({
        outcome: "success",
        after: pair,
      });
      for (const data of [
        { itemId: 37 },
        { supplierId: 37 },
        { ...link, itemId: -1 },
        { ...link, supplierId: "48" },
      ])
        expect(sample(path + name, data, result)).toMatchObject(incomplete);
      expect(sample(path + name, pair, {})).toMatchObject(incomplete);
    }
    for (const result of [
      { id: 90, action: "restored" },
      { action: "updated" },
      { id: 90 },
    ])
      expect(sample(path + "assign", link, result)).toMatchObject(incomplete);
  });
  it("constrains compound targets at the final service boundary", () => {
    for (const [name, status] of [
      ["remove", "removal_accepted"],
      ["setPreferred", "preference_accepted"],
    ] as const) {
      const path = "catalog.itemSuppliers." + name;
      const after = { ...link, status };
      const finish = (
        extra: Record<string, unknown>,
        entityType = "catalog_item_supplier_pair"
      ) => {
        return createTimestampAudit({
          enabled: true,
          policies: {
            [path]: { category: "transaction", entityType, statuses: [status] },
          },
        })
          .begin(path, { actor: { kind: "user", id: 27, role: "admin" } })
          .finish({ outcome: "success", after, ...extra }).state;
      };
      expect(finish({})).toBe("ready");
      expect(finish({}, "catalog_item")).toBe("invalid");
      for (const extra of [
        { entityId: 37 },
        { referenceNumber: "PR-123" },
        { after: undefined },
        { after: { status, itemId: 37 } },
        { after: { ...after, price: 123 } },
        { before: after },
      ])
        expect(finish(extra)).toBe("invalid");
    }
  });
});
