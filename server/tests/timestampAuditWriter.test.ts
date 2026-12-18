import { setImmediate as tick } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTimestampAudit } from "../services/timestamp-audit/service";
import { createAuditWriter } from "../services/timestamp-audit/writer";
import {
  classifyAppendError,
  type AuditExecutor,
} from "../services/timestamp-audit/store";

const receipt = [{ affectedRows: 1, warningStatus: 0 }, undefined];
const dialect = new MySqlDialect();
function stamp() {
  const action = "operationalIssues.approve";
  const audit = createTimestampAudit({
    enabled: true,
    policies: {
      [action]: { category: "transaction", entityType: "operational_issue" },
    },
  });
  const value = audit
    .begin(action, { actor: { kind: "user", role: "warehouse", id: 7 } })
    .finish({ outcome: "success", entityId: 42 });
  if (value.state !== "ready") throw Error("expected ready event");
  return value;
}
const db = { execute: vi.fn() };
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("single insert acknowledgement", () => {
  it("requires one confirmed insert and no warnings, without reading accessors", async () => {
    const entry = stamp();
    const getter = vi.fn(() => 1);
    for (const value of [
      null,
      [],
      {},
      [receipt[0]],
      [receipt[0], undefined, undefined],
      [[receipt[0]], undefined],
      [{ affectedRows: 1 }, undefined],
      [{ affectedRows: 0, warningStatus: 0 }, undefined],
      [{ affectedRows: 2, warningStatus: 0 }, undefined],
      [{ affectedRows: "1", warningStatus: 0 }, undefined],
      [{ affectedRows: 1, warningStatus: 1 }, undefined],
      [Object.create(receipt[0]!), undefined],
      [
        Object.defineProperty({ warningStatus: 0 }, "affectedRows", {
          get: getter,
        }),
        undefined,
      ],
    ]) {
      const execute = vi.fn().mockResolvedValue(value);
      expect(await entry.appendTo({ execute })).toBe("unverified");
      expect(execute).toHaveBeenCalledOnce();
    }
    expect(getter).not.toHaveBeenCalled();
    expect(await entry.appendTo({ execute: async () => receipt })).toBe(
      "inserted"
    );
  });
  it("classifies only known driver properties and gives duplicates precedence", () => {
    for (const code of [
      "ER_LOCK_DEADLOCK",
      "ER_LOCK_WAIT_TIMEOUT",
      "ER_CON_COUNT_ERROR",
      "ECONNRESET",
      "ETIMEDOUT",
      "ECONNREFUSED",
      "EPIPE",
      "PROTOCOL_CONNECTION_LOST",
    ]) {
      expect(classifyAppendError({ code })).toBe("retryable");
      expect(classifyAppendError({ cause: { code } })).toBe("retryable");
    }
    for (const errno of [1205, 1213, 1040])
      expect(classifyAppendError({ cause: { errno } })).toBe("retryable");
    expect(
      classifyAppendError({ code: "ETIMEDOUT", cause: { errno: 1062 } })
    ).toBe("duplicate");
    const get = vi.fn(() => "ECONNRESET");
    for (const error of [
      new Error("ETIMEDOUT"),
      { code: "ER_ACCESS_DENIED_ERROR" },
      { errno: 1146 },
      null,
      Object.defineProperty({}, "code", { get }),
      new Proxy(
        {},
        {
          getOwnPropertyDescriptor() {
            throw Error("private");
          },
        }
      ),
    ])
      expect(classifyAppendError(error)).toBe("unavailable");
    expect(get).not.toHaveBeenCalled();
  });
  it("never retries an ambiguous acknowledgement, permission or schema error", async () => {
    const execute = vi
      .fn()
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce({ errno: 1146 })
      .mockRejectedValueOnce({ code: "ER_ACCESS_DENIED_ERROR" });
    const warn = vi.fn();
    const writer = createAuditWriter(async () => ({ execute }), warn);
    for (let i = 0; i < 3; i++) writer.enqueue(stamp());
    await tick();
    await vi.advanceTimersByTimeAsync(5000);
    expect(execute).toHaveBeenCalledTimes(3);
    expect(warn.mock.calls).toEqual([
      ["unverified"],
      ["unavailable"],
      ["unavailable"],
    ]);
  });
});

