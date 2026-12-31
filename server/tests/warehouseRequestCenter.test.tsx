import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect, vi } from "vitest";
import {
  emptyFilters,
  groupLines,
  ticketStatus,
  type Line,
  type Status,
  dayOf,
} from "../../client/src/pages/pmv2/warehouseOverview";
import { WarehouseBoard } from "../../client/src/pages/pmv2/WarehouseBoard";
vi.mock("../../client/src/contexts/LanguageContext", () => ({
  useTranslation: () => ({ language: "ar", dir: "rtl" }),
}));
const panel = vi.fn(() => <span>original action</span>);
const line = (id: number, status: Status): Line => ({
  key: "need-" + id,
  ref: "MT-00985",
  group: "mt1",
  source: "tickets",
  status,
  name: "item " + id,
  panel,
});
const lines = Array.from({ length: 12 }, (_, i) => line(i, i < 3 ? "ready" : i < 5 ? "transfer" : "waiting"));
describe("warehouse request center", () => {
  it("counts lines separately from requests and preserves all actions after filtering", () => {
    const x = groupLines(lines, { ...emptyFilters, bucket: "ready" }, "priority");
    expect(x.counts).toMatchObject({ ready: 3, action: 2, waiting: 7, returns: 0 });
    expect(x.rows).toHaveLength(1);
    expect(x.rows[0].matched).toHaveLength(3);
    expect(x.rows[0].lines).toEqual(lines);
  });
  it("combines site, requester, Riyadh day and status on the same line", () => {
    const a = { ...line(1, "ready"), date: "2026-12-31 21:30:00", site: "A", creator: "X" };
    expect(dayOf(a.date)).toBe("2027-01-01");
    const b = { ...line(2, "waiting"), site: "B", creator: "Y" };
    const filters = { ...emptyFilters, from: "2027-01-01", site: "A", creator: "X", status: "ready" };
    expect(groupLines([a, b], filters, "latest").rows[0].matched).toEqual([a]);
    expect(groupLines([a, b], { ...filters, creator: "Y" }, "latest").rows).toEqual([]);
  });
  it("does not infer a transfer when an outstanding order or missing stock needs review", () => {
    const need = { needId: 1, name: "x", section: "waiting" as const, unit: "u" };
    const status = (main: number | null, pending: number) =>
      ticketStatus({ ...need, overview: { shortage: 4, pending, main, unlisted: false } });
    expect(status(4, 0)).toBe("transfer");
    expect(status(2, 0)).toBe("buy");
    expect(status(4, 4)).toBe("waiting");
    expect(status(4, 1)).toBe("review");
    expect(status(null, 0)).toBe("review");
    expect(ticketStatus(need)).toBe("review");
  });
  it("renders a single collapsed request without mounting any per-line action or stock query", () => {
    const html = renderToStaticMarkup(
      <WarehouseBoard
        term=""
        readOnly={false}
        feeds={[{ source: "tickets", lines, refresh: vi.fn() }]}
        searchBox={null}
        labels={{ tickets: "Tickets", pmv2: "PM", operational: "Operational", pscm: "Projects" }}
        setSelected={vi.fn()}
        setOldest={vi.fn()}
        oldest={false}
        setOpStatus={vi.fn()}
      />
    );
    expect(html.match(/MT-00985<\/bdi>/g)).toHaveLength(1);
    expect(panel).not.toHaveBeenCalled();
  });
});
