import type { RequestHandler } from "express";
import { pipeline } from "node:stream/promises";
import { TRPCError } from "@trpc/server";
import { getDb, withTransaction } from "../../_core/db/client";
import { storagePut, storageGetStream } from "../../_core/storage";
import { custodyHttpAllowed } from "../../../shared/delegate-custody";
import { custodyEnabled, denied } from "./access";
import { checkTarget, uploadTarget, id } from "./browse";
import { attachment, readDocument } from "./archive";
import { acceptImage, privatePhoto } from "./images";

export const custodyHttpGate: RequestHandler = (req, res, next) => {
  if (
    !custodyEnabled() ||
    !custodyHttpAllowed((req as any).authenticatedUser, req.method, req.path) ||
    (req.method === "POST" && req.get("X-Custody-Upload") !== "1")
  ) {
    res.sendStatus(403);
    return;
  }
  res.setHeader("Cache-Control", "private, no-store");
  next();
};
export const uploadCustodyImage: RequestHandler = async (req, res) => {
  const actor = (req as any).authenticatedUser;
  try {
    const target = uploadTarget.safeParse({
      ...req.body,
      delegateId: Number(req.body.delegateId),
      receiptId: Number(req.body.receiptId),
      sourceId: Number(req.body.sourceId),
    });
    const bytes = (req as any).file?.buffer;
    if (!target.success || !bytes) {
      res.status(400).json({ error: "اختر صورة للفاتورة أو المرتجع." });
      return;
    }
    const db = await getDb();
    if (!db) throw new Error();
    await checkTarget(db, actor, target.data);
    const accepted = await acceptImage(bytes).catch(() => null);
    if (!accepted) {
      res.status(415).json({ error: "تعذرت قراءة الصورة. اختر ملف JPEG أو PNG أو WebP صالحًا." });
      return;
    }
    const { kind, sourceId } = target.data;
    const { fileKey } = privatePhoto(actor.id, { kind, sourceId, uploadId: accepted.uploadId });
    await storagePut(fileKey, bytes, accepted.mimeType);
    res.status(201).json({ uploadId: accepted.uploadId });
  } catch (e) {
    if (e instanceof TRPCError && e.code === "FORBIDDEN")
      res.status(403).json({ error: "لا يمكن إرفاق صورة لهذا المستند. حدّث القائمة." });
    else res.status(503).json({ error: "لم يكتمل رفع الصورة. أعد المحاولة." });
  }
};

export const getCustodyImage: RequestHandler = async (req, res) => {
  try {
    const key = id.safeParse(Number(req.params.id));
    if (!key.success) denied();
    const db = await getDb();
    if (!db) throw new Error();
    const item = await attachment(db, (req as any).authenticatedUser, key.data);
    const { stream } = await storageGetStream(item.fileKey);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Type", item.mimeType);
    res.setHeader(
      "Content-Disposition",
      (req.query.download === "1" ? "attachment" : "inline") + '; filename="' + item.fileName + '"'
    );
    await pipeline(stream, res);
  } catch (e) {
    if (res.headersSent) res.destroy();
    else res.sendStatus(e instanceof TRPCError && e.code === "FORBIDDEN" ? 403 : 503);
  }
};

export const getCustodyPdf: RequestHandler = async (req, res) => {
  const printedAt = Date.now();
  const statementId = id.safeParse(Number(req.params.id));
  const mode = req.query.mode;
  if (!statementId.success || (mode !== "summary" && mode !== "detail" && mode !== "both")) {
    res.sendStatus(400);
    return;
  }
  try {
    const actor = (req as any).authenticatedUser;
    const snapshot = await withTransaction(tx => readDocument(tx, actor, statementId.data));
    // Release the read transaction before joining the existing Chromium queue.
    const { reportHtml } = await import("./report");
    const html = reportHtml(snapshot, mode, printedAt);
    const { htmlToPdf } = await import("../pdf/htmlToPdfService");
    const buffer = await htmlToPdf(html);
    const code = snapshot.statement.statementCode.replace(/[^A-Za-z0-9_-]/g, "");
    const disposition = req.query.download === "1" ? "attachment" : "inline";
    res.setHeader("Content-Disposition", `${disposition}; filename="CMMS-${code}-${mode}.pdf"`);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.send(buffer);
  } catch (e) {
    res.sendStatus(e instanceof TRPCError && e.code === "FORBIDDEN" ? 403 : 503);
  }
};
