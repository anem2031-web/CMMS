import { setImmediate as tick } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { router } from "../_core/trpc";
import type { TrpcContext } from "../_core/context";
import { createTransactionObserver } from "../services/timestamp-audit/observer";
import { createTimestampAudit } from "../services/timestamp-audit/service";
import { overrideInput } from "../services/timestamp-audit/manual-translation";
import { translationRouter } from "../routers/translation/translation";
import {
  ENTITY_FIELD_MAP,
  translationCache,
} from "../services/translation/translationEngine";

const port = vi.hoisted(() => ({
  execute: vi.fn(),
  getDb: vi.fn(),
  getTranslationDb: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: port.getDb }));
vi.mock("../_core/db", () => ({ getDb: port.getTranslationDb }));
vi.mock("../_core/llm", () => ({ invokeLLM: vi.fn() }));
const dialect = new MySqlDialect();
function entry(statement: SQL) {
  const { sql, params } = dialect.sqlToQuery(statement);
  const names = /INSERT INTO timestamp_audit_events\s*\(([^)]+)\)/.exec(
    sql
  )![1]!;
  return Object.fromEntries(
    names.split(",").map((field, index) => [field.trim(), params[index]])
  ) as Record<string, unknown>;
}
const entries = () =>
  port.execute.mock.calls.map(([statement]) => entry(statement));
const actor = { id: 3, role: "admin" as const, isActive: 1 };
const identity = (id: number, role: string) => {
  const user = { ...actor, id, role };
  return {
    user,
    authenticatedUser: user,
    req: { headers: {} },
    res: {},
  } as unknown as TrpcContext;
};

const app = router({ translation: translationRouter });
const caller = (role = "admin") =>
  app.createCaller(identity(3, role)).translation;
