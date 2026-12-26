import isolated from "../documents-center-perf/vitest.config.mjs";
export default {
  ...isolated,
  test: { ...isolated.test, include: ["server/tests/delegateCustodyAccess.test.tsx"] },
};
