// Runs with `pnpm test:pg` (TEST_DATABASE_URL points at a migrated, disposable database).
import { describe } from "vitest";
import { repositoryContract } from "../contract/repository-contract.ts";
import { type PgTestRepository, resetPgRepository } from "../helpers/pg.ts";

const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Postgres", () => {
  let current: PgTestRepository | undefined;
  repositoryContract("PgRepository", {
    create: async () => {
      current = await resetPgRepository(databaseUrl as string);
      return current.repo;
    },
    cleanup: async () => {
      await current?.end();
      current = undefined;
    },
  });
});
