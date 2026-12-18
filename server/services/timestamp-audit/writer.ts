import {
  classifyAppendError,
  type AppendResult,
  type AuditExecutor,
} from "./store";

import type { AuditEvent } from "./service";
import { recoverableQueue, type Delivery, type Recovery } from "./recovery";

export type Entry = {
  event?: AuditEvent;
  appendTo(db: AuditExecutor): Promise<AppendResult>;
};
export type Lane = "action" | "interface";
type Pending = {
  entry: Entry;
  retries: number;
  done?: (result: Delivery) => void;
};
export type Warning =
  | "recovery_bypass"
  | "recovery_unavailable"
  | "recovery_full"
  | "recovery_write_failed"
  | "recovery_pending"
  | "recovery_held"
  | "recovery_cleanup"
  | "recovery_unreadable"
  | "unavailable"
  | "full"
  | "invalid"
  | "unlinked"
  | "duplicate"
  | "unverified"
  | "retrying"
  | "evicted_interface"
  | "stalled";
type Report = (code: Warning) => void;

const capacity = 256;
const maxActionBurst = 8;
const retryDelays = [250, 1000] as const;
const warningWindow = 60_000;

// The only retried operation is the same immutable stamp's appendTo.
// One outstanding write per process, including while a driver call is stalled.
export function createAuditWriter(
  getExecutor: () => Promise<AuditExecutor | null>,
  report?: Report,
  recovery?: Recovery
) {
  const actions: Pending[] = [];
  const activity: Pending[] = [];
  const lastWarning = new Map<Warning, number>();
  let totals: Partial<Record<Warning, number>> | undefined;
  let running = false;
  let active = false;
  let consecutiveActions = 0;

  function warn(code: Warning) {
    try {
      if (report) {
        void Promise.resolve(report(code)).catch(() => {});
        return;
      }
      // Keep exact counts even when identical warnings are throttled.
      if (!totals) {
        totals = {};
        setTimeout(() => {
          const counts = totals;
          totals = undefined;
          try {
            console.warn("[TimestampAudit]", "delivery_summary", counts);
          } catch {
            // Diagnostic output is best effort.
          }
        }, warningWindow).unref();
      }
      totals[code] = (totals[code] ?? 0) + 1;
      const now = Date.now();
      const last = lastWarning.get(code);
      if (last !== undefined && now >= last && now - last < warningWindow)
        return;
      lastWarning.set(code, now);
      console.warn("[TimestampAudit]", code);
    } catch {
      // Even a failing logger is not a business failure.
    }
  }

  async function attempt(entry: Entry): Promise<AppendResult> {
    // Alert only. Releasing this slot before the driver settles could start a
    // second insert while the first one still owns a pool connection.
    const watchdog = setTimeout(() => warn("stalled"), 10_000);
    watchdog.unref();
    let submitted = false;
    try {
      const db = await getExecutor();
      if (!db) return "retryable";
      submitted = true;
      return await entry.appendTo(db);
    } catch (error) {
      const result = classifyAppendError(error);
      // An acquisition error cannot acknowledge this event's INSERT.
      return !submitted && result === "duplicate" ? "unavailable" : result;
    } finally {
      clearTimeout(watchdog);
    }
  }

  async function drain() {
    while (actions.length || activity.length) {
      const next =
        actions.length &&
        (!activity.length || consecutiveActions < maxActionBurst)
          ? actions
          : activity;
      consecutiveActions =
        next === actions ? Math.min(consecutiveActions + 1, maxActionBurst) : 0;
      const pending = next.shift()!;
      active = true;
      const result = await attempt(pending.entry);
      active = false;
      if (result === "retryable") {
        const delay = retryDelays[pending.retries];
        if (delay !== undefined) {
          pending.retries++;
          next.unshift(pending);
          warn("retrying");
          // Cool down the shared executor, then select the lane again. A
          // waiting UI retry cannot block a newly arrived action indefinitely.
          await new Promise<void>(resolve =>
            setTimeout(resolve, delay).unref()
          );
          continue;
        }
        warn("unavailable");
      } else if (result !== "inserted") warn(result);
      pending.done?.(result);
    }
    consecutiveActions = 0;
    running = false;
  }

  function submit(
    entry: Entry,
    lane: Lane = "action",
    done?: (result: Delivery) => void
  ) {
    const isAction = lane === "action";
    const full = actions.length + activity.length + Number(active) >= capacity;
    if (full) {
      if (!isAction || !activity.length) {
        done?.("deferred");
        return warn("full");
      }
      activity.pop()?.done?.("deferred");
    }
    (isAction ? actions : activity).push({ entry, retries: 0, done });
    if (full) warn("evicted_interface");
    if (!running) {
      running = true;
      setImmediate(() => {
        void drain();
      });
    }
  }
  const enqueue = recovery
    ? recoverableQueue(recovery, submit, warn, capacity, maxActionBurst)
    : (entry: Entry, lane?: Lane) => submit(entry, lane);
  return { enqueue, warn };
}
