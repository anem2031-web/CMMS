import { z } from "zod";
import { utcTime } from "../timestamp-audit/clock.ts";

const id = z.number().int().positive().max(2147483647);
export const custodyInput = z.object({
  idempotencyKey: z.string().uuid().transform(s => s.toLowerCase()),
  delegateId: id,
  receiptIds: z.array(id).min(1).max(18),
  lateReceiptIds: z.array(id).default([]),
  notes: z.string().trim().max(10000).default(""),
  photos: z.array(z.object({
    kind: z.enum(["invoice", "return_notice"]),
    sourceId: id,
    fileKey: z.string().max(500),
  }).strict()).min(1),
}).strict().superRefine((input, ctx) => {
  const all = [...input.receiptIds, ...input.lateReceiptIds];
  if (new Set(all).size !== all.length)
    ctx.addIssue({ code: "custom", message: "تكرر سند الاستلام في الكشف." });
  const keys = new Set(input.photos.map(p => p.fileKey));
  const targets = new Set(input.photos.map(p => p.kind + ":" + p.sourceId));
  if (keys.size !== input.photos.length || targets.size !== input.photos.length ||
      input.receiptIds.some(r => !targets.has("invoice:" + r)) ||
      input.photos.some(p => p.kind === "invoice" && !input.receiptIds.includes(p.sourceId)))
    ctx.addIssue({ code: "custom", message: "أرفق صورة مستقلة لكل فاتورة وإشعار مرتجع." });
});
export type CustodyInput = z.infer<typeof custodyInput>;
type Photo = CustodyInput["photos"][number];
// The trusted upload reader must bind the accepted, immutable file to this
// actor and source. Neither client metadata nor public URLs establish ownership.
export type ReadUpload = (actorId: number, target: Photo) => Promise<{
  uploaderId: number; kind: Photo["kind"]; sourceId: number; fileKey: string;
  fileName: string; uploadedAtMs: number; bytes: Buffer;
}>;
export async function verifyPhotos(actorId: number, input: CustodyInput, readUpload: ReadUpload) {
  const photos = [];
  const formats: Record<string, string> = {
    jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif",
    heif: "image/heif", tiff: "image/tiff", avif: "image/avif",
  };
  // No storage calls while the issuing transaction holds locks.
  const sharp = (await import("sharp")).default;
  for (const p of input.photos) {
    if (!p.fileKey.startsWith(`custody-v1/u-${actorId}/`) ||
        /[\\%?#\x00-\x20]/.test(p.fileKey) || p.fileKey.split("/").some(s => !s || s === "." || s === ".."))
      throw new Error("مسار صورة التصفية غير صالح.");
    const file = await readUpload(actorId, { ...p });
    if (file.uploaderId !== actorId || file.sourceId !== p.sourceId || file.kind !== p.kind ||
        file.fileKey !== p.fileKey || !file.fileName.trim() || file.fileName.length > 500 ||
        !Buffer.isBuffer(file.bytes) || !file.bytes.length || file.bytes.length > 16 * 1024 * 1024)
      throw new Error("تعذّر التحقق من مصدر الصورة أو حجمها.");
    const image = sharp(file.bytes, { limitInputPixels: 40_000_000, failOn: "error" });
    const meta = await image.metadata();
    const mimeType = meta.format && formats[meta.format];
    if (!mimeType || !meta.width || !meta.height) throw new Error("الملف المرفق ليس صورة مدعومة.");
    await image.resize(1, 1, {fit: "inside"}).timeout({seconds: 15}).raw().toBuffer();
    photos.push({ ...p, fileName: file.fileName, fileSize: file.bytes.length,
      uploadedAt: utcTime(file.uploadedAtMs), mimeType });
  }
  return photos;
}
