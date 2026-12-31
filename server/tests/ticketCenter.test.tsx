import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { Router } from "wouter";
import { ticketCenterInput } from "../../shared/ticket-center";
import { getTicketsPaginated } from "../_core/db/tickets";
import {
  CenterControls,
  CenterHead,
  CenterTicket,
  QuickCards,
  elapsedLabel,
} from "../../client/src/pages/tickets/TicketCenter";

const fake = vi.hoisted(() => ({
  execute: vi.fn(),
  select: vi.fn(),
  history: vi.fn(),
  files: vi.fn(),
}));
vi.mock("../_core/db/client", () => ({ getDb: async () => fake }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    tickets: { history: { useQuery: fake.history } },
    attachments: { list: { useQuery: fake.files } },
  },
}));
vi.mock("@/contexts/LanguageContext", () => ({
  useTranslation: () => ({ language: "ar" }),
}));
vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: { role: "admin" } }),
}));
vi.mock("@/hooks/useContentTranslation", () => ({
  useStaticLabels: () => ({
    getStatusLabel: (s: string) => s,
    getPriorityLabel: () => "",
  }),
}));
const input = ticketCenterInput.parse({ group: "open" });
function read(id: number, role = "technician") {
  return getTicketsPaginated({ assignedToId: id }, 1, 100, {
    groupSubTickets: true,
    childVisibilityFilters: { assignedToId: id },
    center: { input, actor: { id, role, active: true }, search: "needle_%" },
  });
}
const parent = { ticket: { id: 1, ticketNumber: "MT-1" } };
const summary = {
  familyId: 1,
  sourceId: 2,
  sourceNumber: "MT-1-01",
  personName: "أحمد",
  reason: "warehouse",
  ownerKey: "warehouse",
  teamName: "السباكة",
  createdMs: 100,
  enteredMs: 500,
  total: 1,
  open: 1,
  follow: 1,
};
function rows(parents: unknown[], children: unknown[]) {
  for (const data of [parents, children]) {
    const q: any = { then: (resolve: any) => resolve(data) };
    for (const key of [
      "from",
      "leftJoin",
      "where",
      "orderBy",
      "limit",
      "offset",
    ])
      q[key] = () => q;
    fake.select.mockReturnValueOnce(q);
  }
}
beforeEach(() => {
  vi.resetAllMocks();
});
it("binds user scope in roots, child visibility and team membership for every independent read", async () => {
  fake.execute.mockResolvedValue([[summary]]);
  rows([parent], [{ ticket: { id: 2, parentTicketId: 1 } }]);
  const first = await read(888);
  expect(first.tickets[0].center).toMatchObject({
    sourceId: 2,
    person: "أحمد",
    branch: "warehouse",
  });
  rows([parent], [{ ticket: { id: 2, parentTicketId: 999 } }]);
  const second = await read(777);
  expect(second.tickets[0]).not.toHaveProperty("center");
  const queries = fake.execute.mock.calls.map(([stmt]) =>
    new MySqlDialect().sqlToQuery(stmt)
  );
  expect(queries[0].params.filter(p => p === 888).length).toBeGreaterThan(2);
  expect(queries[1].params).not.toContain(888);
  expect(queries[1].params).toContain(777);
  expect(queries[1].sql).toContain("maintenance_team_members");
  expect(queries[1].sql).toContain("WHERE FALSE AND po.status");
  expect(queries[1].sql).not.toContain("needle");
  expect(queries[1].params).toContain("%needle!_!%%");
});
it("reads a full page and 1200 children with repeated parents in three bounded queries", async () => {
  const parents = Array.from({ length: 100 }, (_, i) => ({
    ticket: { id: i + 1 },
  }));
  const children = Array.from({ length: 1200 }, (_, i) => ({
    ticket: { id: i + 101, parentTicketId: (i % 100) + 1 },
  }));
  rows(parents, children);
  fake.execute.mockResolvedValue([
    parents.map(({ ticket: { id } }) => ({
      ...summary,
      familyId: id,
      sourceId: id + 100,
      total: 100,
    })),
  ]);
  const result = await read(13, "admin");
  expect(result.tickets).toHaveLength(100);
  expect(
    result.tickets.every(
      (t: any) => t.subTickets.length === 12 && t.center.sourceId === t.id + 100
    )
  ).toBe(true);
  expect(fake.execute).toHaveBeenCalledTimes(1);
  expect(fake.select).toHaveBeenCalledTimes(2);
});
it("does not attach a missing parent or swallow a query failure", async () => {
  fake.execute
    .mockResolvedValueOnce([[summary]])
    .mockRejectedValueOnce(Error("offline"));
  rows([], []);
  expect((await read(12)).tickets).toEqual([]);
  await expect(read(12)).rejects.toThrow("offline");
});
it("rejects mismatched branches, fake actor and invalid dates", () => {
  for (const extra of [
    { branch: "pricing" },
    { from: "2026-02-29" },
    { actor: { role: "owner" } },
  ])
    expect(
      ticketCenterInput.safeParse({ group: "follow", ...extra }).success
    ).toBe(false);
});
it("offers only newest, oldest and last update and restores obsolete sort choices as newest", () => {
  const html = renderToStaticMarkup(
    <CenterControls filter={input} change={vi.fn()} critical={false}
      toggle={vi.fn()} expanded={false} show={vi.fn()} reset={vi.fn()} />
  );
  expect(Array.from(html.matchAll(/<option value="([^"]+)"[^>]*>([^<]+)<\/option>/g), m => [m[1], m[2]])).toEqual([
    ["newest", "الأحدث"], ["oldest", "الأقدم"], ["updated", "آخر تحديث"]
  ]);
  expect(input.order).toBe("newest");
  for (const order of ["important", "longest"]) {
    expect(ticketCenterInput.parse({ group: "teams", order })).toEqual({ group: "teams", order: "newest" });
  }
  for (const order of ["newest", "oldest", "updated"]) {
    expect(ticketCenterInput.parse({ group: "open", order }).order).toBe(order);
  }
});
it("renders six cards without persistent tooltip copy and puts age immediately before section", () => {
  const cards = renderToStaticMarkup(
    <QuickCards filter={input} change={() => {}} />
  );
  expect(cards.match(/class="tc-stat"/g)).toHaveLength(6);
  expect(cards).toContain("تتطلب متابعة");
  expect(cards).not.toContain("عودة المعدات");
  const head = renderToStaticMarkup(<CenterHead />);
  expect(head).toMatch(
    /رقم البلاغ.*عمر البلاغ.*القسم.*وصف المشكلة.*الفريق.*الحالة.*عند من الآن.*مدة الانتظار/
  );
  expect(elapsedLabel(0, 172800000, "ar")).toBe("يومان");
  expect(elapsedLabel(null, 3000, "ar")).toBe("—");
});
it("shows the routed source, responsible user and original family content, loading no inactive tab", async () => {
  fake.execute.mockResolvedValue([
    [{ ...summary, ownerKey: "delegate", reason: "delivery", aid: 22 }],
  ]);
  rows([parent], [{ ticket: { id: 2, parentTicketId: 1 } }]);
  const page = await read(8, "admin");
  const html = renderToStaticMarkup(
    <Router ssrPath="/tickets">
      <CenterTicket
        ticket={page.tickets[0]}
        now={1000000}
        description="عطل"
        section="البرج"
        expanded
        toggle={() => {}}
      >
        العائلة
      </CenterTicket>
    </Router>
  );
  for (const text of [
    "MT-1-01",
    "أحمد",
    "العائلة",
    "teamExecution=22",
    "البرج",
    "التوريد",
  ])
    expect(html).toContain(text);
  expect(fake.files).not.toHaveBeenCalled();
  expect(fake.history).not.toHaveBeenCalled();
});
