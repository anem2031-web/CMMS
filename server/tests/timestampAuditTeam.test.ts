import { randomUUID } from "node:crypto";
import { setImmediate as tick } from "node:timers/promises";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDemo } from "../maintenance-team-tickets/testing/fixture";
import { createTicketTeamExecutionRouter } from "../routers/maintenance-teams/execution.router";
import { createTicketTeamAssignmentRouter } from "../routers/maintenance-teams/assignment.router";
import type { TicketTeamAssignmentService } from "../maintenance-team-tickets/assignment/service";
import { router } from "../_core/trpc";
import type { TrpcContext } from "../_core/context";
import { createTransactionObserver } from "../services/timestamp-audit/observer";

const port = vi.hoisted(() => ({ execute: vi.fn(), getDb: vi.fn() }));
vi.mock("../_core/db/client", () => ({ getDb: port.getDb }));
vi.mock("../_core/db", () => ({}));
const dialect = new MySqlDialect();
function entry(statement: SQL) {
  const { sql, params } = dialect.sqlToQuery(statement);
  const names = /INSERT INTO timestamp_audit_events\s*\(([^)]+)\)/.exec(
    sql
  )![1]!;
  return Object.fromEntries(
    names.split(",").map((field, index) => [field.trim(), params[index]])
  ) as Record<string, unknown>;
}
const entries = () =>
  port.execute.mock.calls.map(([statement]) => entry(statement));