describe("bounded delivery and recovery", () => {
  it("waits 250 then 1000 ms, re-acquires the executor and preserves the original event", async () => {
    const execute = vi.fn().mockResolvedValue(receipt);
    const connect = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce({ code: "ECONNRESET" })
      .mockResolvedValue({ execute });
    const warn = vi.fn();
    const writer = createAuditWriter(connect, warn);
    const entry = stamp();
    writer.enqueue(entry);
    await tick();
    await vi.advanceTimersByTimeAsync(249);
    expect(connect).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1);
    expect(connect).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(999);
    expect(execute).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(connect).toHaveBeenCalledTimes(3);
    expect(execute).toHaveBeenCalledOnce();
    expect(dialect.sqlToQuery(execute.mock.calls[0]![0]).params[0]).toBe(
      entry.event.eventId
    );
    expect(warn.mock.calls).toEqual([["retrying"], ["retrying"]]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("survives a lost acknowledgement without a new event ID or duplicate row", async () => {
    const saved = new Set<unknown>();
    const queries: unknown[][] = [];
    const port: AuditExecutor = {
      async execute(statement) {
        const { params } = dialect.sqlToQuery(statement);
        queries.push(params);
        if (saved.has(params[0])) throw { cause: { errno: 1062 } };
        saved.add(params[0]);
        throw { cause: { code: "ETIMEDOUT" } };
      },
    };
    const warn = vi.fn();
    const writer = createAuditWriter(async () => port, warn);
    const entry = stamp();
    writer.enqueue(entry);
    await tick();
    await vi.advanceTimersByTimeAsync(5000);
    expect(queries).toHaveLength(2);
    expect(queries[0]).toEqual(queries[1]);
    expect(Array.from(saved)).toEqual([entry.event.eventId]);
    expect(warn.mock.calls).toEqual([["retrying"], ["duplicate"]]);
  });

  it("stops after three attempts and continues even if the reporter rejects", async () => {
    const warn = vi.fn(async () => {
      throw Error("logger");
    });
    const writer = createAuditWriter(async () => db, warn);
    const appendTo = vi.fn().mockRejectedValue({ errno: 1205 });
    const later = vi.fn().mockResolvedValue("inserted");
    writer.enqueue({ appendTo });
    writer.enqueue({ appendTo: later });
    await tick();
    await vi.advanceTimersByTimeAsync(1250);
    expect(later).toHaveBeenCalledOnce();
    expect(appendTo).toHaveBeenCalledTimes(3);
    expect(warn.mock.calls).toEqual([
      ["retrying"],
      ["retrying"],
      ["unavailable"],
    ]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("bounds waiting retries, reselects business first and preserves FIFO in each lane", async () => {
    const order: string[] = [];
    const warn = vi.fn();
    const writer = createAuditWriter(async () => db, warn);
    const log = (label: string) => ({
      appendTo: async () => {
        order.push(label);
        return "inserted" as const;
      },
    });
    const ui = vi
      .fn()
      .mockResolvedValueOnce("retryable")
      .mockImplementation(log("ui").appendTo);
    writer.enqueue({ appendTo: ui }, "interface");
    await tick();
    for (let i = 1; i < 256; i++) writer.enqueue(log("ui" + i), "interface");
    writer.enqueue(log("dropped"), "interface");
    for (let i = 1; i <= 9; i++) writer.enqueue(log("action" + i));
    await vi.advanceTimersByTimeAsync(250);
    expect(order.slice(0, 11)).toEqual([
      "action1",
      "action2",
      "action3",
      "action4",
      "action5",
      "action6",
      "action7",
      "action8",
      "ui",
      "action9",
      "ui1",
    ]);
    expect(order).toHaveLength(256);
    expect(order.at(-1)).toBe("ui246");
    expect(
      warn.mock.calls.filter(([code]) => code === "evicted_interface")
    ).toHaveLength(9);
    expect(warn.mock.calls.filter(([code]) => code === "full")).toHaveLength(1);
  });

  it("absorbs 200 events during one blocked write without overlapping inserts or discarding the active UI stamp", async () => {
    const warn = vi.fn();
    const writer = createAuditWriter(async () => db, warn);
    let release!: () => void;
    const first = vi.fn(
      () =>
        new Promise<"inserted">(resolve => {
          release = () => resolve("inserted");
        })
    );
    writer.enqueue({ appendTo: first }, "interface");
    await tick();
    const appendTo = vi.fn().mockResolvedValue("inserted");
    for (let i = 1; i < 200; i++) writer.enqueue({ appendTo });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(first).toHaveBeenCalledOnce();
    expect(appendTo).not.toHaveBeenCalled();
    expect(warn.mock.calls).toEqual([["stalled"]]);
    release();
    await tick();
    expect(appendTo).toHaveBeenCalledTimes(199);
    expect(warn.mock.calls).toEqual([["stalled"]]);
  });

  it("counts 40 offline entries and 80 retries in one safe summary without leaking error details", async () => {
    const out = vi.spyOn(console, "warn").mockImplementation(() => {});
    const connect = vi
      .fn()
      .mockRejectedValue({ code: "ECONNREFUSED", message: "private SQL" });
    const writer = createAuditWriter(connect);
    for (let i = 0; i < 40; i++) writer.enqueue(stamp());
    await tick();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(connect).toHaveBeenCalledTimes(120);
    expect(out.mock.calls).toEqual([
      ["[TimestampAudit]", "retrying"],
      ["[TimestampAudit]", "unavailable"],
      [
        "[TimestampAudit]",
        "delivery_summary",
        { retrying: 80, unavailable: 40 },
      ],
    ]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
