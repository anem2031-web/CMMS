import { test, vi, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { once } from "node:events";
import express from "express";
import multer from "multer";
import puppeteer from "puppeteer-core";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { router, publicProcedure } from "../../server/_core/trpc";
import { delegateCustodyRouter } from "../../server/routers/delegate-custody";
import {
  custodyHttpGate,
  uploadCustodyImage,
  getCustodyImage,
  getCustodyPdf,
} from "../../server/services/delegate-custody/http";
import { issuance } from "./fixture.mjs";
import { tolanLogo } from "../../server/services/delegate-custody/tolan";

const mock = vi.hoisted(() => ({ run: vi.fn(), files: new Map() }));
vi.mock("../../server/_core/db/client", () => ({
  withTransaction: mock.run,
  getDb: async () => ({ execute: sql => mock.run(tx => tx.execute(sql)) }),
}));
vi.mock("../../server/_core/db", () => ({}));
vi.mock("../../server/_core/storage", () => ({
  storagePut: async (key, bytes) => {
    mock.files.set(key, bytes);
  },
  storageGetStream: async key => ({ stream: Readable.from([mock.files.get(key)]) }),
}));

test("isolated Chromium, real page and custody API, in-memory fixtures only", async () => {
  const cleanup = [];
  const db = await issuance({ after: fn => cleanup.push(fn) });
  let chain = Promise.resolve();
  mock.run.mockImplementation(fn => {
    const next = chain.then(() => db.port.transaction(fn));
    chain = next.catch(() => {});
    return next;
  });
  db.addReceipt(2);
  db.refund();
  const account = { ...db.actor, name: "أمين المستودع", isActive: 1, custodyCenterEnabled: true };
  const app = express();
  const secret = randomUUID();
  const api = router({
    auth: router({ me: publicProcedure.query(() => account) }),
    delegateCustody: delegateCustodyRouter,
  });
  vi.stubEnv("CUSTODY_CENTER_ENABLED", "true");
  try {
    app.use((req, res, next) => {
      if (req.get("X-Fixture") !== secret) return res.sendStatus(403);
      req.authenticatedUser = account;
      next();
    });
    app.get("/", (_, res) =>
      res.send(
        '<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><link href="/app.css" rel="stylesheet"><div id="root"></div><script type="module" src="/app.js"></script></html>'
      )
    );
    app.use(express.static(process.env.CUSTODY_FIXTURE_DIR));
    app.use(
      "/api/trpc",
      createExpressMiddleware({
        router: api,
        createContext: ({ req, res }) => ({ req, res, user: account }),
      })
    );
    app.post(
      "/api/delegate-custody/upload",
      custodyHttpGate,
      multer({ storage: multer.memoryStorage(), limits: { fileSize: 16 * 1024 * 1024 } }).single("file"),
      uploadCustodyImage
    );
    app.get("/api/delegate-custody/attachments/:id", custodyHttpGate, getCustodyImage);
    app.get("/api/delegate-custody/statements/:id/pdf", custodyHttpGate, getCustodyPdf);
    const server = app.listen(0, "127.0.0.1");
    cleanup.push(() => server.close());
    await once(server, "listening");
    const origin = "http://127.0.0.1:" + server.address().port;
    const browser = await puppeteer.launch({
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
      headless: true,
      pipe: true,
      timeout: 7000,
      protocolTimeout: 10000,
      args: ["--disable-background-networking", "--disable-sync", "--no-first-run", "--disable-extensions"],
    });
    cleanup.push(() => browser.close());
    const page = await browser.newPage();
    const failures = [];
    page.on("pageerror", e => failures.push(e.message));
    await page.setRequestInterception(true);
    page.on("request", req => {
      if (new URL(req.url()).origin !== origin) return void req.abort();
      void req.continue({ headers: { ...req.headers(), "X-Fixture": secret } });
    });
    page.setDefaultTimeout(5500);
    const text = async label => page.waitForFunction(t => document.body.innerText.includes(t), {}, label);
    const click = async label =>
      page.evaluate(t => {
        const b = Array.from(document.querySelectorAll("button")).find(
          x => x.innerText.trim() === t && !x.disabled
        );
        if (!b) throw Error("Action unavailable " + t);
        b.click();
      }, label);
    const choose = async () =>
      page.waitForFunction(() =>
        Array.from(document.querySelectorAll("button")).some(
          x => x.innerText.trim() === "اختيار الفاتورة" && !x.disabled
        )
      );
    const blocked = async () =>
      expect(
        await page.evaluate(() =>
          Array.from(document.querySelectorAll("button")).some(
            b => !b.disabled && ["اختيار الفاتورة", "مراجعة الكشف"].includes(b.innerText.trim())
          )
        )
      ).toBe(false);
    const upload = async (valid = true) => {
      const result = page.waitForResponse(r => r.url().endsWith("/upload"));
      await page.evaluate(
        data => {
          const file = document.querySelector('input[type="file"]'),
            dt = new DataTransfer();
          dt.items.add(
            new File([Uint8Array.from(atob(data), c => c.charCodeAt(0))], "invoice.png", {
              type: "image/png",
            })
          );
          file.files = dt.files;
          file.dispatchEvent(new Event("change", { bubbles: true }));
        },
        valid ? tolanLogo.split(",")[1] : "YWJj"
      );
      expect((await result).status()).toBe(valid ? 201 : 415);
    };
    try {
      await page.goto(origin);
      await page.waitForSelector('select option[value="5"]');
      await page.select("select", "5");
      await choose();
      await click("اختيار الفاتورة");
      await page.waitForSelector('input[type="file"]');
      await blocked();
      await upload(false);
      await text("تعذرت قراءة الصورة");
      await blocked();
      await upload();
      await choose();
      await click("اختيار الفاتورة");
      await text("ارفع صورة فاتورة F-99");
      await upload();
      await text("إشعار المرتجع RTN-61");
      await blocked();
      await upload();
      await page.waitForSelector('input[type="file"]', { hidden: true });
      await click("مراجعة الكشف");
      await text("تأكيد إصدار الكشف");
      await click("تأكيد إصدار الكشف");
      await text("تنزيل PDF");
      const { statementDate } = db.one("SELECT statementDate FROM custody_statements");
      const expectedCode = "D01-" + statementDate.slice(2, 4) + "-001";
      await text(expectedCode);
      expect(mock.files.size).toBe(3);
      expect(db.one("SELECT invoiceCount,netTotal FROM custody_statements")).toMatchObject({
        invoiceCount: 2,
        netTotal: "46.00",
      });
      await click("عرض الصورة");
      await page.waitForFunction(() => document.querySelector('[role="dialog"] img')?.naturalWidth > 0);
      const width = () => page.$eval('[role="dialog"] img', img => img.offsetWidth);
      const initial = await width();
      await click("تكبير");
      await page.waitForFunction(
        w => document.querySelector('[role="dialog"] img').offsetWidth > w,
        {},
        initial
      );
      await click("تصغير");
      await page.keyboard.press("Escape");
      await page.waitForSelector('[role="dialog"]', { hidden: true });
      const status = () =>
        page.evaluate(async () =>
          Promise.all(
            Array.from(document.querySelectorAll('a[href*="/statements/"]'), async el => {
              const reply = await fetch(el.href);
              if (reply.ok) {
                const disposition = el.hasAttribute("download") ? "attachment" : "inline";
                const bytes = new Uint8Array(await reply.arrayBuffer());
                if (
                  !reply.headers.get("Content-Disposition")?.startsWith(disposition) ||
                  String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-"
                )
                  throw Error("Expected PDF");
              }
              return reply.status;
            })
          )
        );
      expect(await status()).toEqual([200, 200]);
      db.exec("UPDATE users SET isActive=0 WHERE id=9");
      expect(await status()).toEqual([403, 403]);
      db.exec("UPDATE users SET isActive=1 WHERE id=9");
      await page.setViewport({ width: 390, height: 844 });
      await page.reload();
      await text("أرشيف الكشوف");
      await page.click('[role="tab"][data-audit-tab="archive"]');
      await text(expectedCode);
      await page.evaluate(code =>
        Array.from(document.querySelectorAll("button"))
          .find(b => b.innerText.includes(code))
          .click(), expectedCode
      );
      await text("تنزيل PDF");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      expect(failures).toEqual([]);
    } catch (e) {
      console.error(
        "Mock page",
        await page.evaluate(() => document.body.innerText.slice(0, 720)),
        failures
      );
      throw e;
    }
  } finally {
    for (const fn of cleanup.reverse()) await fn();
    vi.unstubAllEnvs();
  }
}, 45000);
