import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { type SQL } from "drizzle-orm";
import { describe, it, expect, vi } from "vitest";
import {
  createTimestampAudit,
  type AuditPolicies,
} from "../services/timestamp-audit/service";
import { riyadhTime, utcTime } from "../services/timestamp-audit/clock";

const { DatabaseSync } = createRequire(import.meta.url)(
  "node:sqlite"
) as typeof import("node:sqlite");
const t0 = Date.parse("2026-12-31T21:00:00.123Z");
const actor = { kind: "user" as const, id: 7, role: "warehouse" as const };
const action = "operationalIssues.approve";
const policies: AuditPolicies = {
  [action]: {
    category: "transaction",
    entityType: "operational_issue",
    statuses: ["pending", "approved"],
    reasons: ["conflict", "not_allowed"],
    tabs: ["operational"],
  },
  "system.job": { category: "system", entityType: "job" },
  "auth.login": {
    category: "sensitive",
    entityType: "session",
    reasons: ["invalid_credentials"],
  },
  "inventory.view": { category: "activity", entityType: "item" },
};
const ok = {
  outcome: "success" as const,
  entityId: 42,
  referenceNumber: "OPR-2026-120062",
  before: { status: "pending", revision: 1 },
  after: { status: "approved", revision: 2, quantity: 3, recipientId: 15 },
};

function setup() {
  let wall = t0,
    elapsed = 17;
  const clock = { now: () => wall, elapsed: () => elapsed };
  const service = createTimestampAudit({ enabled: true, policies, clock });
  return {
    service,
    advance(ms: number, wallMs = ms) {
      wall += wallMs;
      elapsed += ms;
    },
  };
}
function example() {
  const record = setup().service.begin(action, { actor }).finish(ok);
  if (record.state !== "ready") throw Error(record.state);
  return record;
}

