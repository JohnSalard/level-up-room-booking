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
  now = officeTime("2030-01-15", "10:05");
  server = await startTestServer({ now: () => now });
});

afterEach(async () => {
  await server.close();
});

const names = (rooms: { name: string }[]) => rooms.map((room) => room.name);

describe("GET /rooms with filters", () => {
  it("still lists every active room by name without filters", async () => {
    const res = await api(server, "GET", "/rooms");
    expect(res.status).toBe(200);
    expect(names(res.body)).toEqual(["Chiang Mai", "Phuket", "Sukhothai"]);
    expect(res.body[1]).toMatchObject({ building: "Tower A", equipment: ["projector", "video", "whiteboard"], isActive: true });
  });

  it("filters by capacity, equipment, floor, building and part of the name", async () => {
    expect(names((await api(server, "GET", "/rooms?capacity=8")).body)).toEqual(["Phuket", "Sukhothai"]);
    expect(names((await api(server, "GET", "/rooms?capacity=10&equipment=projector,video")).body)).toEqual(["Sukhothai"]);
    expect(names((await api(server, "GET", "/rooms?equipment=whiteboard&equipment=video")).body)).toEqual(["Phuket", "Sukhothai"]);
    expect(names((await api(server, "GET", "/rooms?floor=5")).body)).toEqual(["Sukhothai"]);
    expect(names((await api(server, "GET", "/rooms?q=UK")).body)).toEqual(["Phuket", "Sukhothai"]);
    expect((await api(server, "GET", "/rooms?building=Riverside")).body).toEqual([]);
  });

  it("rejects unknown equipment and numbers that are not whole numbers", async () => {
    const equipment = await api(server, "GET", "/rooms?equipment=jacuzzi");
    expect(equipment.status).toBe(400);
    expect(equipment.body.error).toContain("Unknown equipment: jacuzzi");
    expect((await api(server, "GET", "/rooms?capacity=many")).status).toBe(400);
  });

  it("leaves out disabled rooms unless includeInactive=true", async () => {
    await server.repo.updateRoom(chiangMai.id, { isActive: false });
    expect(names((await api(server, "GET", "/rooms")).body)).toEqual(["Phuket", "Sukhothai"]);
    expect(names((await api(server, "GET", "/rooms?includeInactive=true")).body)).toEqual(["Chiang Mai", "Phuket", "Sukhothai"]);
  });
});

describe("GET /rooms/:id/schedule", () => {
  it("returns the day's confirmed bookings with names, its maintenance and the next free half hour", async () => {
    const day = "2030-01-15";
    await server.repo.createBooking({ roomId: phuket.id, userId: ploy.id, title: "Standup", attendees: 5, startAt: officeTime(day, "09:00"), endAt: officeTime(day, "10:00") });
    await server.repo.createBooking({ roomId: phuket.id, userId: ton.id, title: "Retro", attendees: 6, startAt: officeTime(day, "13:00"), endAt: officeTime(day, "14:00") });
    const cancelled = await server.repo.createBooking({ roomId: phuket.id, userId: ton.id, title: "Gone", attendees: 2, startAt: officeTime(day, "15:00"), endAt: officeTime(day, "16:00") });
    await server.repo.setBookingStatus(cancelled.id, "cancelled");
    await server.repo.createBooking({ roomId: phuket.id, userId: ton.id, title: "Tomorrow", attendees: 2, startAt: officeTime("2030-01-16", "09:00"), endAt: officeTime("2030-01-16", "10:00") });
    await server.repo.createMaintenance({ roomId: phuket.id, startAt: officeTime(day, "16:30"), endAt: officeTime(day, "18:00"), reason: "Cleaning", createdBy: mali.id });

    const res = await api(server, "GET", `/rooms/${phuket.id}/schedule?date=${day}`);
    expect(res.status).toBe(200);
    expect(res.body.date).toBe(day);
    expect(res.body.bookings.map((b: { title: string; userName: string }) => [b.title, b.userName])).toEqual([
      ["Standup", "Ploy Srisuk"],
      ["Retro", "Ton Chaiyo"],
    ]);
    expect(res.body.maintenance).toHaveLength(1);
    expect(res.body.nextFree).toEqual({
      startAt: officeTime(day, "10:15").toISOString(),
      endAt: officeTime(day, "10:45").toISOString(),
    });
  });

  it("looks at the next days when today is full", async () => {
    await server.repo.createMaintenance({ roomId: chiangMai.id, startAt: officeTime("2030-01-15", "08:00"), endAt: officeTime("2030-01-15", "18:00"), reason: "Painting", createdBy: mali.id });
    const res = await api(server, "GET", `/rooms/${chiangMai.id}/schedule`);
    expect(res.body.date).toBe("2030-01-15");
    expect(res.body.nextFree.startAt).toBe(officeTime("2030-01-16", "08:00").toISOString());
  });

  it("answers 400 for a bad date and 404 for an unknown room", async () => {
    expect((await api(server, "GET", `/rooms/${phuket.id}/schedule?date=2030-02-30`)).status).toBe(400);
    expect((await api(server, "GET", `/rooms/${randomUUID()}/schedule`)).status).toBe(404);
    expect((await api(server, "GET", "/rooms/not-an-id/schedule")).body).toEqual({ error: "Room not found" });
  });
});

