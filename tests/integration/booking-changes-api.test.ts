import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEMO_ROOMS, DEMO_USERS } from "../../apps/api/src/bookings/in-memory-repository.ts";
import { api, officeTime } from "../helpers/http.ts";
import { startTestServer, type TestServer } from "../helpers/test-server.ts";

const [ploy, ton, mali] = DEMO_USERS;
const [chiangMai, phuket, sukhothai] = DEMO_ROOMS;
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

const slot = (start: string, end: string, day = DAY) => ({
  startAt: officeTime(day, start).toISOString(),
  endAt: officeTime(day, end).toISOString(),
});

const standup = { roomId: phuket.id, title: "Team standup", attendees: 4, ...slot("10:00", "11:00") };

async function book(body: Record<string, unknown>, user = ploy.id) {
  const res = await api(server, "POST", "/bookings", { user, body });
  expect(res.status).toBe(201);
  return res.body as { id: string; startAt: string; endAt: string; seriesId: string | null };
}

const audit = async () => (await api(server, "GET", "/admin/audit", { user: mali.id })).body as { action: string; summary: string; actorName: string }[];

describe("POST /bookings additions", () => {
  it("keeps notes and writes the audit log", async () => {
    const created = await book({ ...standup, notes: "  Bring the burndown chart  " });
    expect((await server.repo.findBooking(created.id))?.notes).toBe("Bring the burndown chart");
    const [entry] = await audit();
    expect(entry).toMatchObject({ action: "created", actorName: "Ploy Srisuk" });
    expect(entry.summary).toContain("Booked Phuket for");
  });

  it("rejects notes that are not text", async () => {
    const res = await api(server, "POST", "/bookings", { user: ploy.id, body: { ...standup, notes: 42 } });
    expect(res).toMatchObject({ status: 400, body: { error: "notes must be text" } });
  });

  it("refuses a room under maintenance or switched off", async () => {
    await server.repo.createMaintenance({ roomId: phuket.id, startAt: officeTime(DAY, "09:00"), endAt: officeTime(DAY, "12:00"), reason: "AV", createdBy: mali.id });
    const blocked = await api(server, "POST", "/bookings", { user: ploy.id, body: standup });
    expect(blocked).toMatchObject({ status: 409, body: { code: "ROOM_MAINTENANCE" } });

    await server.repo.updateRoom(chiangMai.id, { isActive: false });
    const closed = await api(server, "POST", "/bookings", { user: ploy.id, body: { ...standup, roomId: chiangMai.id } });
    expect(closed).toMatchObject({ status: 409, body: { error: "Chiang Mai is closed for booking" } });
  });
});

describe("GET /bookings/:id", () => {
  it("shows a booking to its owner and to admins only", async () => {
    const created = await book(standup);
    expect((await api(server, "GET", `/bookings/${created.id}`, { user: ploy.id })).status).toBe(200);
    expect((await api(server, "GET", `/bookings/${created.id}`, { user: mali.id })).status).toBe(200);
    expect((await api(server, "GET", `/bookings/${created.id}`, { user: ton.id })).status).toBe(403);
    expect((await api(server, "GET", `/bookings/${created.id}`)).status).toBe(401);
    expect((await api(server, "GET", `/bookings/${randomUUID()}`, { user: ploy.id })).status).toBe(404);
  });
});

