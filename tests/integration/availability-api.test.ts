import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEMO_ROOMS, DEMO_USERS } from "../../apps/api/src/bookings/in-memory-repository.ts";
import { api, officeTime } from "../helpers/http.ts";
import { startTestServer, type TestServer } from "../helpers/test-server.ts";

const [, ton, mali] = DEMO_USERS;
const [chiangMai, phuket, sukhothai] = DEMO_ROOMS;
const DAY = "2030-01-15";

let server: TestServer;

beforeEach(async () => {
  server = await startTestServer({ now: () => officeTime("2030-01-14", "09:00") });
  await server.repo.createBooking({ roomId: phuket.id, userId: ton.id, title: "Retro", attendees: 6, startAt: officeTime(DAY, "10:00"), endAt: officeTime(DAY, "11:00") });
});

afterEach(async () => {
  await server.close();
});

function search(params: Record<string, string>) {
  const query = new URLSearchParams(params);
  return api(server, "GET", `/availability?${query.toString()}`);
}

const slot = (start: string, end: string) => ({
  startAt: officeTime(DAY, start).toISOString(),
  endAt: officeTime(DAY, end).toISOString(),
});

describe("GET /availability", () => {
  it("lists free rooms that fit, smallest first, and busy rooms with when they free up", async () => {
    const res = await search({ ...slot("10:00", "11:00"), attendees: "4" });
    expect(res.status).toBe(200);
    expect(res.body.available.map((room: { name: string }) => room.name)).toEqual(["Chiang Mai", "Sukhothai"]);
    expect(res.body.busy).toHaveLength(1);
    const [busy] = res.body.busy;
    expect(busy).toMatchObject({ room: { name: "Phuket" }, free: false, reason: "booked" });
    expect(new Date(busy.nextFree.startAt).getTime()).toBeGreaterThanOrEqual(officeTime(DAY, "11:00").getTime());
    expect(new Date(busy.nextFree.endAt).getTime() - new Date(busy.nextFree.startAt).getTime()).toBe(60 * 60 * 1000);
  });

  it("only returns rooms with enough seats and every piece of equipment", async () => {
    const big = await search({ ...slot("13:00", "14:00"), attendees: "10" });
    expect(big.body.available.map((room: { name: string }) => room.name)).toEqual(["Sukhothai"]);
    const projector = await search({ ...slot("13:00", "14:00"), attendees: "2", equipment: "projector" });
    expect(projector.body.available.map((room: { name: string }) => room.name)).toEqual(["Phuket", "Sukhothai"]);
  });

  it("treats maintenance as busy", async () => {
    await server.repo.createMaintenance({ roomId: chiangMai.id, startAt: officeTime(DAY, "12:00"), endAt: officeTime(DAY, "15:00"), reason: "Carpet", createdBy: mali.id });
    const res = await search({ ...slot("13:00", "14:00"), attendees: "2" });
    expect(res.body.busy).toEqual([expect.objectContaining({ reason: "maintenance", room: expect.objectContaining({ id: chiangMai.id }) })]);
  });

  it("leaves out disabled rooms", async () => {
    await server.repo.updateRoom(sukhothai.id, { isActive: false });
    const res = await search({ ...slot("13:00", "14:00"), attendees: "10" });
    expect(res.body).toMatchObject({ available: [], busy: [] });
  });

  it("checks the same time rules as booking", async () => {
    const tooLong = await search({ ...slot("09:00", "13:00"), attendees: "2" });
    expect(tooLong).toMatchObject({ status: 400, body: { error: "A booking can be at most 3 hours long" } });
    const late = await search({ ...slot("17:30", "18:30"), attendees: "2" });
    expect(late.body.error).toBe("Rooms can only be booked between 08:00 and 18:00");
    const past = await search({ startAt: officeTime("2030-01-13", "10:00").toISOString(), endAt: officeTime("2030-01-13", "11:00").toISOString() });
    expect(past.body.error).toBe("Cannot book a room in the past");
    expect((await search({ startAt: "soon", endAt: "later" })).status).toBe(400);
    expect((await search({ ...slot("10:00", "11:00"), attendees: "0" })).status).toBe(400);
  });

  it("does not need a user", async () => {
    const res = await search({ ...slot("15:00", "16:00") });
    expect(res.status).toBe(200);
    expect(res.body.attendees).toBe(1);
  });
});
