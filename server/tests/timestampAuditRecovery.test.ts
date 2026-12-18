import { randomBytes, randomUUID } from "node:crypto";
import {
  mkdtemp,
  open,
  readFile,
  readdir,
  realpath,
  rmdir,
  unlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openJournal } from "../services/timestamp-audit/journal";
import {
  recoverableQueue,
  recoveryOptions,
  type Recovery,
} from "../services/timestamp-audit/recovery";
import { createTimestampAudit } from "../services/timestamp-audit/service";
import { createAuditWriter } from "../services/timestamp-audit/writer";

const receipt = [{ affectedRows: 1, warningStatus: 0 }, undefined];
const dialect = new MySqlDialect();
let options: Recovery;
const files = () => readdir(options.directory);
function stamp(ui = false) {
  const action = ui ? "ui.Inventory.button" : "operationalIssues.approve";
  const service = createTimestampAudit({
    enabled: true,
    policies: {
      [action]: {
        category: ui ? "activity" : "transaction",
        entityType: "operational_issue",
        statuses: ["approved"],
      },
    },
  });
  const ready = service
    .begin(action, {
      actor: { kind: "user", id: 12, role: "warehouse" },
      sessionTraceId: randomUUID(),
    })
    .finish({
      outcome: "success",
      entityId: 19,
      referenceNumber: "OPR-2026-120062",
      after: { status: "approved", quantity: 7 },
    });
  if (ready.state !== "ready") throw Error("test setup");
  return ready;
}
const name = (id: string) => join(options.directory, id + ".ta1");
async function until(check: () => boolean | Promise<boolean>) {
  for (let n = 0; n < 300; n++) {
    if (await check()) return;
    await pause(5);
  }
  throw Error("expected audit state");
}
beforeEach(async () => {
  options = {
    directory: await realpath(
      await mkdtemp(join(tmpdir(), "cmms-test-journal-"))
    ),
    key: randomBytes(32).toString("hex"),
    allowActivity: () => true,
  };
});
afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  for (const file of await files()) await unlink(join(options.directory, file));
  await rmdir(options.directory);
});

