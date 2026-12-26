import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { it, expect, vi, beforeEach, afterEach } from "vitest";
import { router } from "../_core/trpc";
import { delegateCustodyRouter } from "../routers/delegate-custody";
import { canRoleAccessPath } from "../../shared/roles";
import DelegateCustody, { CustodyExport } from "../../client/src/pages/purchase/DelegateCustody";
import { custodyHttpGate, getCustodyPdf } from "../services/delegate-custody/http";

const fake = vi.hoisted(() => ({
  active: { id: 5, role: "warehouse", isActive: 1, custodyCenterEnabled: true },
  transaction: vi.fn(),
  storage: vi.fn(),
  query: vi.fn(() => ({})),
  mutation: vi.fn(() => ({})),
}));
vi.mock("../_core/db/client", () => ({ withTransaction: fake.transaction, getDb: vi.fn() }));
vi.mock("../_core/db", () => ({}));
vi.mock("../_core/storage", () => ({ storageGetStream: fake.storage, storagePut: fake.storage }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ authenticatedUser: fake.active }) }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({}),
    delegateCustody: new Proxy({}, { get: () => ({ useQuery: fake.query, useMutation: fake.mutation }) }),
  },
}));
const api = router({ delegateCustody: delegateCustodyRouter });
const caller = () =>
  api.createCaller({ user: { ...fake.active }, req: { headers: {} }, res: {} } as any).delegateCustody;
const request = {
  delegateId: 10,
  receiptIds: [1],
  versions: { "1": "0".repeat(64) },
  idempotencyKey: "b44512ed-b9f2-45e5-b24c-26a0421581c2",
  lateReceiptIds: [],
  notes: "",
  photos: [
    {
      kind: "invoice" as const,
      sourceId: 1,
      uploadId: "1781234567890-b44512ed-b9f2-45e5-b24c-26a0421581c2.png",
    },
  ],
};
beforeEach(() => {
  vi.stubEnv("CUSTODY_CENTER_ENABLED", "true");
  fake.active = { id: 5, role: "warehouse", isActive: 1, custodyCenterEnabled: true };
  fake.transaction.mockImplementation(async fn => {
    let first = true;
    return fn({
      execute: async () => {
        if (first) {
          first = false;
          return [[fake.active], []];
        }
        return [[], []];
      },
    });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
it("offers the three issued document versions with fresh print and download requests", () => {
  const html = renderToStaticMarkup(<CustodyExport id={17} />);
  expect(html).toContain("الكشف المختصر");
  expect(html).toContain("الملحق التفصيلي");
  expect(html).toContain("الكشف والملحق معًا");
  expect(html).toContain('/api/delegate-custody/statements/17/pdf?mode=both"');
  expect(html).toContain("/api/delegate-custody/statements/17/pdf?mode=both&amp;download=1");
});
it("direct HTTP export rejects invalid modes and a missing parent, and propagates dependency failures", async () => {
  const res = { sendStatus: vi.fn() };
  const request = (mode: string) =>
    getCustodyPdf(
      { authenticatedUser: fake.active, params: { id: "17" }, query: { mode } } as any,
      res as any,
      vi.fn()
    );
  await request("extra");
  expect(res.sendStatus).toHaveBeenLastCalledWith(400);
  expect(fake.transaction).not.toHaveBeenCalled();
  await request("both");
  expect(res.sendStatus).toHaveBeenLastCalledWith(403);
  fake.transaction.mockRejectedValueOnce(new Error("offline"));
  await request("detail");
  expect(res.sendStatus).toHaveBeenLastCalledWith(503);
  expect(fake.transaction).toHaveBeenCalledTimes(2);
});
it("off by default, including direct HTTP and RPC calls", async () => {
  vi.stubEnv("CUSTODY_CENTER_ENABLED", undefined);
  fake.active.custodyCenterEnabled = false;
  expect(renderToStaticMarkup(<DelegateCustody />)).toBe("");
  await expect(caller().archive({})).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(caller().issue(request)).rejects.toMatchObject({ code: "FORBIDDEN" });
  const res = { sendStatus: vi.fn() };
  custodyHttpGate(
    {
      authenticatedUser: fake.active,
      path: "/api/delegate-custody/statements/1/pdf",
      method: "GET",
    } as any,
    res as any,
    vi.fn()
  );
  expect(res.sendStatus).toHaveBeenCalledWith(403);
  custodyHttpGate(
    { authenticatedUser: fake.active, path: "/api/delegate-custody/upload", method: "POST" } as any,
    res as any,
    vi.fn()
  );
  expect(res.sendStatus).toHaveBeenCalledWith(403);
  expect(fake.transaction).not.toHaveBeenCalled();
});
it.each([
  "delegate",
  "delegate_manager",
  "owner",
  "admin",
  "accountant",
  "warehouse",
  "senior_management",
  "executive_director",
])("direct calls and initial screen for %s", async role => {
  fake.active.role = role;
  const own = role.startsWith("delegate");
  const issue = ["warehouse", "accountant", "owner", "admin"].includes(role);
  expect(canRoleAccessPath(role, "/delegate-custody")).toBe(true);
  const html = renderToStaticMarkup(<DelegateCustody />);
  expect(html.includes("إعداد كشف تصفية")).toBe(issue);
  expect(html.includes("تحتاج مراجعة")).toBe(!own);
  expect(html.includes("كشوف العهد الصادرة باسمك")).toBe(own);
  await expect(caller().archive({})).resolves.toMatchObject({ statements: [] });
  if (own) await expect(caller().delegates()).rejects.toMatchObject({ code: "FORBIDDEN" });
  else await expect(caller().delegates()).resolves.toEqual([]);
  fake.transaction.mockClear();
  await expect(caller().issue(request)).rejects.toBeDefined();
  expect(fake.transaction.mock.calls.length).toBe(issue ? 1 : 0);
  expect(fake.storage).not.toHaveBeenCalled();
});
it.each(["observer", "technician", "user", "purchase_manager", "food_warehouse_assistant"])(
  "no access for %s",
  async role => {
    fake.active.role = role;
    expect(canRoleAccessPath(role, "/delegate-custody")).toBe(false);
    expect(renderToStaticMarkup(<DelegateCustody />)).toBe("");
    await expect(caller().archive({})).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(fake.transaction).not.toHaveBeenCalled();
  }
);
