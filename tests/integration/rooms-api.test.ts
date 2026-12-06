import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestServer, type TestServer } from "../helpers/test-server.ts";

describe("rooms API", () => {
  let server: TestServer;

  beforeAll(async () => {
    server = await startTestServer();
  });

  afterAll(async () => {
    await server.close();
  });

  it("GET /rooms lists every room", async () => {
    const res = await fetch(`${server.url}/rooms`);
    expect(res.status).toBe(200);
    const rooms = (await res.json()) as { name: string; capacity: number }[];
    expect(rooms).toHaveLength(3);
    expect(rooms[0]).toMatchObject({ name: "Chiang Mai", capacity: 4 });
  });

  it("GET /rooms/:id returns 404 for an unknown room", async () => {
    const res = await fetch(`${server.url}/rooms/does-not-exist`);
    expect(res.status).toBe(404);
  });

  it("GET /health is ok", async () => {
    const res = await fetch(`${server.url}/health`);
    expect(await res.json()).toEqual({ status: "ok" });
  });
});
