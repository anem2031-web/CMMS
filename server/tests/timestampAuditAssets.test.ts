import { setImmediate as tick } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { router } from "../_core/trpc";
import type { TrpcContext } from "../_core/context";
import { createTransactionObserver } from "../services/timestamp-audit/observer";
import { createTimestampAudit } from "../services/timestamp-audit/service";
const storage = vi.hoisted(() => ({ getDb: vi.fn(), execute: vi.fn() }));

import { assetsRouter } from "../routers/assets/assets.router";
import { assetDocumentsRouter } from "../routers/assets/asset-documents.router";
import { assetCategoriesRouter } from "../routers/assets/asset-categories.router";
import { attachmentsRouter } from "../routers/uploads/attachments.router";

const db = vi.hoisted(() => ({
  generateAssetNumber: vi.fn(),
  createAsset: vi.fn(),
  updateAsset: vi.fn(),
  deleteAsset: vi.fn(),
  getAssetById: vi.fn(),
  updateAssetRfidTag: vi.fn(),
  calculateAssetMetrics: vi.fn(),
  addAssetSparePart: vi.fn(),
  removeAssetSparePart: vi.fn(),
  createAssetCategory: vi.fn(),
  updateAssetCategory: vi.fn(),
  deleteAssetCategory: vi.fn(),
  createAttachment: vi.fn(),
  getAttachmentById: vi.fn(),
  deleteAttachment: vi.fn(),
  createAuditLog: vi.fn(),
}));
const ops = vi.hoisted(() => ({
  rename: vi.fn(),
  translate: vi.fn(),
  idea: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: storage.getDb }));
