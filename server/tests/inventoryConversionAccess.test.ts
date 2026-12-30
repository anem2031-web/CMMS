import { beforeEach, describe, expect, it, vi } from "vitest";
import { router } from "../routers/_shared/procedures";
import { inventoryRouter } from "../routers/inventory/inventory.router";

const f = vi.hoisted(() => ({
  manager: true,
  preview: vi.fn(async () => ({ confirmationToken: "a".repeat(64) })),
  approve: vi.fn(async () => ({ approved: true })),
}));
vi.mock("../_core/db/client", () => ({ getDb: () => { throw Error("Live DB forbidden"); } }));
vi.mock("../_core/db", () => ({
  getDb: async () => ({}),
  withTransaction: async (work: any) => {
    const q: any = { select: () => q, from: () => q, where: () => q, limit: () => q,
      for: async () => f.manager ? [{ id: 5 }] : [] };
    return work(q);
  },
}));
vi.mock("../routers/purchase/ticket-purchase-workflow", () => ({ syncPathBTicketFromPurchaseOrder: vi.fn() }));
vi.mock("../services/inventory/issue-unit-approval", () => ({
  previewIssueUnitConversion: f.preview, approveIssueUnitConversion: f.approve, matchCatalogIssueUnit: vi.fn(),
}));
const api = router({inventory: inventoryRouter});
const as = (role: string, isActive = 1) => api.createCaller({ user: {id: 5, role, isActive} } as any).inventory;
const input = { inventoryId: 10, issueUnit: "قطعة", factor: 12 };
const approval = { ...input, confirmationToken: "a".repeat(64) };
describe("inventory conversion API", () => {
  beforeEach(() => { vi.clearAllMocks(); f.manager = true; });
  it.each(["admin", "owner", "warehouse", "accountant", "observer", "technician"])("denies direct calls from %s", async role => {
    await expect(as(role).previewIssueUnitConversion(input)).rejects.toMatchObject({code:"FORBIDDEN"});
    await expect(as(role).approveIssueUnitConversion(approval)).rejects.toMatchObject({code:"FORBIDDEN"});
    expect(f.approve).not.toHaveBeenCalled();
    expect(f.preview).not.toHaveBeenCalled();
  });
  it("checks active senior management again at commit", async () => {
    const actor = as("senior_management");
    await expect(as("senior_management", 0).previewIssueUnitConversion(input)).rejects.toMatchObject({code:"FORBIDDEN"});
    await actor.previewIssueUnitConversion(input);
    f.manager = false;
    await expect(actor.approveIssueUnitConversion(approval)).rejects.toMatchObject({code:"FORBIDDEN"});
    f.manager = true;
    await actor.approveIssueUnitConversion(approval);
    expect(f.approve).toHaveBeenCalledTimes(1);
    expect(f.approve).toHaveBeenCalledWith(expect.anything(), approval, 5);
  });
});
