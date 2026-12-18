import { performance } from "node:perf_hooks";

export type AuditClock = {
  now: () => number;
  elapsed: () => number;
};

export const systemClock: AuditClock = {
  now: Date.now,
  elapsed: () => performance.now(),
};

export const MAX_UTC_MS = 253402300799999;

// DATETIME(3) is always passed as explicit UTC text, independent of the host zone.
export function utcTime(ms: number): string {
  if (!Number.isSafeInteger(ms) || ms < 0 || ms > MAX_UTC_MS) {
    throw new RangeError("Invalid audit instant");
  }
  return new Date(ms).toISOString().replace("T", " ").slice(0, 23);
}

export function riyadhTime(utc: string): string {
  const ms = Date.parse(utc.replace(" ", "T") + "Z");
  if (utcTime(ms) !== utc) throw new RangeError("Invalid UTC audit time");
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Riyadh",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(ms).map(part => [part.type, part.value])
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}.${utc.slice(-3)}`;
}

export function startTiming(clock: AuditClock) {
  const receivedMs = clock.now();
  const receivedAt = utcTime(receivedMs);
  const started = clock.elapsed();
  // Client-reported time is optional evidence. It never drives the server duration.
  return (eventMs?: number) => {
    const completedMs = clock.now();
    const duration = clock.elapsed() - started;
    if (
      !Number.isFinite(duration) ||
      duration < 0 ||
      !Number.isSafeInteger(Math.round(duration))
    ) {
      throw new RangeError("Invalid elapsed audit time");
    }
    return {
      eventAt: eventMs === undefined ? null : utcTime(eventMs),
      receivedAt,
      completedAt: utcTime(completedMs),
      durationMs: Math.round(duration),
      clockReversed: completedMs < receivedMs,
    };
  };
}