const actor = { id: 3, role: "technician" as const, isActive: 1 };
const identity = (id: number, role: string) => {
  const user = { ...actor, id, role };
  return {
    user,
    authenticatedUser: user,
    req: { headers: {} },
    res: {},
  } as unknown as TrpcContext;
};
async function setup() {
  const demo = createDemo();
  await demo.service.assign(1, {
    ticketId: 1001,
    ticketItemId: 5001,
    ticketNumber: "SIM-MT-001",
    title: (await demo.store.read()).tickets[0]!.title,
    teamId: 21,
    responsibleManagerId: 1,
    location: { siteId: 1, sectionId: 11, assetId: 111 },
  });
  const assignment = (await demo.store.read()).assignments[0]!;
  const app = router({
    ticketTeamExecution: createTicketTeamExecutionRouter(() => demo.service),
  });
  const call = (id = 3, role = "technician") =>
    app.createCaller(identity(id, role)).ticketTeamExecution;
  const command = (expectedRevision = assignment.revision) => ({
    assignmentId: assignment.id,
    expectedRevision,
    operationKey: "mtt:" + randomUUID(),
  });
  return { demo, call, command, assignment };
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SYSTEM_USAGE_TRACKING_ENABLED", "false");
  vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", "true");
  port.getDb.mockResolvedValue({ execute: port.execute });
  port.execute.mockResolvedValue([
    { affectedRows: 1, warningStatus: 0 },
    undefined,
  ]);
});
afterEach(async () => {
  await tick();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
describe("team ticket timing through the existing isolated routers", () => {
  it("keeps start, result, end of visit and manager review distinct on one assignment", async () => {
    const { call, command, assignment } = await setup();
    const start = await call().startItem(command());
    const result = await call().outcome({
      ...command(start.revision),
      outcome: "fixed",
      note: "private diagnosis",
      usages: [],
    });
    const end = await call().endVisit(command(result.revision));
    const review = await call(1, "maintenance_manager").review({
      ...command(end.revision),
      decision: "approve_result",
      note: "private action",
    });
    await vi.waitFor(() => expect(entries()).toHaveLength(4));
    const rows = entries();
    expect(rows.map(r => r.actionCode)).toEqual(
      ["startItem", "outcome", "endVisit", "review"].map(
        k => "ticketTeamExecution." + k
      )
    );
    expect(rows.map(r => r.userId)).toEqual([3, 3, 3, 1]);
    [start, result, end, review].forEach((value, index) => {
      const row = rows[index]!;
      expect(row).toMatchObject({
        entityId: assignment.id,
        entityType: "ticket_team_assignment",
        outcome: "success",
      });
      expect(JSON.parse(String(row.afterJson))).toEqual({
        revision: value.revision,
        status: value.stage,
      });
    });
    expect(result.stage).toBe("awaiting_review");
    expect(end.stage).toBe("awaiting_review");
    expect(review.stage).toBe("closed");
    expect(JSON.stringify(rows)).not.toMatch(/mtt:|private|visitKey/);
  });
  it("retains one business action across a replay with a real prefixed client key", async () => {
    const { call, command, demo } = await setup();
    const input = command();
    const first = await call().startItem(input);
    await expect(call().startItem(input)).resolves.toEqual(first);
    expect(
      (await demo.store.read()).actions.filter(
        x => x.kind === "execution_started"
      )
    ).toHaveLength(1);
    await vi.waitFor(() => expect(entries()).toHaveLength(2));
    const [a, b] = entries();
    expect(a!.correlationId).toBe(b!.correlationId);
    expect(a!.eventId).not.toBe(b!.eventId);
    expect(JSON.stringify(entries())).not.toContain(
      input.operationKey.slice(4)
    );
  });
  it("does not turn a forbidden technician request or version conflict into an attributed change", async () => {
    const { call, command, demo } = await setup();
    await expect(call(5).startItem(command())).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(call().startItem(command(4242))).rejects.toMatchObject({
      code: "CONFLICT",
    });
    await vi.waitFor(() => expect(entries()).toHaveLength(2));
    expect(entries()).toMatchObject([
      { userId: 5, entityId: null, outcome: "denied", afterJson: null },
      { userId: 3, entityId: null, outcome: "failure", afterJson: null },
    ]);
    expect(
      (await demo.store.read()).actions.some(
        x => x.kind === "execution_started"
      )
    ).toBe(false);
  });
  it("keeps execution available with the default-off flag and no audit executor", async () => {
    vi.stubEnv("TIMESTAMP_AUDIT_ENABLED", undefined);
    const { call, command } = await setup();
    await expect(call().startItem(command())).resolves.toHaveProperty(
      "visitKey"
    );
    await tick();
    expect(port.getDb).not.toHaveBeenCalled();
  });
  it.each([false, true])(
    "uses the returned assignment, not ticket, task or team ID, existing=%s",
    async alreadyExisting => {
      const response = {
        assignmentId: 72,
        ticketId: 121,
        ticketNumber: "MT-2026-00110-01",
        alreadyExisting,
      };
      const assign = vi.fn().mockResolvedValue(response);
      const app = router({
        ticketTeamAssignments: createTicketTeamAssignmentRouter({
          assign,
        } as unknown as TicketTeamAssignmentService),
      });
      const c = app.createCaller(identity(1, "maintenance_manager"));
      await expect(
        c.ticketTeamAssignments.assign({
          ticketId: 15,
          taskId: 16,
          teamId: 17,
          inspectionMinutes: 60,
        })
      ).resolves.toEqual(response);
      expect(assign).toHaveBeenCalledOnce();
      await vi.waitFor(() => expect(entries()).toHaveLength(1));
      expect(entries()[0]).toMatchObject({
        entityId: 72,
        referenceNumber: response.ticketNumber,
        afterJson: JSON.stringify({
          status: alreadyExisting ? "existing" : "created",
        }),
      });
    }
  );
});
describe("reviewed team fields", () => {
  const begin = createTransactionObserver({
    warn: vi.fn(),
    enqueue: entry => {
      void entry.appendTo({ execute: port.execute });
    },
  });
  it("keeps preparation separate, and scopes supply and identity actions to the need", () => {
    const prepare = begin("ticketTeamExecution.prepareSupply", actor)!;
    prepare.capture!({ assignmentId: 80, needId: 27, kind: "transfer" });
    prepare.finish({
      ok: true,
      data: {
        assignmentId: 80,
        needId: 27,
        catalogItemId: 37,
        revision: 8,
        quantity: 2,
        replacementFulfillment: true,
        name: "hidden",
      },
    });
    expect(entries()[0]).toMatchObject({
      entityType: "ticket_material_need",
      entityId: 27,
      outcome: "success",
      referenceNumber: null,
      afterJson: JSON.stringify({
        status: "supply_form_prepared",
        assignmentId: 80,
        kind: "transfer",
      }),
    });
    for (const action of ["resolve", "provide"]) {
      const attempt = begin("ticketTeamExecution." + action, actor)!;
      attempt.capture!({ assignmentId: 80, needId: 27 });
      attempt.finish({
        ok: true,
        data: { revision: 8, source: [{ name: "hidden" }] },
      });
    }
    expect(entries()).toHaveLength(3);
    for (const row of entries().slice(1))
      expect(row).toMatchObject({
        entityType: "ticket_material_need",
        entityId: 27,
        afterJson: null,
      });
    expect(JSON.stringify(entries())).not.toContain("hidden");
  });
  it.each([
    "startItem",
    "resumeItem",
    "outcome",
    "endVisit",
    "beginMaterialNeed",
    "registerMaterialNeed",
    "request",
    "review",
  ])("retains only known stage and version for %s", action => {
    for (const stage of [
      "waiting_material",
      "purchased",
      "__proto__",
      "private note",
    ]) {
      const attempt = begin("ticketTeamExecution." + action, actor)!;
      attempt.capture!({ assignmentId: 85, expectedRevision: 99 });
      attempt.finish({
        ok: true,
        data: { stage, revision: 0, details: "private note" },
      });
    }
    expect(entries().map(x => JSON.parse(String(x.afterJson)))).toEqual([
      { status: "waiting_material", revision: 0 },
      { revision: 0 },
      { revision: 0 },
      { revision: 0 },
    ]);
    expect(entries().every(x => x.entityId === 85)).toBe(true);
  });
  it.each([
    ["transfer", 3],
    ["purchase", 11],
  ] as const)(
    "prepares a %s form through the warehouse router without changing stock or the need",
    async (kind, quantity) => {
      const { demo, call, assignment, command } = await setup();
      await demo.service.requestMaterials(
        3,
        command(),
        [{ catalogItemId: 102, unit: "قطعة", quantity }],
        []
      );
      const before = await demo.store.read();
      const stock = await demo.store.inspectPhysical();
      const input = {
        assignmentId: assignment.id,
        needId: before.needs[0]!.id,
        kind,
      };
      const api = call(2, "warehouse");
      const result = await api.prepareSupply(input);
      expect(result).toMatchObject({
        needId: input.needId,
        assignmentId: assignment.id,
        catalogItemId: 102,
        quantity: 2,
      });
      await api.prepareSupply(input);
      expect(await demo.store.read()).toEqual(before);
      expect(await demo.store.inspectPhysical()).toEqual(stock);
      await vi.waitFor(() => expect(entries()).toHaveLength(2));
      for (const e of entries()) {
        expect(e).toMatchObject({
          actionCode: "ticketTeamExecution.prepareSupply",
          entityId: input.needId,
          entityType: "ticket_material_need",
          outcome: "success",
          userId: 2,
          referenceNumber: null,
          afterJson: JSON.stringify({
            status: "supply_form_prepared",
            assignmentId: assignment.id,
            kind,
          }),
        });
        expect(e.correlationId).toBe(e.eventId);
      }
      expect(entries()[0]!.eventId).not.toEqual(entries()[1]!.eventId);
    }
  );
  it("drops the target on denied or already covered demand", async () => {
    const { demo, call, assignment, command } = await setup();
    await demo.service.requestMaterials(
      3,
      command(),
      [{ catalogItemId: 102, unit: "قطعة", quantity: 3 }],
      []
    );
    const input = {
      assignmentId: assignment.id,
      needId: (await demo.store.read()).needs[0]!.id,
      kind: "purchase" as const,
    };
    await expect(call().prepareSupply(input)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(
      call(2, "warehouse").prepareSupply(input)
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await vi.waitFor(() => expect(entries()).toHaveLength(2));
    expect(entries()).toMatchObject([
      { outcome: "denied", entityId: null, afterJson: null },
      {
        outcome: "failure",
        reasonCode: "CONFLICT",
        entityId: null,
        afterJson: null,
      },
    ]);
  });
  it("requires an exact assignment and need, valid kind and positive quantity", () => {
    const input = { assignmentId: 80, needId: 27, kind: "purchase" };
    const data = {
      assignmentId: 80,
      needId: 27,
      quantity: 2,
      catalogItemId: 37,
    };
    for (const [args, result] of [
      [{ ...input, kind: "issue" }, data],
      [input, { ...data, assignmentId: 81 }],
      [input, { ...data, needId: 28 }],
      [input, { ...data, catalogItemId: null }],
      [input, { ...data, quantity: 0 }],
      [input, { ...data, quantity: Infinity }],
      [input, { ...data, replacementFulfillment: true }],
      [input, { success: true }],
    ]) {
      const a = begin("ticketTeamExecution.prepareSupply", actor)!;
      a.capture!(args);
      a.finish({ ok: true, data: result });
      a.finish({ ok: false });
    }
    expect(entries()).toHaveLength(8);
    for (const e of entries())
      expect(e).toMatchObject({
        outcome: "not_completed",
        reasonCode: "INCOMPLETE",
        entityId: null,
        afterJson: null,
      });
  });
  it("keeps opaque keys and other modules outside the prefixed-key rule", () => {
    const key = randomUUID();
    const run = (path: string, operationKey: string, userId = 3) => {
      const a = begin(path, { ...actor, id: userId })!;
      a.capture!({ assignmentId: 9, orderId: 9, operationKey });
      a.finish({ ok: true, data: { revision: 1 } });
      return entries().at(-1)!;
    };
    const path = "ticketTeamExecution.review";
    const trace = run(path, "mtt:" + key).correlationId;
    expect(run(path, key).correlationId).not.toBe(trace);
    expect(run(path, "mtt:" + key, 55).correlationId).not.toBe(trace);
    expect(
      run("ticketTeamExecution.request", "mtt:" + key).correlationId
    ).not.toBe(trace);
    for (const event of [
      run(path, "mtt:private"),
      run(path, "x:" + key),
      run("operationalIssues.issue", "mtt:" + key),
    ])
      expect(event.correlationId).toBe(event.eventId);
    expect(JSON.stringify(entries())).not.toContain(key);
  });
});