describe("optional timestamp journal", () => {
  it("requires both explicit flags, leaving the original writer inert", async () => {
    const env = {
      TIMESTAMP_AUDIT_RECOVERY_DIR: options.directory,
      TIMESTAMP_AUDIT_RECOVERY_KEY: options.key,
    };
    for (const flags of [
      {},
      { TIMESTAMP_AUDIT_ENABLED: "true" },
      { TIMESTAMP_AUDIT_RECOVERY_ENABLED: "true" },
      {
        TIMESTAMP_AUDIT_ENABLED: "true",
        TIMESTAMP_AUDIT_RECOVERY_ENABLED: "1",
      },
    ])
      expect(
        recoveryOptions({ ...env, ...flags }, options.allowActivity)
      ).toBeUndefined();
    expect(
      recoveryOptions(
        {
          ...env,
          TIMESTAMP_AUDIT_ENABLED: "true",
          TIMESTAMP_AUDIT_RECOVERY_ENABLED: "true",
        },
        options.allowActivity
      )
    ).toEqual(options);
    const entry = stamp();
    await (await openJournal(options)).stage(entry.event);
    const connect = vi.fn();
    createAuditWriter(connect);
    await pause(15);
    expect(connect).not.toHaveBeenCalled();
    expect(await files()).toHaveLength(1);
  });
  it("refuses relative or absent locations and malformed keys without creating paths", async () => {
    for (const bad of [
      { directory: "." },
      { directory: join(options.directory, "missing") },
      { key: "bad" },
    ])
      await expect(openJournal({ ...options, ...bad })).rejects.toBeDefined();
    expect(await files()).toEqual([]);
  });
  it("only stages finalized fields and authenticates the ID, bytes and key", async () => {
    const journal = await openJournal(options);
    const { event } = stamp();
    await expect(
      journal.stage({ ...event, rawRequest: "private" } as typeof event)
    ).rejects.toBeDefined();
    expect(await files()).toEqual([]);
    expect(await journal.stage(event)).toBe(true);
    await expect(journal.stage(event)).rejects.toBeDefined();
    const original = await readFile(name(event.eventId));
    expect(original.includes(event.referenceNumber!)).toBe(false);
    expect(original.includes(event.action)).toBe(false);
    const copy = randomUUID();
    await writeFile(name(copy), original);
    await expect(journal.read(copy)).rejects.toBeDefined();
    const wrong = await openJournal({
      ...options,
      key: randomBytes(32).toString("hex"),
    });
    await expect(wrong.read(event.eventId)).rejects.toBeDefined();
    const restored = await journal.read(event.eventId);
    expect(Object.isFrozen(restored)).toBe(true);
    expect(restored).toEqual(event);
    original[15] = original[15]! ^ 1;
    await writeFile(name(event.eventId), original);
    await expect(journal.read(event.eventId)).rejects.toBeDefined();
  });
  it("queues independently of a stalled executor and acknowledges only after confirmed insertion", async () => {
    const first = stamp(),
      second = stamp();
    let release!: () => void;
    const blocked = new Promise<void>(resolve => {
      release = resolve;
    });
    const execute = vi
      .fn()
      .mockImplementationOnce(async () => {
        await blocked;
        return receipt;
      })
      .mockResolvedValue(receipt);
    const warn = vi.fn();
    const writer = createAuditWriter(async () => ({ execute }), warn, options);
    expect(writer.enqueue(first)).toBeUndefined();
    await until(() => execute.mock.calls.length === 1);
    expect(await files()).toEqual([first.event.eventId + ".ta1"]);
    writer.enqueue(second);
    await until(async () => (await files()).length === 2);
    expect(execute).toHaveBeenCalledOnce();
    release();
    await until(async () => (await files()).length === 0);
    expect(execute).toHaveBeenCalledTimes(2);
    expect(warn).not.toHaveBeenCalled();
  });
  it("replays immutable values on startup, skips unrelated files and cleans a duplicate after lost acknowledgement", async () => {
    const journal = await openJournal(options);
    const first = stamp(),
      second = stamp();
    const expected = vi.fn().mockResolvedValue(receipt);
    for (const e of [first, second]) {
      await journal.stage(e.event);
      await e.appendTo({ execute: expected });
    }
    await writeFile(join(options.directory, "unrelated.txt"), "keep");
    const execute = vi
      .fn()
      .mockRejectedValueOnce({ cause: { errno: 1062 } })
      .mockResolvedValue(receipt);
    const report = vi.fn();
    createAuditWriter(async () => ({ execute }), report, options);
    await until(async () => (await files()).length === 1);
    expect(await files()).toEqual(["unrelated.txt"]);
    const bound = (mock: typeof execute) =>
      mock.mock.calls
        .map(([s]) => dialect.sqlToQuery(s))
        .sort((a, b) => String(a.params[0]).localeCompare(String(b.params[0])));
    expect(bound(execute)).toEqual(bound(expected));
    expect(report.mock.calls).toEqual([["duplicate"]]);
  });
  it("honors the UI gate during recovery and leaves disabled UI events intact", async () => {
    const journal = await openJournal(options);
    const ui = stamp(true),
      action = stamp();
    await journal.stage(ui.event);
    await journal.stage(action.event);
    const execute = vi.fn().mockResolvedValue(receipt);
    const allowActivity = vi.fn(() => false);
    createAuditWriter(async () => ({ execute }), vi.fn(), {
      ...options,
      allowActivity,
    });
    await until(
      async () =>
        allowActivity.mock.calls.length === 1 && (await files()).length === 1
    );
    expect(execute).toHaveBeenCalledOnce();
    expect(await files()).toEqual([ui.event.eventId + ".ta1"]);
  });
  it("retains ambiguous and terminal results for review instead of replaying them after restart", async () => {
    const warn = vi.fn();
    const execute = vi.fn().mockResolvedValueOnce([]).mockRejectedValueOnce({
      code: "ER_ACCESS_DENIED_ERROR",
      message: "private",
    });
    const writer = createAuditWriter(async () => ({ execute }), warn, options);
    writer.enqueue(stamp());
    writer.enqueue(stamp());
    await until(
      () => warn.mock.calls.filter(([c]) => c === "recovery_held").length === 2
    );
    expect((await files()).every(f => f.endsWith(".ta1.held"))).toBe(true);
    expect((await openJournal(options)).pending).toEqual([]);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("private");
  });
  it("keeps corrupt, oversized and incomplete records isolated while continuing recovery", async () => {
    const journal = await openJournal(options);
    await journal.stage(stamp().event);
    for (const value of [
      Buffer.alloc(0),
      randomBytes(120),
      Buffer.alloc(16385),
    ])
      await writeFile(name(randomUUID()), value);
    const warn = vi.fn();
    const execute = vi.fn().mockResolvedValue(receipt);
    createAuditWriter(async () => ({ execute }), warn, options);
    await until(
      async () => warn.mock.calls.length === 3 && (await files()).length === 3
    );
    expect(execute).toHaveBeenCalledOnce();
    expect(warn.mock.calls).toEqual(Array(3).fill(["recovery_unreadable"]));
  });
  it("retries a retained event after a prolonged outage without new user activity", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const warn = vi.fn();
    const execute = vi.fn().mockResolvedValue(receipt);
    const connect = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ execute });
    const entry = stamp();
    const writer = createAuditWriter(connect, warn, options);
    writer.enqueue(entry);
    await until(() => warn.mock.calls.length > 0);
    await vi.advanceTimersByTimeAsync(1250);
    expect(connect).toHaveBeenCalledTimes(3);
    expect(warn).toHaveBeenCalledWith("recovery_pending");
    expect(await files()).toEqual([entry.event.eventId + ".ta1"]);
    await vi.advanceTimersByTimeAsync(59_999);
    expect(connect).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(1);
    await until(async () => (await files()).length === 0);
    expect(connect).toHaveBeenCalledTimes(4);
    expect(execute).toHaveBeenCalledOnce();
    expect(dialect.sqlToQuery(execute.mock.calls[0]![0]).params[0]).toBe(
      entry.event.eventId
    );
  });
  it("continues normal audit delivery if the configured journal is unavailable", async () => {
    const execute = vi.fn().mockResolvedValue(receipt),
      warn = vi.fn();
    const writer = createAuditWriter(async () => ({ execute }), warn, {
      ...options,
      directory: join(options.directory, "not-created"),
    });
    writer.enqueue(stamp());
    await until(() => execute.mock.calls.length === 1);
    expect(warn.mock.calls).toEqual([["recovery_unavailable"]]);
    expect(await files()).toEqual([]);
  });
  it("retains a stamp when a duplicate error occurred before any INSERT", async () => {
    const entry = stamp();
    const warn = vi.fn();
    const writer = createAuditWriter(
      async () => {
        throw { errno: 1062 };
      },
      warn,
      options
    );
    writer.enqueue(entry);
    await until(() =>
      warn.mock.calls.some(([code]) => code === "recovery_held")
    );
    expect(await files()).toEqual([entry.event.eventId + ".ta1.held"]);
    expect(warn).not.toHaveBeenCalledWith("duplicate");
    const reopened = await openJournal(options);
    await expect(reopened.stage(entry.event)).rejects.toBeDefined();
  });

  it("keeps a complete record in review after a sync failure and ambiguous acknowledgement", async () => {
    const probe = await open(join(options.directory, "probe"), "wx");
    const sync = vi
      .spyOn(Object.getPrototypeOf(probe), "sync")
      .mockRejectedValueOnce(Error("private"));
    await probe.close();
    const execute = vi.fn().mockResolvedValue([]);
    const warn = vi.fn();
    const entry = stamp();
    createAuditWriter(async () => ({ execute }), warn, options).enqueue(entry);
    await until(() =>
      warn.mock.calls.some(([code]) => code === "recovery_held")
    );
    expect(sync).toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith("recovery_write_failed");
    expect(execute).toHaveBeenCalledOnce();
    expect(await files()).toContain(entry.event.eventId + ".ta1.held");
    expect((await openJournal(options)).pending).toEqual([]);
  });

  it("round-trips approved PMV2 and PSCM references using their existing rules", async () => {
    const journal = await openJournal(options);
    for (const [action, entityType, result] of [
      [
        "pmv2.monitoring.updateSlaRule",
        "pmv2_sla_rule",
        { referenceNumber: "SLA-TEAM" },
      ],
      [
        "pscmDraftPricing.price",
        "pscm_draft_pricing",
        {
          referenceNumber: "MR-123",
          entityId: 23,
          after: { status: "draft_price_acknowledged" },
        },
      ],
    ] as const) {
      const service = createTimestampAudit({
        enabled: true,
        policies: {
          [action]: {
            category: "transaction",
            entityType,
            statuses: ["draft_price_acknowledged"],
          },
        },
      });
      const ready = service
        .begin(action, { actor: { kind: "user", role: "owner", id: 12 } })
        .finish({ outcome: "success", ...result });
      if (ready.state !== "ready") throw Error("invalid test event");
      await journal.stage(ready.event);
      expect(await journal.read(ready.event.eventId)).toEqual(ready.event);
    }
  });

  it("does not claim or remove a conflicting pre-existing file", async () => {
    const entry = stamp();
    const warn = vi.fn(),
      execute = vi.fn().mockResolvedValue(receipt);
    await writeFile(name(entry.event.eventId), "existing");
    const writer = createAuditWriter(async () => ({ execute }), warn, options);
    writer.enqueue(entry);
    await until(
      () => execute.mock.calls.length === 1 && warn.mock.calls.length >= 2
    );
    expect(warn).toHaveBeenCalledWith("recovery_write_failed");
    expect(warn).toHaveBeenCalledWith("recovery_unreadable");
    expect(await readFile(name(entry.event.eventId), "utf8")).toBe("existing");
  });
  it("finishes a short read and stops safely at unexpected EOF", async () => {
    const journal = await openJournal(options);
    const { event } = stamp();
    await journal.stage(event);
    const handle = await open(name(event.eventId), "r");
    const prototype = Object.getPrototypeOf(handle);
    const original = prototype.read;
    await handle.close();
    const read = vi.spyOn(prototype, "read").mockImplementationOnce(function (
      this: unknown,
      ...args: unknown[]
    ) {
      return original.call(this, args[0], args[1], 13, args[3]);
    });
    expect(await journal.read(event.eventId)).toEqual(event);
    expect(read).toHaveBeenCalledTimes(2);
    read.mockResolvedValueOnce({ bytesRead: 0 });
    await expect(journal.read(event.eventId)).rejects.toBeDefined();
    expect(read).toHaveBeenCalledTimes(3);
    expect(await files()).toEqual([event.eventId + ".ta1"]);
  });

  it("pauses the startup backlog on an outage and drains all original IDs after recovery", async () => {
    const journal = await openJournal(options);
    const entries = [stamp(), stamp(true), stamp()];
    for (const e of entries) await journal.stage(e.event);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const warn = vi.fn();
    const execute = vi.fn().mockResolvedValue(receipt);
    const connect = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ execute });
    createAuditWriter(connect, warn, options);
    await until(() => warn.mock.calls.some(([c]) => c === "retrying"));
    await vi.advanceTimersByTimeAsync(1250);
    expect(connect).toHaveBeenCalledTimes(3);
    expect(await files()).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(59_999);
    expect(connect).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(1);
    await until(async () => (await files()).length === 0);
    expect(
      execute.mock.calls
        .map(([statement]) => dialect.sqlToQuery(statement).params[0])
        .sort()
    ).toEqual(entries.map(e => e.event.eventId).sort());
    expect(connect).toHaveBeenCalledTimes(6);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stages actions before queued UI entries and gives the interface a turn after eight actions", async () => {
    const ui = stamp(true);
    const actions = Array.from({ length: 9 }, () => stamp());
    const execute = vi.fn().mockResolvedValue(receipt);
    const writer = createAuditWriter(
      async () => ({ execute }),
      vi.fn(),
      options
    );
    writer.enqueue(ui, "interface");
    for (const entry of actions) writer.enqueue(entry);
    await until(
      async () =>
        execute.mock.calls.length === 10 && (await files()).length === 0
    );
    expect(
      execute.mock.calls.map(([s]) => dialect.sqlToQuery(s).params[0])
    ).toEqual(
      [...actions.slice(0, 8), ui, actions[8]!].map(e => e.event.eventId)
    );
  });

  it("preserves a disk slot for an action under UI pressure without dropping the displaced gesture", async () => {
    const ui = stamp(true),
      older = stamp(true),
      action = stamp();
    const warn = vi.fn(),
      submitted: string[] = [];
    const queue = recoverableQueue(
      options,
      (entry, _lane, done) => {
        submitted.push(entry.event!.eventId);
        done?.("inserted");
      },
      warn,
      2,
      8
    );
    queue(older, "interface");
    queue(ui, "interface");
    queue(action);
    await until(
      async () => submitted.length === 3 && (await files()).length === 0
    );
    expect(submitted).toEqual([
      ui.event.eventId,
      action.event.eventId,
      older.event.eventId,
    ]);
    expect(warn.mock.calls).toEqual([["recovery_bypass"]]);
  });
});
