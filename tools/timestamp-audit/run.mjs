import { startVitest } from "vitest/node";
import base from "../maintenance-team-tickets/execution-vitest.config.mjs";

const files = [
  "server/tests/timestampAudit.test.ts",
  "server/tests/timestampAuditTransactions.test.ts",
  "server/tests/timestampAuditInterface.test.ts",
  "server/tests/timestampAuditTeam.test.ts",
  "server/tests/timestampAuditTickets.test.ts",
  "server/tests/timestampAuditExternalMaintenance.test.ts",
  "server/tests/timestampAuditPmv2.test.ts",
  "server/tests/timestampAuditCatalog.test.ts",
  "server/tests/timestampAuditAssets.test.ts",
  "server/tests/timestampAuditOrganization.test.ts",
  "server/tests/timestampAuditImprovement.test.ts",
  "server/tests/timestampAuditTranslation.test.ts",
  "server/tests/timestampAuditPscm.test.ts",
  "server/tests/timestampAuditAccounts.test.ts",
  "server/tests/timestampAuditAuthentication.test.ts",
  "server/tests/timestampAuditCatalogTokens.test.ts",
  "server/tests/timestampAuditPush.test.ts",
  "server/tests/timestampAuditBackups.test.ts",
  "server/tests/timestampAuditBatchRpc.test.ts",
  "server/tests/timestampAuditWriter.test.ts",
  "server/tests/timestampAuditRecovery.test.ts",
];
const runner = await startVitest(
  "test",
  files,
  { config: false, watch: false, cache: false },
  {
    ...base,
    test: {
      ...base.test,
      include: files,
      // Never open a configured deployment journal when importing the singleton in tests.
      env: { TIMESTAMP_AUDIT_RECOVERY_ENABLED: "false" },
    },
  }
);
process.exitCode =
  !runner ||
  runner.state.getFiles().length !== files.length ||
  runner.state.getFiles().some(file => file.result?.state !== "pass") ||
  runner.state.getUnhandledErrors().length
    ? 1
    : 0;
await runner?.close();