describe("isolated timestamp audit", () => {
  it("stays inert by default, including when legacy usage is on", () => {
    const now = vi.fn(() => {
      throw Error("clock must not run");
    });
    vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "true");
    try {
      for (const enabled of [false, undefined]) {
        const service = createTimestampAudit({
          policies,
          enabled,
          clock: { now, elapsed: now },
        });
        expect(service.begin(action, { actor }).finish(ok)).toEqual({
          state: "disabled",
        });
      }
      expect(now).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it("uses milliseconds, keeps the three timestamps distinct and preserves actor identity", () => {
    const { service, advance } = setup();
    const ctx = {
      actor: { ...actor },
      correlationId: randomUUID(),
      sessionTraceId: randomUUID(),
      eventMs: t0 - 250,
      tabCode: "operational",
    };
    const attempt = service.begin(action, ctx);
    ctx.actor.id = 999;
    advance(640);
    const record = attempt.finish(ok);
    if (record.state !== "ready") throw Error(record.state);
    expect(record.event).toMatchObject({
      userId: 7,
      roleSnapshot: "warehouse",
      actorKind: "user",
      module: "operationalIssues",
      action,
      entityType: "operational_issue",
      entityId: 42,
      referenceNumber: ok.referenceNumber,
      tabCode: "operational",
      eventAt: "2026-12-31 20:59:59.873",
      receivedAt: "2026-12-31 21:00:00.123",
      completedAt: "2026-12-31 21:00:00.763",
      durationMs: 640,
      correlationId: ctx.correlationId,
      sessionTraceId: ctx.sessionTraceId,
      clockReversed: false,
      beforeJson: JSON.stringify(ok.before),
    });
    expect(JSON.parse(record.event.afterJson!)).toEqual(ok.after);
    expect(Object.isFrozen(record.event)).toBe(true);
    expect(riyadhTime(record.event.receivedAt)).toBe("2027-01-01 00:00:00.123");
  });
  it("retains observed server time when wall clock reverses without a negative duration", () => {
    const { service, advance } = setup();
    const attempt = service.begin(action, { actor, eventMs: t0 + 99999 });
    advance(31.6, -200);
    expect(attempt.finish(ok)).toMatchObject({
      event: {
        durationMs: 32,
        clockReversed: true,
        completedAt: "2026-12-31 20:59:59.923",
      },
    });
  });
  it("rejects ambiguous dates and invalid timestamps", () => {
    for (const ms of [NaN, Infinity, -1, 1.2, 253402300800000])
      expect(() => utcTime(ms)).toThrow();
    for (const v of [
      "2026-02-30 01:06:09.000",
      "2026-12-31T21:00:00Z",
      "not-a-time",
    ])
      expect(() => riyadhTime(v)).toThrow();
    const broken = createTimestampAudit({
      enabled: true,
      policies,
      clock: { now: () => NaN, elapsed: () => 0 },
    });
    expect(broken.begin(action, { actor }).finish(ok)).toEqual({
      state: "invalid",
    });
    const { service, advance } = setup();
    const attempt = service.begin(action, { actor });
    advance(-1);
    expect(attempt.finish(ok)).toEqual({ state: "invalid" });
  });
  it("discards unusable device time without losing authoritative evidence", () => {
    for (const ms of [NaN, Infinity, -1, 1.1, 253402300800000]) {
      const { service, advance } = setup();
      const attempt = service.begin(action, { actor, eventMs: ms });
      advance(125);
      expect(attempt.finish(ok)).toMatchObject({
        state: "ready",
        event: {
          eventAt: null,
          receivedAt: utcTime(t0),
          completedAt: utcTime(t0 + 125),
          durationMs: 125,
        },
      });
    }
  });
  it("does not conflate concurrent attempts, retries of a recording or related requests", () => {
    const { service, advance } = setup();
    const correlationId = randomUUID();
    const a = service.begin(action, { actor, correlationId });
    advance(90);
    const b = service.begin(action, {
      actor: { ...actor, id: 8 },
      correlationId,
    });
    advance(10);
    const r2 = b.finish({ outcome: "denied", reasonCode: "not_allowed" });
    advance(40);
    const r1 = a.finish(ok);
    if (r1.state !== "ready" || r2.state !== "ready") throw Error("invalid");
    expect(r1.event.eventId).not.toBe(r2.event.eventId);
    expect(r1.event).toMatchObject({
      userId: 7,
      durationMs: 140,
      correlationId,
      eventAt: null,
    });
    expect(r2.event).toMatchObject({
      userId: 8,
      durationMs: 10,
      correlationId,
      outcome: "denied",
      afterJson: null,
    });
    expect(a.finish({ outcome: "failure", reasonCode: "conflict" })).toBe(r1);
  });
  it("keeps client times for two interactions received together", () => {
    const { service } = setup();
    const result = [300, 100].map(ms =>
      service
        .begin("inventory.view", { actor, eventMs: t0 - ms })
        .finish({ outcome: "success" })
    );
    expect(result[0]).toMatchObject({
      event: { eventAt: utcTime(t0 - 300), receivedAt: utcTime(t0) },
    });
    expect(result[1]).toMatchObject({
      event: { eventAt: utcTime(t0 - 100), receivedAt: utcTime(t0) },
    });
  });
  it("distinguishes background work, anonymous failures and manual operations", () => {
    const { service } = setup();
    expect(
      service
        .begin("system.job", { actor: { kind: "system" } })
        .finish({ outcome: "success" })
    ).toMatchObject({
      event: { actorKind: "system", userId: null, roleSnapshot: null },
    });
    expect(
      service
        .begin("auth.login", { actor: { kind: "anonymous" } })
        .finish({ outcome: "failure", reasonCode: "invalid_credentials" })
    ).toMatchObject({ event: { actorKind: "anonymous", outcome: "failure" } });
    expect(
      service.begin(action, { actor: { kind: "anonymous" } }).finish(ok).state
    ).toBe("invalid");
    expect(service.begin("system.job", { actor }).finish(ok).state).toBe(
      "invalid"
    );
    expect(
      service
        .begin(action, { actor })
        .finish({ outcome: "not_completed", reasonCode: "conflict" })
    ).toMatchObject({ event: { outcome: "not_completed" } });
  });
  it("refuses unregistered actions, credentials, raw errors, arbitrary fields and unsafe result claims", () => {
    const { service } = setup();
    for (const name of ["other.action", "toString", "__proto__"])
      expect(service.begin(name, { actor }).finish(ok)).toEqual({
        state: "invalid",
      });
    for (const bad of [
      { actor: { ...actor, id: 0 } },
      { actor: { ...actor, id: 2147483648 } },
      { actor: { ...actor, role: "bad_role" } },
      { actor, sessionTraceId: "cookie=value" },
      { actor, password: "private" },
      { actor, tabCode: "anything" },
    ]) {
      expect(service.begin(action, bad as never).finish(ok)).toEqual({
        state: "invalid",
      });
    }
    for (const bad of [
      { outcome: "success" },
      { ...ok, after: { token: "private" } },
      { ...ok, before: { status: "private" } },
      { ...ok, after: { quantity: NaN } },
      { ...ok, referenceNumber: "https://example.org/secret" },
      { ...ok, error: "raw failure" },
      { ...ok, outcome: "failure", reasonCode: "conflict" },
      { outcome: "failure", reasonCode: "private" },
      { outcome: "failure" },
      { outcome: "success", entityId: 2, reasonCode: "not_allowed" },
    ])
      expect(service.begin(action, { actor }).finish(bad as never)).toEqual({
        state: "invalid",
      });
  });
});

describe("append-only storage contract", () => {
  it("never exposes database errors or mistakes duplicate delivery for another insertion", async () => {
    const record = example();
    for (const err of [
      { code: "ER_DUP_ENTRY" },
      { cause: { errno: 1062 } },
      new Error("private connection detail"),
    ]) {
      const execute = vi.fn().mockRejectedValue(err);
      expect(await record.appendTo({ execute })).toBe(
        err instanceof Error ? "unavailable" : "duplicate"
      );
      expect(execute).toHaveBeenCalledTimes(1);
    }
  });
  it("binds all columns, rejects duplicate events and honors the caller's transaction", async () => {
    const ddl = readFileSync(
      "docs/timestamp-audit/phase2-table.manual.sql",
      "utf8"
    );
    expect(ddl).not.toMatch(/\b(ALTER|TRUNCATE|DROP|UPDATE|DELETE|INSERT)\b/i);
    const cols = Array.from(ddl.matchAll(/^  `(\w+)` [^\n]+/gm), m => m[1]);
    expect(cols.length).toBe(22);
    const db = new DatabaseSync(":memory:");
    const dialect = new MySqlDialect();
    const executor = {
      execute: async (statement: SQL) => {
        const { sql, params } = dialect.sqlToQuery(statement);
        expect(sql).toMatch(/^INSERT INTO timestamp_audit_events/);
        expect(sql).not.toContain(ok.referenceNumber);
        expect(
          sql
            .match(/\(([^)]+)\)/)?.[1]
            .split(",")
            .map(s => s.trim())
        ).toEqual(cols);
        expect(params).toHaveLength(cols.length);
        const { changes } = db
          .prepare(sql)
          .run(...(params as (string | number | null)[]));
        return [{ affectedRows: Number(changes), warningStatus: 0 }, undefined];
      },
    };
    try {
      db.exec(
        "CREATE TABLE timestamp_audit_events (" +
          cols
            .map(c => c + (c === "eventId" ? " TEXT PRIMARY KEY" : ""))
            .join(",") +
          ")"
      );
      const all = () =>
        db.prepare("SELECT * FROM timestamp_audit_events").all();
      const record = example();
      db.exec("BEGIN");
      expect(await record.appendTo(executor)).toBe("inserted");
      expect(all()).toHaveLength(1);
      db.exec("ROLLBACK");
      expect(all()).toHaveLength(0);
      db.exec("BEGIN");
      expect(await record.appendTo(executor)).toBe("inserted");
      db.exec("COMMIT");
      expect(all()[0]).toMatchObject({
        eventId: record.event.eventId,
        correlationId: record.event.eventId,
        entityId: 42,
        userId: 7,
        eventAt: null,
        receivedAt: utcTime(t0),
        outcome: "success",
        referenceNumber: ok.referenceNumber,
      });
      // SQLite's constraint error does not carry MySQL's duplicate code.
      expect(await record.appendTo(executor)).toBe("unavailable");
      expect(all()).toHaveLength(1);
      expect(await example().appendTo(executor)).toBe("inserted");
      expect(all()).toHaveLength(2);
    } finally {
      db.close();
    }
  });
});