describe("GET /rooms/:id/week", () => {
  it("groups the room's bookings from Monday to Sunday", async () => {
    await server.repo.createBooking({ roomId: sukhothai.id, userId: ploy.id, title: "Roadmap", attendees: 10, startAt: officeTime("2030-01-15", "10:00"), endAt: officeTime("2030-01-15", "12:00") });
    await server.repo.createBooking({ roomId: sukhothai.id, userId: ton.id, title: "Guild", attendees: 8, startAt: officeTime("2030-01-17", "15:30"), endAt: officeTime("2030-01-17", "17:00") });
    await server.repo.createBooking({ roomId: sukhothai.id, userId: ton.id, title: "Next week", attendees: 8, startAt: officeTime("2030-01-21", "09:00"), endAt: officeTime("2030-01-21", "10:00") });

    const res = await api(server, "GET", `/rooms/${sukhothai.id}/week?start=2030-01-16`);
    expect(res.status).toBe(200);
    expect(res.body.start).toBe("2030-01-14");
    expect(res.body.days.map((day: { date: string }) => day.date)).toEqual([
      "2030-01-14", "2030-01-15", "2030-01-16", "2030-01-17", "2030-01-18", "2030-01-19", "2030-01-20",
    ]);
    expect(res.body.days.map((day: { bookings: unknown[] }) => day.bookings.length)).toEqual([0, 1, 0, 1, 0, 0, 0]);
  });
});

describe("GET /schedule/day", () => {
  it("returns every active room with that day's confirmed bookings and maintenance", async () => {
    await server.repo.createBooking({ roomId: phuket.id, userId: ploy.id, title: "Planning", attendees: 6, startAt: officeTime("2030-01-15", "10:30"), endAt: officeTime("2030-01-15", "12:00") });
    await server.repo.createBooking({ roomId: chiangMai.id, userId: ton.id, title: "Other day", attendees: 2, startAt: officeTime("2030-01-16", "10:30"), endAt: officeTime("2030-01-16", "11:00") });
    await server.repo.createMaintenance({ roomId: sukhothai.id, startAt: officeTime("2030-01-15", "08:00"), endAt: officeTime("2030-01-15", "09:00"), reason: "Cleaning", createdBy: mali.id });

    const res = await api(server, "GET", "/schedule/day?date=2030-01-15");
    expect(res.status).toBe(200);
    expect(names(res.body.rooms)).toEqual(["Chiang Mai", "Phuket", "Sukhothai"]);
    expect(res.body.bookings.map((b: { title: string }) => b.title)).toEqual(["Planning"]);
    expect(res.body.bookings[0].userName).toBe("Ploy Srisuk");
    expect(res.body.maintenance.map((m: { reason: string }) => m.reason)).toEqual(["Cleaning"]);
    expect((await api(server, "GET", "/schedule/day?date=tomorrow")).status).toBe(400);
  });
});
