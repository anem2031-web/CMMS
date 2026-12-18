import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { constants } from "node:fs";
import {
  lstat,
  open,
  opendir,
  realpath,
  rename,
  unlink,
} from "node:fs/promises";
import { isAbsolute, join, parse, resolve } from "node:path";
import { z } from "zod";
import { APP_ROLE } from "../../../shared/roles";
import { auditReference, type AuditEvent } from "./service";
import { pscmRule } from "./pscm";
import { pmv2KeyedTarget } from "./pmv2";

const limit = 4096;
const maxBytes = 16 * 1024;
const filename =
  /^([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.ta1(\.held)?$/;
const positive = z.number().int().positive().safe();
const code = z
  .string()
  .max(64)
  .regex(/^[A-Za-z][A-Za-z0-9_]*$/);
const instant = z.string().regex(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d{3}$/);
const snapshot = z
  .string()
  .max(8192)
  .refine(value => {
    try {
      const obj = JSON.parse(value);
      return !!obj && typeof obj === "object" && !Array.isArray(obj);
    } catch {
      return false;
    }
  })
  .nullable();

// Accept only the service's finalized representation. On recovery, authenticate
// the whole record (including snapshots and filename) before parsing any JSON.
const envelope = z
  .strictObject({
    eventId: z.uuidv4(),
    correlationId: z.uuid(),
    sessionTraceId: z.uuid().nullable(),
    actorKind: z.enum(["anonymous", "system", "user"]),
    userId: positive.max(2147483647).nullable(),
    roleSnapshot: z.enum(APP_ROLE).nullable(),
    category: z.enum([
      "transaction",
      "sensitive",
      "activity",
      "document",
      "service",
      "system",
    ]),
    module: code,
    action: z
      .string()
      .max(140)
      .regex(/^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*){1,5}$/),
    tabCode: code.nullable(),
    entityType: code,
    entityId: positive.nullable(),
    referenceNumber: z.string().max(120).nullable(),
    outcome: z.enum(["success", "failure", "denied", "not_completed"]),
    reasonCode: code.nullable(),
    beforeJson: snapshot,
    afterJson: snapshot,
    eventAt: instant.nullable(),
    receivedAt: instant,
    completedAt: instant,
    durationMs: z.number().int().nonnegative().safe(),
    clockReversed: z.boolean(),
  })
  .refine(({ action, entityType, referenceNumber }) => {
    if (referenceNumber === null) return true;
    const pscm = pscmRule(action);
    if (pscm)
      return (
        pscm.entityType === entityType &&
        pscm.reference.safeParse(referenceNumber).success
      );
    if (action === "pmv2.monitoring.updateSlaRule")
      return pmv2KeyedTarget(action, entityType, referenceNumber);
    return auditReference.safeParse(referenceNumber).success;
  });

function requireValid(ok: unknown): asserts ok {
  if (!ok) throw new Error("Invalid timestamp journal");
}

export type JournalOptions = { directory: string; key: string };

// Pre-existing private directory, dedicated to one process on a persistent volume.
// Never create deployment paths, follow a record symlink or overwrite an old entry.
export async function openJournal({ directory, key }: JournalOptions) {
  requireValid(isAbsolute(directory) && /^[a-fA-F0-9]{64}$/.test(key));
  const root = resolve(directory);
  requireValid(root !== parse(root).root && root === (await realpath(root)));
  const stats = await lstat(root);
  requireValid(
    stats.isDirectory() &&
      (process.platform === "win32" ||
        ((stats.mode & 0o077) === 0 && stats.uid === process.getuid?.()))
  );
  const secret = Buffer.from(key, "hex");
  const pending: string[] = [];
  const held = new Set<string>();
  let count = 0;
  for await (const file of await opendir(root)) {
    const match = filename.exec(file.name);
    if (!match) continue;
    requireValid(++count <= limit);
    if (match[2]) held.add(match[1]!);
    else pending.push(match[1]!);
  }

  function filePath(id: string) {
    requireValid(filename.test(id + ".ta1"));
    return join(root, id + ".ta1");
  }
  function context(id: string) {
    return Buffer.from("cmms.timestamp-audit.v1/" + id);
  }

  async function syncDirectory() {
    if (process.platform === "win32") return;
    const parent = await open(root, "r");
    try {
      await parent.sync();
    } finally {
      await parent.close();
    }
  }

  async function stage(event: AuditEvent): Promise<boolean | "unsynced"> {
    if (count >= limit) return false;
    const data = envelope.parse(event);
    const id = data.eventId;
    requireValid(!held.has(id));
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", secret, iv);
    cipher.setAAD(context(id));
    const body = Buffer.concat([
      iv,
      cipher.update(JSON.stringify(data), "utf8"),
      cipher.final(),
      cipher.getAuthTag(),
    ]);
    requireValid(body.length <= maxBytes);
    // Serialized by the recovery queue. Interrupted records remain untrusted
    // and count against the bound; they are never auto-deleted or executed.
    const handle = await open(filePath(id), "wx", 0o600);
    count++;
    let complete = false;
    try {
      try {
        await handle.writeFile(body);
        complete = true;
        await handle.sync();
      } finally {
        await handle.close();
      }
      await syncDirectory();
      return true;
    } catch (error) {
      // The file may already be readable. Keep ownership for acknowledgement
      // or quarantine even when sync/close could not confirm durability.
      if (complete) return "unsynced";
      throw error;
    }
  }

  async function read(id: string): Promise<AuditEvent> {
    const path = filePath(id);
    const stat = await lstat(path);
    requireValid(
      stat.isFile() &&
        stat.nlink === 1 &&
        stat.size > 28 &&
        stat.size <= maxBytes
    );
    const handle = await open(
      path,
      constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0)
    );
    try {
      const opened = await handle.stat();
      requireValid(
        opened.isFile() && opened.ino === stat.ino && opened.size === stat.size
      );
      const body = Buffer.alloc(stat.size);
      // A short read can precede the end of a perfectly valid file.
      let offset = 0;
      while (offset < body.length) {
        const { bytesRead } = await handle.read(
          body,
          offset,
          body.length - offset,
          offset
        );
        requireValid(bytesRead > 0 && bytesRead <= body.length - offset);
        offset += bytesRead;
      }
      const decipher = createDecipheriv(
        "aes-256-gcm",
        secret,
        body.subarray(0, 12)
      );
      decipher.setAAD(context(id));
      decipher.setAuthTag(body.subarray(-16));
      const plain = Buffer.concat([
        decipher.update(body.subarray(12, -16)),
        decipher.final(),
      ]);
      const event = envelope.parse(JSON.parse(plain.toString("utf8")));
      requireValid(event.eventId === id);
      return Object.freeze(event);
    } finally {
      await handle.close();
    }
  }

  return {
    pending: pending.filter(id => !held.has(id)),
    stage,
    read,
    async acknowledge(id: string) {
      await unlink(filePath(id));
      count--;
      await syncDirectory();
    },
    async hold(id: string) {
      const path = filePath(id);
      requireValid(!held.has(id));
      await rename(path, path + ".held");
      held.add(id);
      await syncDirectory();
    },
  };
}
