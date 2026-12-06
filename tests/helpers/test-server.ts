import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { type AppOptions, createApp } from "../../apps/api/src/app.ts";
import { InMemoryRepository } from "../../apps/api/src/bookings/in-memory-repository.ts";
import type { Repository } from "../../apps/api/src/bookings/repository.ts";

export interface TestServer {
  url: string;
  repo: Repository;
  close(): Promise<void>;
}

/**
 * Starts the API on a random port, backed by a fresh in-memory repository.
 * With TEST_DATABASE_URL set (see `pnpm test:pg`) it uses a freshly reset Postgres database instead.
 */
export async function startTestServer(options: AppOptions = {}): Promise<TestServer> {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  const pg = databaseUrl ? await (await import("./pg.ts")).resetPgRepository(databaseUrl) : undefined;
  const repo = pg?.repo ?? new InMemoryRepository();
  const app = createApp(repo, options);
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}`,
    repo,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await pg?.end();
    },
  };
}
