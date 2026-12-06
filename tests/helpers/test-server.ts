import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../../apps/api/src/app.ts";
import { InMemoryRepository } from "../../apps/api/src/bookings/in-memory-repository.ts";

export interface TestServer {
  url: string;
  repo: InMemoryRepository;
  close(): Promise<void>;
}

/** Starts the API on a random port, backed by a fresh in-memory repository. */
export async function startTestServer(): Promise<TestServer> {
  const repo = new InMemoryRepository();
  const app = createApp(repo);
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}`,
    repo,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
