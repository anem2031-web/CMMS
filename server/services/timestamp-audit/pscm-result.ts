// Server-only evidence, keyed by this call's result. No extra fields on the
// public reply, no trace on a transaction that throws and no retained row.
type Evidence = Readonly<{
  replayed: boolean;
  draftNumber?: string;
  revision?: number;
}>;
const results = new WeakMap<object, Evidence>();

export function notePscmResult<T extends object>(
  reply: T,
  replayed: boolean,
  draft?: { number: string; revision: number }
): T {
  if (process.env.TIMESTAMP_AUDIT_ENABLED === "true") {
    try {
      results.set(
        reply,
        draft
          ? { replayed, draftNumber: draft.number, revision: draft.revision }
          : { replayed }
      );
    } catch {
      // The original result must reach the caller even if telemetry fails.
    }
  }
  return reply;
}

export function pscmEvidence(reply: unknown) {
  return reply !== null && typeof reply === "object"
    ? results.get(reply)
    : undefined;
}
