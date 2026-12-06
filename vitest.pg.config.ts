import { defineConfig } from "vitest/config";

// Tests against Postgres. TEST_DATABASE_URL must point at a disposable database that
// `pnpm db:migrate` has set up; every test empties it. `pnpm test:pg` runs the repository
// contract (tests/pg); run this config without a filter to also send the HTTP integration tests to Postgres.
export default defineConfig({
  test: {
    include: ["tests/pg/**/*.test.ts", "tests/integration/**/*.test.ts"],
    env: { TZ: "Asia/Bangkok" },
    fileParallelism: false,
  },
});
