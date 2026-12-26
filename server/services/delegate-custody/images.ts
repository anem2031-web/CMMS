import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { ReadUpload } from "./photos.ts";
import { id } from "./browse.ts";

const handle = z
  .string()
  .regex(/^\d{13}-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.(png|jpeg|webp)$/);
const photo = z
  .object({ kind: z.enum(["invoice", "return_notice"]), sourceId: id, uploadId: handle })
  .strict();
export const issueRequest = z
  .object({
    versions: z.record(z.string().regex(/^(return-)?[1-9]\d*$/), z.string().regex(/^[a-f0-9]{64}$/)),
    idempotencyKey: z.string().uuid(),
    delegateId: id,
    receiptIds: z.array(id).min(1).max(18),
    lateReceiptIds: z.array(id),
    notes: z.string().trim().max(10000),
    photos: z.array(photo).min(1),
  })
  .strict();

export function privatePhoto(actorId: number, p: z.infer<typeof photo>) {
  const { kind, sourceId, uploadId } = photo.parse(p);
  return { kind, sourceId, fileKey: `custody-v1/u-${actorId}/${kind}/${sourceId}/${uploadId}` };
}
export async function acceptImage(bytes: Buffer) {
  if (!bytes?.length || bytes.length > 16 * 1024 * 1024) throw new Error("حجم الصورة غير صالح.");
  const sharp = (await import("sharp")).default;
  const image = sharp(bytes, { limitInputPixels: 40_000_000, failOn: "error" });
  const { format, pages } = await image.metadata();
  if (!format || !["png", "jpeg", "webp"].includes(format) || (pages ?? 1) !== 1)
    throw new Error("اختر صورة واحدة بصيغة PNG أو JPEG أو WebP.");
  await image.resize(1, 1, { fit: "inside" }).timeout({ seconds: 15 }).raw().toBuffer();
  return { uploadId: Date.now() + "-" + randomUUID() + "." + format, mimeType: "image/" + format };
}

export function reader(get: (key: string) => Promise<{ stream: NodeJS.ReadableStream }>): ReadUpload {
  return async (actorId, target) => {
    const uploadId = handle.parse(target.fileKey.split("/").pop());
    if (
      privatePhoto(actorId, { kind: target.kind, sourceId: target.sourceId, uploadId }).fileKey !==
      target.fileKey
    )
      throw new Error("تعذر مطابقة الصورة مع صاحبها.");
    const { stream } = await get(target.fileKey);
    const chunks: Buffer[] = [];
    let total = 0;
    for await (const part of stream) {
      total += part.length;
      if (total > 16 * 1024 * 1024) throw new Error("حجم الصورة غير صالح.");
      chunks.push(Buffer.from(part));
    }
    return {
      ...target,
      uploaderId: actorId,
      uploadedAtMs: Number(uploadId.slice(0, 13)),
      fileName: target.kind + "-" + target.sourceId + "." + uploadId.split(".").pop(),
      bytes: Buffer.concat(chunks),
    };
  };
}
