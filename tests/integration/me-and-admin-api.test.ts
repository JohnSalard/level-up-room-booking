import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEMO_ROOMS, DEMO_USERS } from "../../apps/api/src/bookings/in-memory-repository.ts";
import { api, officeTime } from "../helpers/http.ts";
import { startTestServer, type TestServer } from "../helpers/test-server.ts";

const [ploy, ton, mali] = DEMO_USERS;
const [chiangMai, phuket, sukhothai] = DEMO_ROOMS;

let server: TestServer;
let now: Date;

beforeEach(async () => {
  now = officeTime("2030-01-14", "09:00");
  server = await startTestServer({ now: () => now });
});

afterEach(async () => {
  await server.close();
});

describe("users and me", () => {
  it("lists the demo users with their roles", async () => {
    const res = await api(server, "GET", "/users");
    expect(res.body.map((user: { name: string; role: string }) => [user.name, user.role])).toEqual([
      ["Mali Wongsa", "admin"],
      ["Ploy Srisuk", "employee"],
      ["Ton Chaiyo", "employee"],
    ]);
  });

  it("answers /me for the user in x-user-id", async () => {
    expect((await api(server, "GET", "/me")).status).toBe(401);
    expect((await api(server, "GET", "/me", { user: "nobody" })).body).toEqual({ error: "Unknown user" });
    expect((await api(server, "GET", "/me", { user: randomUUID() })).status).toBe(401);
    expect((await api(server, "GET", "/me", { user: ton.id })).body).toEqual(ton);
  });

  it("lists all my bookings, whatever their status", async () => {
    const keep = await server.repo.createBooking({ roomId: phuket.id, userId: ploy.id, title: "Keep", attendees: 2, startAt: officeTime("2030-01-15", "10:00"), endAt: officeTime("2030-01-15", "11:00") });
    const gone = await server.repo.createBooking({ roomId: phuket.id, userId: ploy.id, title: "Gone", attendees: 2, startAt: officeTime("2030-01-16", "10:00"), endAt: officeTime("2030-01-16", "11:00") });
    await server.repo.setBookingStatus(gone.id, "cancelled");
    await server.repo.createBooking({ roomId: phuket.id, userId: ton.id, title: "Not mine", attendees: 2, startAt: officeTime("2030-01-17", "10:00"), endAt: officeTime("2030-01-17", "11:00") });
    const res = await api(server, "GET", "/me/bookings", { user: ploy.id });
    expect(res.body.map((b: { id: string; status: string }) => [b.id, b.status])).toEqual([
      [keep.id, "confirmed"],
      [gone.id, "cancelled"],
    ]);
  });
});

describe("favourite rooms", () => {
  it("adds, lists and removes favourites of the current user", async () => {
    expect((await api(server, "PUT", `/me/favourites/${sukhothai.id}`, { user: ploy.id })).status).toBe(204);
    expect((await api(server, "PUT", `/me/favourites/${phuket.id}`, { user: ploy.id })).status).toBe(204);
    expect((await api(server, "PUT", `/me/favourites/${phuket.id}`, { user: ploy.id })).status).toBe(204);
    expect((await api(server, "GET", "/me/favourites", { user: ploy.id })).body).toEqual({ roomIds: [sukhothai.id, phuket.id] });
    expect((await api(server, "GET", "/me/favourites", { user: ton.id })).body).toEqual({ roomIds: [] });

    expect((await api(server, "DELETE", `/me/favourites/${sukhothai.id}`, { user: ploy.id })).status).toBe(204);
    expect((await api(server, "GET", "/me/favourites", { user: ploy.id })).body).toEqual({ roomIds: [phuket.id] });
    expect((await api(server, "PUT", `/me/favourites/${randomUUID()}`, { user: ploy.id })).status).toBe(404);
  });
});

describe("admin rooms", () => {
  const room = { name: "Hua Hin", building: "Riverside", floor: 1, capacity: 4, equipment: ["tv", "whiteboard"], description: "By the lobby" };

  it("is for admins only", async () => {
    expect((await api(server, "GET", "/admin/rooms")).status).toBe(401);
    expect((await api(server, "GET", "/admin/rooms", { user: ploy.id })).body).toEqual({ error: "Only admins can do this" });
    expect((await api(server, "POST", "/admin/rooms", { user: ploy.id, body: room })).status).toBe(403);
  });

  it("creates, edits and switches rooms off", async () => {
    const created = await api(server, "POST", "/admin/rooms", { user: mali.id, body: room });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ ...room, isActive: true, hasProjector: false });

    const edited = await api(server, "PATCH", `/admin/rooms/${created.body.id}`, { user: mali.id, body: { capacity: 6, equipment: ["projector"] } });
    expect(edited.body).toMatchObject({ name: "Hua Hin", capacity: 6, equipment: ["projector"], hasProjector: true });

    const off = await api(server, "PATCH", `/admin/rooms/${chiangMai.id}`, { user: mali.id, body: { isActive: false } });
    expect(off.body.isActive).toBe(false);
    expect((await api(server, "GET", "/rooms")).body.map((r: { name: string }) => r.name)).toEqual(["Hua Hin", "Phuket", "Sukhothai"]);
    expect((await api(server, "GET", "/admin/rooms", { user: mali.id })).body).toHaveLength(4);
  });

  it("validates the fields and refuses a duplicate name", async () => {
    const post = (body: Record<string, unknown>) => api(server, "POST", "/admin/rooms", { user: mali.id, body });
    expect((await post({ ...room, capacity: 0 })).body.error).toBe("capacity must be a whole number from 1 to 500");
    expect((await post({ ...room, equipment: ["sofa"] })).status).toBe(400);
    expect((await post({ ...room, name: "" })).body.error).toBe("name is required");
    expect((await post({ ...room, name: "phuket" })).body.error).toBe("A room called phuket already exists");
    expect((await api(server, "PATCH", `/admin/rooms/${chiangMai.id}`, { user: mali.id, body: { isActive: "no" } })).status).toBe(400);
    expect((await api(server, "PATCH", `/admin/rooms/${randomUUID()}`, { user: mali.id, body: { capacity: 3 } })).status).toBe(404);
  });
});

