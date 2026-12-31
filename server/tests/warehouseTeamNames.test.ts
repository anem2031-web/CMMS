import { afterEach, describe, expect, it, vi } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { withWarehouseTeamNames } from "../pmv2/materials/warehouse-team-names";

const execute = vi.hoisted(() => vi.fn());
vi.mock("../_core/db/client", () => ({ getDb: async () => ({ execute }) }));

afterEach(() => {
  execute.mockReset();
  vi.unstubAllEnvs();
});

describe("warehouse PMV2 team display names", () => {
  it("uses the linked team, preserves order and codes, and reads distinct IDs in batches", async () => {
    vi.stubEnv("PMV2_SIMPLIFIED_ENABLED", "true");
    const dialect = new MySqlDialect();
    execute.mockImplementation(async query => {
      const { params } = dialect.sqlToQuery(query);
      expect(params.length).toBeLessThanOrEqual(500);
      return [params.filter(id => id === 501).map(pmv2TeamId => ({ pmv2TeamId, name: "  فريق الكهرباء " }))];
    });
    const rows = Array.from({ length: 1002 }, (_, i) => ({ teamId: (i % 501) + 1, teamCode: "internal" }));
    const result = await withWarehouseTeamNames(rows);
    expect(execute).toHaveBeenCalledTimes(2);
    expect(result.map(({ teamName, ...rest }) => rest)).toEqual(rows);
    expect(result[0].teamName).toBeNull();
    expect(result[500].teamName).toBe("فريق الكهرباء");
    expect(result[1001].teamName).toBe("فريق الكهرباء");
    execute.mockRejectedValueOnce(new Error("read failed"));
    await expect(withWarehouseTeamNames([rows[500]])).rejects.toThrow("read failed");
  });

  it("keeps unlinked and disabled teams unnamed without querying the link table", async () => {
    vi.stubEnv("PMV2_SIMPLIFIED_ENABLED", "true");
    expect(await withWarehouseTeamNames([{ teamId: null }])).toEqual([{ teamId: null, teamName: null }]);
    vi.stubEnv("PMV2_SIMPLIFIED_ENABLED", "false");
    expect(await withWarehouseTeamNames([{ teamId: 7 }])).toEqual([{ teamId: 7, teamName: null }]);
    expect(execute).not.toHaveBeenCalled();
  });
});
