import base from '../maintenance-team-tickets/execution-vitest.config.mjs';
export default { ...base, test: { ...base.test, include: [
  'server/tests/operationalQueuePage.test.ts', 'server/tests/operationalQueueUi.test.tsx',
  'server/tests/operationalIssues.test.ts', 'server/tests/operationalIssuesUi.test.tsx',
  'server/tests/operationalPrepared.test.ts', 'server/tests/operationalPreparedUi.test.tsx',
  'server/tests/operationalStockProcurement.test.ts', 'server/tests/operationalStockUi.test.tsx',
  'server/tests/returnsCenterEmbedding.test.tsx', 'server/tests/warehouseRequestDocumentsUi.test.tsx',
  'server/tests/warehouseRequestMetaUi.test.tsx', 'server/tests/yourWorkOperations.test.ts',
] } };