describe("PATCH /bookings/:id", () => {
  it("changes title, attendees and notes and logs what changed", async () => {
    const created = await book(standup);
    const res = await api(server, "PATCH", `/bookings/${created.id}`, {
      user: ploy.id,
      body: { title: "Standup", attendees: 6, notes: "Room 2 if Phuket is full" },
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Standup", attendees: 6, notes: "Room 2 if Phuket is full", startAt: created.startAt });
    expect(res.body.updatedAt).toBe(now.toISOString());
    const [entry] = await audit();
    expect(entry).toMatchObject({ action: "updated" });
    expect(entry.summary).toBe('title "Team standup" → "Standup"; attendees 4 → 6; notes changed');
  });

  it("reschedules to a free time, also over its own old slot", async () => {
    const created = await book(standup);
    const res = await api(server, "PATCH", `/bookings/${created.id}`, { user: ploy.id, body: slot("10:30", "11:30") });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject(slot("10:30", "11:30"));
    const moved = await api(server, "PATCH", `/bookings/${created.id}`, { user: ploy.id, body: { roomId: sukhothai.id, ...slot("14:00", "15:00", "2030-01-16") } });
    expect(moved.body).toMatchObject({ roomId: sukhothai.id, ...slot("14:00", "15:00", "2030-01-16") });
  });

  it("refuses a time that clashes with another booking", async () => {
    const created = await book(standup);
    await book({ ...standup, title: "Other", ...slot("13:00", "14:00") }, ton.id);
    const res = await api(server, "PATCH", `/bookings/${created.id}`, { user: ploy.id, body: slot("12:30", "13:30") });
    expect(res).toMatchObject({ status: 409, body: { code: "BOOKING_CONFLICT" } });
  });

  it("applies the booking rules to the new values", async () => {
    const created = await book(standup);
    const patch = (body: Record<string, unknown>) => api(server, "PATCH", `/bookings/${created.id}`, { user: ploy.id, body });
    expect((await patch(slot("09:00", "12:30"))).body.error).toBe("A booking can be at most 3 hours long");
    expect((await patch({ attendees: 9 })).body.error).toBe("Phuket fits at most 8 people");
    expect((await patch({ attendees: "lots" })).status).toBe(400);
    expect((await patch({ title: "  " })).body.error).toBe("title is required");
    expect((await patch({ startAt: officeTime(DAY, "10:00").toISOString() })).body.error).toBe("endAt is required");
    expect((await patch(slot("10:00", "11:00", "2030-01-13"))).body.error).toBe("Cannot book a room in the past");
  });

  it("extends a booking to exactly 3 hours but not to 3 hours and 15 minutes", async () => {
    const created = await book(standup);
    const patch = (end: string) => api(server, "PATCH", `/bookings/${created.id}`, { user: ploy.id, body: slot("09:00", end) });
    expect((await patch("12:00")).status).toBe(200);
    expect(await patch("12:15")).toMatchObject({ status: 400, body: { error: "A booking can be at most 3 hours long" } });
  });

  it("only lets the owner change an upcoming, confirmed booking", async () => {
    const created = await book(standup);
    expect((await api(server, "PATCH", `/bookings/${created.id}`, { user: ton.id, body: { title: "Mine" } })).status).toBe(403);
    expect((await api(server, "PATCH", `/bookings/${created.id}`, { body: { title: "Anyone" } })).status).toBe(401);

    now = officeTime(DAY, "10:10");
    const started = await api(server, "PATCH", `/bookings/${created.id}`, { user: ploy.id, body: { title: "Late" } });
    expect(started).toMatchObject({ status: 400, body: { error: "Cannot change a booking that has already started" } });

    now = officeTime("2030-01-14", "09:00");
    await server.repo.setBookingStatus(created.id, "cancelled");
    expect((await api(server, "PATCH", `/bookings/${created.id}`, { user: ploy.id, body: { title: "Back" } })).status).toBe(409);
  });

  it("keeps a moved booking inside office hours and on quarter hours", async () => {
    const created = await book(standup);
    const move = (start: string, end: string) => api(server, "PATCH", `/bookings/${created.id}`, { user: ploy.id, body: slot(start, end) });
    expect((await move("17:00", "18:00")).status).toBe(200);
    expect(await move("17:30", "18:15")).toMatchObject({ status: 400, body: { error: "Rooms can only be booked between 08:00 and 18:00" } });
    expect(await move("10:10", "11:00")).toMatchObject({ status: 400, body: { error: "Bookings must start and end on a quarter hour" } });
  });

  it("leaves the booking and the audit log alone when the new time clashes", async () => {
    const created = await book(standup);
    const other = await book({ ...standup, title: "Other", ...slot("13:00", "14:00") }, ton.id);
    const before = await server.repo.findBooking(created.id);

    const res = await api(server, "PATCH", `/bookings/${created.id}`, { user: ploy.id, body: slot("12:30", "13:30") });
    expect(res).toMatchObject({
      status: 409,
      body: { error: "Phuket is already booked at that time", code: "BOOKING_CONFLICT", conflictingBookingId: other.id },
    });
    expect(await server.repo.findBooking(created.id)).toEqual(before);
    expect((await audit()).filter((entry) => entry.action === "updated")).toEqual([]);
  });

  it("refuses to move into maintenance or to a room that is switched off", async () => {
    const created = await book(standup);
    await server.repo.createMaintenance({ roomId: phuket.id, startAt: officeTime(DAY, "13:00"), endAt: officeTime(DAY, "15:00"), reason: "AV", createdBy: mali.id });
    await server.repo.updateRoom(chiangMai.id, { isActive: false });
    const before = await server.repo.findBooking(created.id);
    const patch = (body: Record<string, unknown>) => api(server, "PATCH", `/bookings/${created.id}`, { user: ploy.id, body });

    expect(await patch(slot("13:30", "14:30"))).toMatchObject({
      status: 409,
      body: { error: "Phuket is closed for maintenance at that time", code: "ROOM_MAINTENANCE" },
    });
    expect(await patch({ roomId: chiangMai.id })).toMatchObject({ status: 409, body: { error: "Chiang Mai is closed for booking" } });
    expect(await server.repo.findBooking(created.id)).toEqual(before);
  });

  it("logs the old and the new time of a move", async () => {
    const created = await book(standup);
    await api(server, "PATCH", `/bookings/${created.id}`, { user: ploy.id, body: slot("14:00", "15:00") });
    expect((await audit())[0]).toMatchObject({
      action: "updated",
      actorName: "Ploy Srisuk",
      summary: "moved from Tue 15 Jan, 10:00–11:00 to Tue 15 Jan, 14:00–15:00",
    });
  });

  describe("after check-in", () => {
    const checkIn = (id: string) => api(server, "POST", `/bookings/${id}/check-in`, { user: ploy.id });

    async function checkedInStandup() {
      const created = await book(standup);
      now = officeTime(DAY, "09:50");
      expect((await checkIn(created.id)).status).toBe(200);
      return created;
    }

    it("asks for a new check-in when the start moves", async () => {
      const { id } = await checkedInStandup();
      const moved = await api(server, "PATCH", `/bookings/${id}`, { user: ploy.id, body: slot("14:00", "15:00") });
      expect(moved).toMatchObject({ status: 200, body: { checkedInAt: null } });

      now = officeTime(DAY, "13:44");
      expect(await checkIn(id)).toMatchObject({ status: 409, body: { error: "Check-in opens at 13:45" } });
      now = officeTime(DAY, "13:45");
      expect((await checkIn(id)).status).toBe(200);
    });

    it("asks for a new check-in when the room changes", async () => {
      const { id } = await checkedInStandup();
      const moved = await api(server, "PATCH", `/bookings/${id}`, { user: ploy.id, body: { roomId: sukhothai.id } });
      expect(moved).toMatchObject({ status: 200, body: { roomId: sukhothai.id, checkedInAt: null } });
      expect((await checkIn(id)).status).toBe(200);
    });

    it("keeps the check-in when only the end changes", async () => {
      const { id } = await checkedInStandup();
      const extended = await api(server, "PATCH", `/bookings/${id}`, { user: ploy.id, body: slot("10:00", "11:30") });
      expect(extended).toMatchObject({
        status: 200,
        body: { ...slot("10:00", "11:30"), checkedInAt: officeTime(DAY, "09:50").toISOString() },
      });
    });
  });
});

describe("POST /bookings/:id/check-in", () => {
  it("opens 15 minutes before the start and closes 15 minutes after it", async () => {
    const created = await book(standup);
    const checkIn = (user = ploy.id) => api(server, "POST", `/bookings/${created.id}/check-in`, { user });

    now = officeTime(DAY, "09:40");
    expect(await checkIn()).toMatchObject({ status: 409, body: { error: "Check-in opens at 09:45" } });
    now = officeTime(DAY, "09:50");
    expect((await checkIn(ton.id)).status).toBe(403);
    const ok = await checkIn();
    expect(ok.status).toBe(200);
    expect(ok.body.checkedInAt).toBe(now.toISOString());
    expect(await checkIn()).toMatchObject({ status: 409, body: { error: "You already checked in" } });
    expect((await audit())[0]).toMatchObject({ action: "checked_in", summary: "Checked in at 09:50" });
  });

  it("is closed once 15 minutes have passed", async () => {
    const created = await book(standup);
    now = officeTime(DAY, "10:16");
    const res = await api(server, "POST", `/bookings/${created.id}/check-in`, { user: ploy.id });
    expect(res).toMatchObject({ status: 409, body: { error: "Check-in has closed for this booking" } });
  });
});

describe("POST /bookings/series", () => {
  const weekly = { roomId: sukhothai.id, title: "Guild", attendees: 8, ...slot("15:00", "16:00"), repeat: "weekly", count: 3 };

  it("books every free date and reports the ones that clash", async () => {
    await book({ ...weekly, title: "Taken", roomId: sukhothai.id, ...slot("15:30", "16:30", "2030-01-22") }, ton.id);
    const res = await api(server, "POST", "/bookings/series", { user: ploy.id, body: weekly });
    expect(res.status).toBe(201);
    expect(res.body.created).toBe(2);
    expect(res.body.occurrences.map((o: { status: string }) => o.status)).toEqual(["booked", "conflict", "booked"]);
    expect(res.body.occurrences[1].reason).toMatch(/^Already booked /);
    expect(res.body.occurrences[2].startAt).toBe(officeTime("2030-01-29", "15:00").toISOString());

    const mine = await server.repo.listBookings({ userId: ploy.id });
    expect(mine.map((b) => b.seriesId)).toEqual([res.body.seriesId, res.body.seriesId]);
  });

  it("previews with dryRun without booking anything", async () => {
    const res = await api(server, "POST", "/bookings/series", { user: ploy.id, body: { ...weekly, repeat: "daily", dryRun: true } });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ created: 0, seriesId: null });
    expect(res.body.occurrences.map((o: { status: string }) => o.status)).toEqual(["free", "free", "free"]);
    expect(await server.repo.listBookings({ userId: ploy.id })).toEqual([]);
  });

  it("answers 409 when no date is free", async () => {
    await server.repo.createMaintenance({ roomId: sukhothai.id, startAt: officeTime(DAY, "08:00"), endAt: officeTime("2030-01-30", "18:00"), reason: "Rebuild", createdBy: mali.id });
    const res = await api(server, "POST", "/bookings/series", { user: ploy.id, body: weekly });
    expect(res.status).toBe(409);
    expect(res.body.occurrences.every((o: { reason: string }) => o.reason === "Closed for maintenance (Rebuild)")).toBe(true);
  });

  it("validates the repeat and the number of dates", async () => {
    const post = (body: Record<string, unknown>) => api(server, "POST", "/bookings/series", { user: ploy.id, body });
    expect((await post({ ...weekly, repeat: "monthly" })).body.error).toBe("repeat must be daily or weekly");
    expect((await post({ ...weekly, count: 1 })).status).toBe(400);
    expect((await post({ ...weekly, count: 13 })).status).toBe(400);
    expect((await post({ ...weekly, attendees: 15 })).body.error).toBe("Sukhothai fits at most 14 people");
    expect((await api(server, "POST", "/bookings/series", { body: weekly })).status).toBe(401);
  });
});