vi.mock("../_core/db", () => db);
vi.mock("../_core/storage", () => ({ storageRename: ops.rename }));
vi.mock("../services/translation/translation", () => ({
  detectLanguage: async () => "ar",
  translateFields: async () => ({}),
}));
vi.mock("../services/translation/translationEngine", () => ({
  queueTranslation: ops.translate,
  translationCache: { invalidate: vi.fn() },
}));
vi.mock("../services/translation/localizedMasterData", () => ({}));
vi.mock("../_core/authz/document-list", () => ({}));
vi.mock("../_core/db/document-list", () => ({}));
vi.mock("../_core/catalog-audit", () => ({
  catalogAuditRequestMeta: () => ({}),
}));
vi.mock("../services/improvement-ideas/improvementIdeas", () => ({
  getImprovementIdeaById: ops.idea,
}));
vi.mock("../pmv2/technician/evidence-access", () => ({
  assertPmv2ItemActionEvidenceAccess: () => {
    throw Error("Unexpected PMV2 access");
  },
}));
vi.mock("../routers/tickets/tickets.access", () => ({}));
const app = router({
  assets: assetsRouter,
  assetCategories: assetCategoriesRouter,
  assetDocuments: assetDocumentsRouter,
  attachments: attachmentsRouter,
});
const actor = { id: 27, role: "admin" as const, isActive: 1 };
function caller(role = "admin") {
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
  const all = storage.execute.mock.calls.map(([statement]) => {
    expect(JSON.stringify(dialect.sqlToQuery(statement).params)).not.toContain(
      "private"
    );
    return event(statement);
  });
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
  ops.translate.mockResolvedValue(undefined);
});
afterEach(async () => {
  await tick();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const yes = { success: true };
const incomplete = {
  outcome: "not_completed",
  target: null,
  ref: null,
  after: null,
};
const tag = { id: 24, rfidTag: "private-rfid" };
const link = { assetId: 24, rfidTag: "private-rfid" };
const photo = {
  assetId: 24,
  oldKey: "cmms/assets/private-old",
  newKey: "cmms/assets/private-next",
};
const url = "/api/media?key=cmms%2Fassets%2Fprivate-next";
const part = {
  assetId: 24,
  inventoryItemId: 41,
  notes: "private",
  preferredQuantity: 15,
};
const file = {
  entityType: "catalog_item",
  entityId: 31,
  fileName: "private.jpg",
  fileUrl: "/api/media?key=cmms%2Fprivate",
  fileKey: "cmms/private",
};

describe("Asset timing through isolated tRPC routers", () => {
  it("records each original category response once and keeps translation calls", async () => {
    const categories = caller().assetCategories;
    const row = { id: 21, name: "private" };
    db.createAssetCategory.mockResolvedValue(row);
    db.updateAssetCategory.mockResolvedValue(row);
    db.deleteAssetCategory.mockResolvedValue({ id: 21 });
    await expect(categories.create({ name: row.name })).resolves.toEqual(row);
    await categories.update(row);
    await categories.delete({ id: 21 });
    expect(ops.translate).toHaveBeenCalledTimes(2);
    expect(await events(3)).toMatchObject(
      ["created", "update_accepted", "delete_accepted"].map(status => ({
        type: "asset_category",
        target: 21,
        after: { status },
      }))
    );
  });
  it("does not invent a category from null, even for a requested delete", async () => {
    db.deleteAssetCategory.mockResolvedValue(null);
    await expect(
      caller().assetCategories.delete({ id: 21 })
    ).resolves.toBeNull();
    expect(await events(1)).toMatchObject([incomplete]);
  });
  it("records the assigned asset ID without retaining the returned row or generating another operation", async () => {
    const input = {
      name: "private",
      serialNumber: "private",
      purchaseCost: "private",
      rfidTag: "private",
    };
    const row = {
      ...input,
      id: 24,
      assetNumber: "private",
      notes: "private",
      status: "active",
    };
    db.generateAssetNumber.mockResolvedValue("private");
    db.createAsset.mockResolvedValue(row);
    db.updateAsset.mockResolvedValue({ ...row, isActive: 1 });
    db.deleteAsset.mockResolvedValue(yes);
    const assets = caller().assets;
    await expect(assets.create(input)).resolves.toEqual(row);
    await assets.update({ id: 24, serialNumber: "private" });
    await assets.delete({ id: 24 });
    expect(db.createAsset).toHaveBeenCalledOnce();
    expect(db.updateAsset).toHaveBeenCalledOnce();
    expect(db.deleteAsset).toHaveBeenCalledWith(24);
    expect(await events(3)).toMatchObject(
      ["created", "updated", "delete_accepted"].map(status => ({
        type: "asset",
        target: 24,
        after: { status },
        ref: null,
      }))
    );
  });
  it("preserves a generic update acknowledgement but needs the expected asset to report completion", async () => {
    db.updateAsset.mockResolvedValue(yes);
    await expect(
      caller().assets.update({ id: 24, brand: "private" })
    ).resolves.toEqual(yes);
    expect(await events(1)).toMatchObject([
      { ...incomplete, reason: "INCOMPLETE" },
    ]);
  });
  it("distinguishes both RFID entry points without logging the tag or duplicating events", async () => {
    db.getAssetById.mockResolvedValue({ id: 24 });
    db.updateAssetRfidTag.mockResolvedValue(yes);
    const admin = caller();
    for (const rpc of [admin.assets, admin.assetDocuments]) {
      await rpc.updateRfid(tag);
      await rpc.linkRfidTag(link);
    }
    expect(db.getAssetById).toHaveBeenCalledTimes(2);
    expect(db.updateAssetRfidTag).toHaveBeenCalledTimes(4);
    expect(await events(4)).toMatchObject(
      [
        "assets.updateRfid",
        "assets.linkRfidTag",
        "assetDocuments.updateRfid",
        "assetDocuments.linkRfidTag",
      ].map(action => ({
        action,
        target: 24,
        type: "asset",
        outcome: "success",
      }))
    );
  });
  it("reports an absent asset and rejected tag separately, with no raw error", async () => {
    db.getAssetById.mockResolvedValue(null);
    db.updateAssetRfidTag.mockRejectedValue(new Error("private"));
    await expect(caller().assets.linkRfidTag(link)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(caller().assetDocuments.updateRfid(tag)).rejects.toThrow();
    expect(db.updateAssetRfidTag).toHaveBeenCalledOnce();
    expect(await events(2)).toMatchObject(
      ["NOT_FOUND", "RPC_ERROR"].map(reason => ({
        outcome: "failure",
        reason,
        target: null,
        after: null,
      }))
    );
  });
  it("keeps the asset ID for a photo rename without copying media paths", async () => {
    ops.rename.mockResolvedValue({ url, key: photo.newKey });
    db.updateAsset.mockResolvedValue({ id: 24 });
    await expect(caller().assetDocuments.renamePhoto(photo)).resolves.toEqual({
      url,
    });
    expect(ops.rename).toHaveBeenCalledWith(photo.oldKey, photo.newKey);
    expect(db.updateAsset).toHaveBeenCalledWith(24, { photoUrl: url });
    const [event] = await events(1);
    expect(event).toMatchObject({ target: 24, type: "asset", ref: null });
    expect(event!.after).toEqual({ status: "photo_rename_accepted" });
  });
  it("does not retry storage or claim a rename after an asset write failed", async () => {
    ops.rename.mockResolvedValue({ url });
    db.updateAsset.mockRejectedValue(new Error("private"));
    await expect(caller().assetDocuments.renamePhoto(photo)).rejects.toThrow();
    expect(ops.rename).toHaveBeenCalledOnce();
    expect(db.updateAsset).toHaveBeenCalledOnce();
    expect(await events(1)).toMatchObject([
      { outcome: "failure", target: null, after: null },
    ]);
  });
  it("distinguishes the spare part link from the asset, inventory item and a stock issue", async () => {
    db.addAssetSparePart.mockResolvedValue({ id: 70 });
    db.removeAssetSparePart.mockResolvedValue(yes);
    const assets = caller().assets;
    await assets.addSparePart(part);
    await assets.removeSparePart({ id: 70 });
    const [add, remove] = await events(2);
    expect(add).toMatchObject({ target: 70, type: "asset_spare_part" });
    expect(add!.after).toEqual({
      status: "spare_part_linked",
      assetId: 24,
      inventoryItemId: 41,
    });
    expect(remove).toMatchObject({
      target: 70,
      type: "asset_spare_part",
      after: { status: "unlink_accepted" },
    });
  });
  it("checks the metrics row against the asset without publishing pre-update values", async () => {
    const row = {
      id: 70,
      assetId: 24,
      availability: "private",
      totalTickets: 88,
    };
    db.calculateAssetMetrics
      .mockResolvedValueOnce(row)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...row, assetId: 29 });
    const assets = caller().assets;
    for (let n = 0; n < 3; n++) await assets.calculateMetrics({ assetId: 24 });
    const rows = await events(3);
    expect(rows[0]?.target).toBe(24);
    expect(rows[0]?.after).toEqual({ status: "metrics_calculated" });
    expect(rows.slice(1)).toMatchObject([incomplete, incomplete]);
  });

  it("preserves the original attachment log while recording only the attachment ID", async () => {
    db.createAttachment.mockResolvedValue(92);
    db.getAttachmentById.mockResolvedValue({
      ...file,
      id: 92,
      uploadedById: 27,
    });
    const attachments = caller().attachments;
    await expect(attachments.add(file)).resolves.toEqual({ id: 92 });
    await expect(attachments.delete({ id: 92 })).resolves.toEqual(yes);
    expect(db.createAuditLog).toHaveBeenCalledTimes(2);
    expect(db.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "add_attachment",
        entityId: 31,
        newValues: expect.objectContaining({
          attachmentId: 92,
          fileKey: file.fileKey,
        }),
      })
    );
    expect(db.deleteAttachment).toHaveBeenCalledWith(92);
    expect(await events(2)).toMatchObject(
      ["attachment_added", "delete_accepted"].map(status => ({
        type: "attachment",
        target: 92,
        after: { status },
        ref: null,
      }))
    );
  });
  it("retains the unknown attachment type guard and the missing record failure", async () => {
    db.getAttachmentById.mockResolvedValue(null);
    await expect(
      caller().attachments.add({ ...file, entityType: "private" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller().attachments.delete({ id: 92 })).rejects.toMatchObject(
      { code: "NOT_FOUND" }
    );
    expect(db.createAttachment).not.toHaveBeenCalled();
    expect(db.deleteAttachment).not.toHaveBeenCalled();
    expect(db.createAuditLog).not.toHaveBeenCalled();
    expect(await events(2)).toMatchObject(
      ["BAD_REQUEST", "NOT_FOUND"].map(reason => ({
        outcome: "failure",
        reason,
        target: null,
        after: null,
      }))
    );
  });
  it("keeps denied attempts separate from validated targets", async () => {
    await expect(
      caller("warehouse").assets.delete({ id: 24 })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(db.deleteAsset).not.toHaveBeenCalled();
    expect(await events(1)).toMatchObject([
      { outcome: "denied", reason: "FORBIDDEN", target: null, after: null },
    ]);
  });
  it("leaves business calls and the original log intact with timing off", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "false");
    db.createAttachment.mockResolvedValue(92);
    await expect(caller().attachments.add(file)).resolves.toEqual({ id: 92 });
    await tick();
    expect(db.createAttachment).toHaveBeenCalledOnce();
    expect(db.createAuditLog).toHaveBeenCalledOnce();
    expect(storage.getDb).not.toHaveBeenCalled();
  });
});
describe("Asset timestamp contracts", () => {
  it("requires an actual positive result ID for new rows", () => {
    for (const path of [
      "assets.create",
      "assetCategories.create",
      "attachments.add",
      "assets.addSparePart",
    ]) {
      for (const result of [
        undefined,
        null,
        yes,
        { id: null },
        { id: 0 },
        { id: 1.3 },
        { id: "9" },
        { id: Infinity },
        { insertId: 7 },
      ])
        expect(sample(path, { id: 55, ...part }, result)).toMatchObject(
          incomplete
        );
    }
  });
  it("does not infer edits or deletions from incomplete rows or client-supplied IDs", () => {
    for (const path of [
      "assetCategories.update",
      "assetCategories.delete",
      "assets.update",
    ]) {
      for (const result of [null, yes, { id: 99 }])
        expect(sample(path, { id: 24, name: "private" }, result)).toMatchObject(
          incomplete
        );
    }
    for (const input of [
      { id: 24 },
      { id: 24, other: true },
      { id: 24, warrantyExpiry: "" },
    ])
      expect(sample("assets.update", input, { id: 24 })).toMatchObject(
        incomplete
      );
    expect(
      sample("assets.update", { id: 24, notes: "" }, { id: 24 })
    ).toMatchObject({ target: 24, outcome: "success" });
    for (const path of [
      "assets.delete",
      "assets.removeSparePart",
      "attachments.delete",
    ])
      expect(sample(path, { id: 24 }, { id: 24 })).toMatchObject(incomplete);
  });
  it("requires explicit acknowledgements on each tag route and a nonempty media reference for rename", () => {
    for (const prefix of ["assets.", "assetDocuments."]) {
      expect(sample(prefix + "updateRfid", tag, {})).toMatchObject(incomplete);
      expect(sample(prefix + "linkRfidTag", link, undefined)).toMatchObject(
        incomplete
      );
      expect(
        sample(prefix + "linkRfidTag", link, { success: false })
      ).toMatchObject({ ...incomplete, reason: "DECLINED" });
    }
    for (const result of [
      yes,
      { url: "" },
      { url: "/api/media?key=" },
      { url: "private" },
    ])
      expect(sample("assetDocuments.renamePhoto", photo, result)).toMatchObject(
        incomplete
      );
  });
  it("rejects partial evidence and never executes accessors on a request or response", () => {
    const getter = vi.fn(() => {
      throw Error("private");
    });
    const row = Object.defineProperty({ id: 24 }, "photoUrl", { get: getter });
    expect(sample("assets.update", row, { id: 24 })).toMatchObject(incomplete);
    expect(
      sample(
        "assets.create",
        {},
        Object.defineProperty({}, "id", { get: getter })
      )
    ).toMatchObject(incomplete);
    expect(getter).not.toHaveBeenCalled();
    expect(
      sample("assets.create", {}, { id: 24, partial: true })
    ).toMatchObject({ ...incomplete, reason: "PARTIAL" });
    expect(
      sample("assets.calculateMetrics", { assetId: 24 }, { assetId: 24 })
    ).toMatchObject(incomplete);
    for (const delta of [
      { assetId: undefined },
      { inventoryItemId: 0 },
      { assetId: "24" },
    ])
      expect(
        sample("assets.addSparePart", { ...part, ...delta }, { id: 70 })
      ).toMatchObject(incomplete);
  });
  it("rejects raw or extra fields, missing after, wrong status and misleading document references at the service", () => {
    const path = "assetDocuments.renamePhoto";
    const status = "photo_rename_accepted";
    const finish = (extra: Record<string, unknown>) =>
      createTimestampAudit({
        enabled: true,
        policies: {
          [path]: {
            category: "transaction",
            entityType: "asset",
            statuses: [status, "created"],
          },
        },
      })
        .begin(path, { actor: { kind: "user", id: 27, role: "admin" } })
        .finish({
          outcome: "success",
          entityId: 24,
          after: { status },
          ...extra,
        }).state;
    expect(finish({})).toBe("ready");
    for (const extra of [
      { entityId: undefined },
      { after: undefined },
      { after: { status, url } },
      { after: { status, rfidTag: "private" } },
      { after: { status, quantity: 2 } },
      { after: { status: "created" } },
      { before: { status } },
      { referenceNumber: "AST-2026-00001" },
    ])
      expect(finish(extra)).toBe("invalid");
  });
});