describe("admin maintenance", () => {
  const block = {
    roomId: phuket.id,
    startAt: officeTime("2030-01-15", "13:00").toISOString(),
    endAt: officeTime("2030-01-15", "15:00").toISOString(),
    reason: "Projector replacement",
  };

  it("blocks bookings in that time and can be removed", async () => {
    const created = await api(server, "POST", "/admin/maintenance", { user: mali.id, body: block });
    expect(created).toMatchObject({ status: 201, body: { reason: "Projector replacement", createdBy: mali.id } });
    expect((await api(server, "GET", `/admin/maintenance?roomId=${phuket.id}`, { user: mali.id })).body).toHaveLength(1);

    const booking = { roomId: phuket.id, title: "Demo", attendees: 3, startAt: officeTime("2030-01-15", "14:00").toISOString(), endAt: officeTime("2030-01-15", "14:30").toISOString() };
    expect((await api(server, "POST", "/bookings", { user: ploy.id, body: booking })).status).toBe(409);

    expect((await api(server, "DELETE", `/admin/maintenance/${created.body.id}`, { user: mali.id })).status).toBe(204);
    expect((await api(server, "POST", "/bookings", { user: ploy.id, body: booking })).status).toBe(201);
    expect((await api(server, "DELETE", `/admin/maintenance/${created.body.id}`, { user: mali.id })).status).toBe(404);
  });

  it("refuses to block a time that confirmed bookings already use", async () => {
    const taken = await server.repo.createBooking({ roomId: phuket.id, userId: ton.id, title: "Retro", attendees: 4, startAt: officeTime("2030-01-15", "14:00"), endAt: officeTime("2030-01-15", "15:00") });
    const res = await api(server, "POST", "/admin/maintenance", { user: mali.id, body: block });
    expect(res).toMatchObject({ status: 409, body: { code: "BOOKINGS_IN_THE_WAY", bookingIds: [taken.id] } });
  });

  it("validates the block", async () => {
    const post = (body: Record<string, unknown>) => api(server, "POST", "/admin/maintenance", { user: mali.id, body });
    expect((await post({ ...block, endAt: block.startAt })).body.error).toBe("endAt must be after startAt");
    expect((await post({ ...block, reason: "" })).body.error).toBe("reason is required");
    expect((await post({ ...block, endAt: officeTime("2030-03-15", "13:00").toISOString() })).status).toBe(400);
    expect((await post({ ...block, roomId: randomUUID() })).status).toBe(404);
    expect((await api(server, "POST", "/admin/maintenance", { user: ploy.id, body: block })).status).toBe(403);
  });
});

describe("admin stats", () => {
  it("reports bookings per room, busy hours and the no-show rate for the last days", async () => {
    now = officeTime("2030-01-17", "17:00");
    const add = async (roomId: string, day: string, start: string, end: string, outcome: "in" | "released" | "cancelled" | "upcoming") => {
      const b = await server.repo.createBooking({ roomId, userId: ploy.id, title: "x", attendees: 2, startAt: officeTime(day, start), endAt: officeTime(day, end) });
      if (outcome === "in") await server.repo.checkInBooking(b.id, officeTime(day, start));
      if (outcome === "released") await server.repo.releaseNoShows(officeTime(day, end), officeTime(day, end));
      if (outcome === "cancelled") await server.repo.setBookingStatus(b.id, "cancelled");
    };
    await add(phuket.id, "2030-01-14", "09:00", "11:00", "in");
    await add(phuket.id, "2030-01-15", "09:00", "10:00", "released");
    await add(chiangMai.id, "2030-01-16", "10:00", "11:00", "in");
    await add(chiangMai.id, "2030-01-16", "14:00", "15:00", "cancelled");
    await add(sukhothai.id, "2030-01-17", "17:30", "18:00", "upcoming");

    const res = await api(server, "GET", "/admin/stats?days=7", { user: mali.id });
    expect(res.status).toBe(200);
    expect(res.body.days).toBe(7);
    expect(res.body.workingDays).toBe(5);
    expect(res.body.totals).toMatchObject({ bookings: 4, bookedMinutes: 210, cancelled: 1, checkedIn: 2, noShows: 1 });
    expect(res.body.totals.noShowRate).toBeCloseTo(1 / 3);
    expect(res.body.rooms[0]).toMatchObject({ name: "Phuket", bookings: 2, bookedMinutes: 120 });
    const nine = res.body.hours.find((h: { hour: number }) => h.hour === 9);
    expect(nine.bookedMinutes).toBe(60);
    expect((await api(server, "GET", "/admin/stats?days=5", { user: mali.id })).status).toBe(400);
  });
});
