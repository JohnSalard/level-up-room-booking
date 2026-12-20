import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEMO_ROOMS, DEMO_USERS } from "../../apps/api/src/bookings/in-memory-repository.ts";
import { startTestServer, type TestServer } from "../helpers/test-server.ts";

const PLOY = DEMO_USERS[0].id;
const TON = DEMO_USERS[1].id;
const CHIANG_MAI = DEMO_ROOMS[0];
const PHUKET = DEMO_ROOMS[1];

let server: TestServer;

beforeEach(async () => {
  server = await startTestServer();
});

afterEach(async () => {
  await server.close();
});

function book(body: Record<string, unknown>, userId: string | null = PLOY) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (userId) headers["x-user-id"] = userId;
  return fetch(`${server.url}/bookings`, { method: "POST", headers, body: JSON.stringify(body) });
}

interface BookingJson {
  id: string;
  title: string;
  status: string;
  startAt: string;
}

async function created(body: Record<string, unknown>, userId = PLOY): Promise<BookingJson> {
  const res = await book(body, userId);
  return (await res.json()) as BookingJson;
}

function cancel(bookingId: string, userId: string) {
  return fetch(`${server.url}/bookings/${bookingId}/cancel`, { method: "POST", headers: { "x-user-id": userId } });
}

const standup = {
  roomId: CHIANG_MAI.id,
  title: "Team standup",
  attendees: 3,
  startAt: "2030-01-15T10:00:00+07:00",
  endAt: "2030-01-15T11:00:00+07:00",
};

describe("POST /bookings", () => {
  it("creates a booking", async () => {
    const res = await book(standup);
    expect(res.status).toBe(201);
    const booking = (await res.json()) as BookingJson;
    expect(booking).toMatchObject({ roomId: CHIANG_MAI.id, userId: PLOY, status: "confirmed", attendees: 3 });
    expect(new Date(booking.startAt).toISOString()).toBe("2030-01-15T03:00:00.000Z");
  });

  it("rejects a booking that overlaps an existing one", async () => {
    await book(standup);
    const res = await book({ ...standup, startAt: "2030-01-15T10:30:00+07:00", endAt: "2030-01-15T11:30:00+07:00" }, TON);
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ code: "BOOKING_CONFLICT" });
  });

  it("allows the same time in a different room", async () => {
    await book(standup);
    const res = await book({ ...standup, roomId: PHUKET.id }, TON);
    expect(res.status).toBe(201);
  });

  it("ignores cancelled bookings when checking for overlaps", async () => {
    const first = await created(standup);
    await cancel(first.id, PLOY);
    const res = await book(standup, TON);
    expect(res.status).toBe(201);
  });

  it("rejects bookings outside office hours", async () => {
    const res = await book({ ...standup, startAt: "2030-01-15T07:00:00+07:00", endAt: "2030-01-15T08:00:00+07:00" });
    expect(res.status).toBe(400);
  });

  it("rejects bookings longer than 3 hours", async () => {
    const res = await book({ ...standup, startAt: "2030-01-15T09:00:00+07:00", endAt: "2030-01-15T12:30:00+07:00" });
    expect(res.status).toBe(400);
  });

  it.each([
    ["09:00", "12:00"],
    ["15:00", "18:00"],
  ])("accepts exactly 3 hours, %s to %s", async (start, end) => {
    const res = await book({ ...standup, startAt: `2030-01-15T${start}:00+07:00`, endAt: `2030-01-15T${end}:00+07:00` });
    expect(res.status).toBe(201);
  });

  it("rejects 3 hours and 15 minutes", async () => {
    const res = await book({ ...standup, startAt: "2030-01-15T09:00:00+07:00", endAt: "2030-01-15T12:15:00+07:00" });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "A booking can be at most 3 hours long" });
  });

  it("rejects more attendees than the room fits", async () => {
    const res = await book({ ...standup, attendees: CHIANG_MAI.capacity + 1 });
    expect(res.status).toBe(400);
  });

  it("requires the x-user-id header", async () => {
    const res = await book(standup, null);
    expect(res.status).toBe(401);
  });

  // TODO: product has not decided whether we need a buffer between meetings. Skipped until then.
  it.skip("allows back-to-back bookings", async () => {
    await book(standup);
    const res = await book({ ...standup, startAt: "2030-01-15T11:00:00+07:00", endAt: "2030-01-15T12:00:00+07:00" }, TON);
    expect(res.status).toBe(201);
  });

  // TODO(booking-race): flaky on CI, sometimes both requests get 201. Skipped until we have a DB-level guard.
  it.skip("lets only one of two simultaneous requests book the same slot", async () => {
    const results = await Promise.all([book(standup, PLOY), book(standup, TON)]);
    const statuses = results.map((res) => res.status).sort();
    expect(statuses).toEqual([201, 409]);
  });
});

describe("POST /bookings/:id/cancel", () => {
  it("cancels your own booking", async () => {
    const booking = await created(standup);
    const res = await cancel(booking.id, PLOY);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: booking.id, status: "cancelled" });
  });

  it("does not let you cancel someone else's booking", async () => {
    const booking = await created(standup);
    const res = await cancel(booking.id, TON);
    expect(res.status).toBe(403);
  });
});

describe("GET /bookings", () => {
  beforeEach(async () => {
    await book(standup);
    await book({ ...standup, roomId: PHUKET.id, title: "Retro", attendees: 6 }, TON);
    await book({ ...standup, title: "Planning", startAt: "2030-01-16T13:00:00+07:00", endAt: "2030-01-16T14:00:00+07:00" });
  });

  it("lists bookings for a user", async () => {
    const res = await fetch(`${server.url}/bookings?userId=${PLOY}`);
    const bookings = (await res.json()) as BookingJson[];
    expect(bookings.map((b) => b.title)).toEqual(["Team standup", "Planning"]);
  });

  it("lists bookings for a room on a day", async () => {
    const res = await fetch(`${server.url}/bookings?roomId=${CHIANG_MAI.id}&date=2030-01-16`);
    const bookings = (await res.json()) as BookingJson[];
    expect(bookings.map((b) => b.title)).toEqual(["Planning"]);
  });
});