const action = "translation.manualOverride";
const input = {
  entityType: "TICKET",
  entityId: 71,
  fieldName: "title",
  languageCode: "en" as const,
  translatedText: "private text",
};
const status = "manual_override_accepted";
const after = {
  status,
  sourceType: "TICKET",
  fieldName: "title",
  languageCode: "en",
};
const values = vi.fn(),
  set = vi.fn(),
  rows = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
  vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "false");
  port.getDb.mockResolvedValue({ execute: port.execute });
  port.execute.mockResolvedValue([
    { affectedRows: 1, warningStatus: 0 },
    undefined,
  ]);
  rows.mockResolvedValue([]);
  values.mockResolvedValue([{ insertId: 315 }]);
  set.mockReturnValue({ where: vi.fn() });
  port.getTranslationDb.mockResolvedValue({
    select: () => ({ from: () => ({ where: () => ({ limit: rows }) }) }),
    insert: () => ({ values }),
    update: () => ({ set }),
  });
});
afterEach(async () => {
  await tick();
  translationCache.clear();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
const begin = createTransactionObserver({
  warn: vi.fn(),
  enqueue: entry => {
    void entry.appendTo({ execute: port.execute });
  },
});
describe("manual translation override timestamps", () => {
  it("follows the translation engine's registered fields without accepting free-form keys", () => {
    for (const [sourceType, keys] of Object.entries(ENTITY_FIELD_MAP))
      for (const fieldName of keys)
        expect(
          overrideInput({
            entityType: sourceType,
            fieldName,
            languageCode: "ar",
          })
        ).toEqual({ sourceType, fieldName, languageCode: "ar" });
    expect(overrideInput({ ...input, entityType: "ticket" })?.sourceType).toBe(
      "ticket"
    );
    expect(overrideInput({ ...input, entityType: "SITE" })).toBeUndefined();
  });
  it("keeps creation and version updates intact, with the target id rather than translation row id", async () => {
    await expect(caller().manualOverride(input)).resolves.toEqual({
      success: true,
    });
    expect(values).toHaveBeenCalledTimes(3);
    expect(values.mock.calls[1]![0]).toMatchObject({
      entityTranslationId: 315,
      versionNumber: 1,
      translatedText: input.translatedText,
    });
    rows.mockResolvedValue([{ id: 315, versionNumber: 1 }]);
    await caller("owner").manualOverride({
      ...input,
      translatedText: "private override",
    });
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({
        versionNumber: 2,
        translatedText: "private override",
      })
    );
    expect(translationCache.get("TICKET", 71, "title", "en")).toBe(
      "private override"
    );
    await vi.waitFor(() => expect(entries()).toHaveLength(2));
    for (const e of entries()) {
      expect(e).toMatchObject({
        actionCode: action,
        entityType: "translation_target",
        entityId: 71,
        outcome: "success",
        referenceNumber: null,
        beforeJson: null,
      });
      expect(JSON.parse(String(e.afterJson))).toEqual(after);
    }
    expect(JSON.stringify(entries())).not.toContain("private");
  });
  it("distinguishes source, field and all languages at the same numeric target", async () => {
    for (const item of [
      input,
      { ...input, fieldName: "description", languageCode: "ar" as const },
      { ...input, entityType: "TICKET_ITEM", languageCode: "ur" as const },
    ])
      await caller("maintenance_manager").manualOverride(item);
    await vi.waitFor(() => expect(entries()).toHaveLength(3));
    expect(entries().map(e => JSON.parse(String(e.afterJson)))).toEqual([
      after,
      { ...after, fieldName: "description", languageCode: "ar" },
      { ...after, sourceType: "TICKET_ITEM", languageCode: "ur" },
    ]);
  });
  it("does not attribute a denied, invalid or failed request to a submitted target", async () => {
    await expect(
      caller("warehouse").manualOverride(input)
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      caller().manualOverride({ ...input, translatedText: "" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(port.getTranslationDb).not.toHaveBeenCalled();
    rows.mockRejectedValueOnce(Error("private failure"));
    await expect(caller().manualOverride(input)).rejects.toThrow();
    await vi.waitFor(() => expect(entries()).toHaveLength(3));
    expect(entries().map(e => [e.outcome, e.entityId, e.afterJson])).toEqual([
      ["denied", null, null],
      ["failure", null, null],
      ["failure", null, null],
    ]);
    expect(JSON.stringify(entries())).not.toContain("private");
  });
  it("claims only RPC acceptance on the existing null database return", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    port.getTranslationDb.mockResolvedValueOnce(null);
    await expect(caller().manualOverride(input)).resolves.toEqual({
      success: true,
    });
    expect(values).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(entries()).toHaveLength(1));
    expect(JSON.parse(String(entries()[0]!.afterJson))).toEqual(after);
  });
  it("omits text, prototype values and unknown keys and requires an explicit acknowledgement", () => {
    const getter = vi.fn(() => "private");
    for (const [args, data] of [
      [{ ...input, entityId: 0 }, { success: true }],
      [{ ...input, languageCode: "fr" }, { success: true }],
      [{ ...input, entityType: "__proto__" }, { success: true }],
      [{ ...input, fieldName: "private" }, { success: true }],
      [
        Object.defineProperty({ ...input }, "fieldName", { get: getter }),
        { success: true },
      ],
      [input, undefined],
      [input, { success: false }],
    ]) {
      const a = begin(action, actor)!;
      a.capture!(args);
      a.finish({ ok: true, data });
      a.finish({ ok: false });
    }
    expect(getter).not.toHaveBeenCalled();
    expect(entries()).toHaveLength(7);
    for (const e of entries())
      expect(e).toMatchObject({
        outcome: "not_completed",
        entityId: null,
        afterJson: null,
      });
    expect(JSON.stringify(entries())).not.toContain("private");
    expect(begin("translation.queueTranslation", actor)).toBeUndefined();
    expect(begin("translation.retryFailed", actor)).toBeUndefined();
  });
  it("enforces each reviewed shape again at the writer boundary", () => {
    const finish = (
      extra: Record<string, unknown>,
      path = action,
      type = "translation_target"
    ) =>
      createTimestampAudit({
        enabled: true,
        policies: {
          [path]: {
            category: "transaction",
            entityType: type,
            statuses: [status, "supply_form_prepared"],
            reasons: ["BAD_REQUEST"],
          },
        },
      })
        .begin(path, { actor: { kind: "user", role: "admin", id: 3 } })
        .finish({ outcome: "success", entityId: 71, after, ...extra }).state;
    expect(finish({})).toBe("ready");
    for (const extra of [
      { before: { status } },
      { entityId: undefined },
      { after: undefined },
      { after: { ...after, sourceType: "SITE" } },
      { after: { ...after, translatedText: "private" } },
      { after: { ...after, fieldName: "private" } },
      { referenceNumber: "MT-2026-00123" },
      { outcome: "failure", reasonCode: "BAD_REQUEST", after: undefined },
    ])
      expect(finish(extra)).toBe("invalid");
    expect(finish({}, action, "ticket")).toBe("invalid");
    const form = {
      status: "supply_form_prepared",
      kind: "purchase",
      assignmentId: 67,
    };
    const path = "ticketTeamExecution.prepareSupply";
    expect(finish({ after: form }, path, "ticket_material_need")).toBe("ready");
    for (const a of [
      { ...form, quantity: 2 },
      { ...form, kind: "issue" },
      { ...form, assignmentId: -1 },
      after,
    ])
      expect(finish({ after: a }, path, "ticket_material_need")).toBe(
        "invalid"
      );
  });
  it("preserves the default-off behavior and never retries an override for a timestamp failure", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", undefined);
    await caller().manualOverride(input);
    await tick();
    expect(port.getDb).not.toHaveBeenCalled();
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    port.execute.mockRejectedValueOnce(Error("private"));
    await expect(caller().manualOverride(input)).resolves.toEqual({
      success: true,
    });
    await vi.waitFor(() => expect(port.execute).toHaveBeenCalledOnce());
    expect(port.getTranslationDb).toHaveBeenCalledTimes(2);
    expect(values).toHaveBeenCalledTimes(6);
  });
});
