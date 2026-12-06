import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEMO_ROOMS, DEMO_USERS } from "../../apps/api/src/bookings/in-memory-repository.ts";
import { releaseNoShows } from "../../apps/api/src/bookings/no-show.ts";
import { api, officeTime } from "../helpers/http.ts";
import { startTestServer, type TestServer } from "../helpers/test-server.ts";

const [ploy, ton, mali] = DEMO_USERS;
const [, phuket] = DEMO_ROOMS;
const DAY = "2030-01-15";

let server: TestServer;
let now: Date;

beforeEach(async () => {
  now = officeTime("2030-01-14", "09:00");
  server = await startTestServer({ now: () => now });
});

afterEach(async () => {
  await server.close();
});

const slot = (start: string, end: string) => ({
  startAt: officeTime(DAY, start).toISOString(),
  endAt: officeTime(DAY, end).toISOString(),
});

async function tonHolds(start = "10:00", end = "11:00") {
  const res = await api(server, "POST", "/bookings", {
    user: ton.id,
    body: { roomId: phuket.id, title: "Retro", attendees: 4, ...slot(start, end) },
  });
  expect(res.status).toBe(201);
  return res.body as { id: string };
}

const join = (user: string, start = "10:00", end = "11:00") =>
  api(server, "POST", "/me/waitlist", { user, body: { roomId: phuket.id, ...slot(start, end) } });

const notifications = async (user: string) =>
  (await api(server, "GET", "/me/notifications", { user })).body as {
    unread: number;
    items: { id: string; kind: string; title: string; body: string; link: string; readAt: string | null }[];
  };

describe("waitlist", () => {
  it("queues people for a taken slot in arrival order", async () => {
    await tonHolds();
    const first = await join(ploy.id);
    expect(first).toMatchObject({ status: 201, body: { status: "waiting", position: 1 } });
    const second = await join(mali.id, "10:30", "11:00");
    expect(second.body.position).toBe(2);
    expect((await api(server, "GET", "/me/waitlist", { user: ploy.id })).body).toHaveLength(1);
  });

  it("refuses a free slot, your own slot and a second entry for the same slot", async () => {
    expect(await join(ploy.id)).toMatchObject({ status: 409, body: { code: "SLOT_FREE" } });
    await tonHolds();
    expect((await join(ton.id)).body.error).toBe("You already hold this slot");
    await join(ploy.id);
    expect((await join(ploy.id)).body.error).toBe("You are already on the waitlist for this slot");
    expect((await api(server, "POST", "/me/waitlist", { body: { roomId: phuket.id, ...slot("10:00", "11:00") } })).status).toBe(401);
  });

  it("tells only the first person in line when the booking is cancelled", async () => {
    const taken = await tonHolds();
    await join(ploy.id);
    await join(mali.id);

    const cancel = await api(server, "POST", `/bookings/${taken.id}/cancel`, { user: ton.id });
    expect(cancel.status).toBe(200);

    const forPloy = await notifications(ploy.id);
    expect(forPloy.unread).toBe(1);
    expect(forPloy.items[0]).toMatchObject({ kind: "waitlist_slot_free", title: "Phuket is free" });
    expect(forPloy.items[0].link).toBe(`/rooms/${phuket.id}/book?date=${DAY}&start=10%3A00&duration=60`);
    expect((await notifications(mali.id)).unread).toBe(0);

    const [entry] = (await api(server, "GET", "/me/waitlist", { user: ploy.id })).body;
    expect(entry.status).toBe("notified");
    const [maliEntry] = (await api(server, "GET", "/me/waitlist", { user: mali.id })).body;
    expect(maliEntry.status).toBe("waiting");
  });

  it("skips people whose slot is still taken by another booking", async () => {
    const taken = await tonHolds("10:00", "11:00");
    await tonHolds("11:30", "12:30");
    await join(ploy.id, "10:30", "12:00");
    await join(mali.id, "10:00", "11:00");

    await api(server, "POST", `/bookings/${taken.id}/cancel`, { user: ton.id });
    expect((await notifications(ploy.id)).unread).toBe(0);
    expect((await notifications(mali.id)).unread).toBe(1);
  });

  it("offers the old slot when a booking moves away", async () => {
    const taken = await tonHolds();
    await join(ploy.id);
    const moved = await api(server, "PATCH", `/bookings/${taken.id}`, { user: ton.id, body: slot("14:00", "15:00") });
    expect(moved.status).toBe(200);
    expect((await notifications(ploy.id)).items[0]?.title).toBe("Phuket is free");
  });

  it("lets you leave the waitlist", async () => {
    await tonHolds();
    const { body: entry } = await join(ploy.id);
    expect((await api(server, "DELETE", `/me/waitlist/${entry.id}`, { user: mali.id })).status).toBe(404);
    expect((await api(server, "DELETE", `/me/waitlist/${entry.id}`, { user: ploy.id })).status).toBe(204);
    expect((await api(server, "GET", "/me/waitlist", { user: ploy.id })).body).toEqual([]);
  });
});

describe("no-show release", () => {
  it("releases a booking nobody checked in to, tells the owner and the waitlist", async () => {
    const taken = await tonHolds();
    await join(ploy.id);

    expect(await releaseNoShows(server.repo, officeTime(DAY, "10:14"))).toEqual([]);
    now = officeTime(DAY, "10:16");
    const released = await releaseNoShows(server.repo, now);
    expect(released.map((b) => b.id)).toEqual([taken.id]);

    const forTon = await notifications(ton.id);
    expect(forTon.items[0]).toMatchObject({ kind: "booking_released", title: "Retro was released", link: "/my-bookings" });
    expect((await notifications(ploy.id)).items[0]).toMatchObject({ kind: "waitlist_slot_free" });

    const log = (await api(server, "GET", "/admin/audit", { user: mali.id })).body;
    expect(log[0]).toMatchObject({ action: "released", actorId: null, actorName: "System" });
  });

  it("keeps bookings that were checked in", async () => {
    const taken = await tonHolds();
    now = officeTime(DAY, "09:55");
    await api(server, "POST", `/bookings/${taken.id}/check-in`, { user: ton.id });
    expect(await releaseNoShows(server.repo, officeTime(DAY, "10:30"))).toEqual([]);
  });
});

describe("notifications", () => {
  it("marks one or all as read, only your own", async () => {
    const make = (title: string) =>
      server.repo.createNotification({ userId: ploy.id, kind: "booking_released", title, body: "b", link: null });
    const first = await make("one");
    await make("two");

    expect((await api(server, "POST", `/me/notifications/${first.id}/read`, { user: ton.id })).status).toBe(404);
    expect((await api(server, "POST", `/me/notifications/${randomUUID()}/read`, { user: ploy.id })).status).toBe(404);
    const read = await api(server, "POST", `/me/notifications/${first.id}/read`, { user: ploy.id });
    expect(read.body.readAt).toBe(now.toISOString());
    expect((await notifications(ploy.id)).unread).toBe(1);

    expect((await api(server, "POST", "/me/notifications/read-all", { user: ploy.id })).body).toEqual({ updated: 1 });
    expect((await notifications(ploy.id)).unread).toBe(0);
    expect((await api(server, "GET", "/me/notifications?limit=500", { user: ploy.id })).status).toBe(400);
  });
});
