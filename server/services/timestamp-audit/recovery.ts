import type { AuditEvent } from "./service";
import type { JournalOptions, openJournal } from "./journal";
import { appendEvent, type AppendResult } from "./store";
import type { Entry, Lane, Warning } from "./writer";

type Journal = Awaited<ReturnType<typeof openJournal>>;
export type Delivery = AppendResult | "deferred";
type Submit = (
  entry: Entry,
  lane: Lane,
  done?: (result: Delivery) => void
) => void;
export type Recovery = JournalOptions & { allowActivity: () => boolean };

export function recoveryOptions(
  env: NodeJS.ProcessEnv,
  allowActivity: () => boolean
): Recovery | undefined {
  if (
    env.TIMESTAMP_AUDIT_ENABLED !== "true" ||
    env.TIMESTAMP_AUDIT_RECOVERY_ENABLED !== "true"
  )
    return;
  return {
    directory: env.TIMESTAMP_AUDIT_RECOVERY_DIR ?? "",
    key: env.TIMESTAMP_AUDIT_RECOVERY_KEY ?? "",
    allowActivity,
  };
}

// One private journal per process. Only persisted IDs wait for a later cycle.
// The original writer remains solely responsible for SQL, priority and short retries.
export function recoverableQueue(
  options: Recovery,
  submit: Submit,
  warn: (code: Warning) => void,
  capacity: number,
  maxActionBurst: number
) {
  let journal: Journal | undefined;
  const waiting = new Set<string>();
  let recovering = false;
  let wakeup: ReturnType<typeof setTimeout> | undefined;

  function defer(id: string) {
    waiting.add(id);
    if (!recovering && !wakeup) {
      wakeup = setTimeout(() => {
        wakeup = undefined;
        void recover();
      }, 60_000);
      wakeup.unref();
    }
  }

  async function settle(id: string, result: Delivery) {
    try {
      if (result === "deferred" || result === "retryable") {
        defer(id);
        warn("recovery_pending");
      } else if (result === "inserted" || result === "duplicate") {
        await journal!.acknowledge(id);
      } else {
        // Ambiguous acknowledgements and permanent errors need human review.
        await journal!.hold(id);
        warn("recovery_held");
      }
    } catch {
      warn("recovery_cleanup");
    }
  }

  async function recover() {
    if (!journal || recovering) return;
    recovering = true;
    try {
      // Take a snapshot so new failures cannot loop back in this cycle.
      for (const id of Array.from(waiting)) {
        waiting.delete(id);
        let event: AuditEvent;
        try {
          event = await journal.read(id);
        } catch {
          // Keep the original for manual inspection or recovery with the correct key.
          warn("recovery_unreadable");
          continue;
        }
        const lane = event.category === "activity" ? "interface" : "action";
        if (lane === "interface" && !options.allowActivity()) continue;
        const result = await new Promise<Delivery>(resolve =>
          submit(
            { event, appendTo: db => appendEvent(db, event) },
            lane,
            resolve
          )
        );
        await settle(id, result);
        // A prolonged outage should not cause a burst of replay attempts.
        if (result === "retryable" || result === "deferred") break;
      }
    } catch {
      warn("recovery_unavailable");
    } finally {
      recovering = false;
      const first = waiting.values().next();
      if (!first.done) defer(first.value);
    }
  }

  let stageCount = 0;
  const ready = import("./journal")
    .then(async ({ openJournal }) => {
      journal = await openJournal(options);
      for (const id of journal.pending) waiting.add(id);
      journal.pending.length = 0;
      void recover();
    })
    .catch(() => {
      warn("recovery_unavailable");
    });

  // Disk and database queues are independent. Neither blocks the caller.
  type Staged = { entry: Entry; event: AuditEvent; lane: Lane };
  const actions: Staged[] = [];
  const activity: Staged[] = [];
  let draining = false;

  async function stage({ entry, event, lane }: Staged) {
    if (!journal) return submit(entry, lane);
    let saved = false;
    try {
      const status = await journal.stage(event);
      if (status === "unsynced") warn("recovery_write_failed");
      saved = status !== false;
      if (!saved) warn("recovery_full");
    } catch {
      warn("recovery_write_failed");
    }
    if (!saved) return submit(entry, lane);
    submit(entry, lane, result => {
      void settle(event.eventId, result);
    });
  }

  async function drain() {
    await ready;
    let burst = 0;
    while (actions.length || activity.length) {
      const next =
        actions.length && (!activity.length || burst < maxActionBurst)
          ? actions
          : activity;
      burst = next === actions ? Math.min(burst + 1, maxActionBurst) : 0;
      const pending = next.shift()!;
      try {
        await stage(pending);
      } catch {
        warn("recovery_unavailable");
      } finally {
        stageCount--;
      }
    }
    draining = false;
  }

  return function enqueue(entry: Entry, lane: Lane = "action") {
    const event = entry.event;
    if (
      !event ||
      (stageCount >= capacity && (lane !== "action" || !activity.length))
    ) {
      warn("recovery_bypass");
      return submit(entry, lane);
    }
    // Keep the in-flight write. Only the last waiting UI event can give up
    // its disk slot, and it still gets the usual in-memory delivery attempt.
    const displaced = stageCount >= capacity ? activity.pop() : undefined;
    if (!displaced) stageCount++;
    (lane === "action" ? actions : activity).push({ entry, event, lane });
    if (displaced) {
      warn("recovery_bypass");
      submit(displaced.entry, displaced.lane);
    }
    if (!draining) {
      draining = true;
      void drain();
    }
  };
}
