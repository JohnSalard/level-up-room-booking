import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEMO_ROOMS, DEMO_USERS } from "../../apps/api/src/bookings/in-memory-repository.ts";
import { api, officeTime } from "../helpers/http.ts";
import { startTestServer, type TestServer } from "../helpers/test-server.ts";

const [ploy, ton, mali] = DEMO_USERS;
const [chiangMai, phuket] = DEMO_ROOMS;

let server: TestServer;

beforeEach(async () => {
  server = await startTestServer({ now: () => officeTime("2030-01-14", "09:00") });
});

afterEach(async () => {
  await server.close();
});

describe("GET /bookings/:id/ics", () => {
  it("downloads a calendar event for the owner", async () => {
    const booking = await server.repo.createBooking({
      roomId: phuket.id,
      userId: ploy.id,
      title: "Sprint planning, Q1",
      attendees: 6,
      startAt: officeTime("2030-01-15", "10:00"),
      endAt: officeTime("2030-01-15", "11:30"),
      notes: "Agenda:\nreview; plan",
    });
    const res = await api(server, "GET", `/bookings/${booking.id}/ics`, { user: ploy.id });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="booking-2030-01-15-sprint-planning-q1.ics"');
    const lines = (res.body as string).split("\r\n");
    expect(lines).toEqual(
      expect.arrayContaining([
        "BEGIN:VEVENT",
        `UID:${booking.id}@room-booking.local`,
        "DTSTART:20300115T030000Z",
        "DTEND:20300115T043000Z",
        "SUMMARY:Sprint planning\\, Q1",
        "LOCATION:Phuket\\, Tower A floor 3",
        "DESCRIPTION:Agenda:\\nreview\\; plan",
        "ORGANIZER;CN=Ploy Srisuk:mailto:ploy@acme.test",
        "STATUS:CONFIRMED",
      ]),
    );
  });

  it("is only for the owner or an admin", async () => {
    const booking = await server.repo.createBooking({
      roomId: phuket.id,
      userId: ploy.id,
      title: "1:1",
      attendees: 2,
      startAt: officeTime("2030-01-15", "10:00"),
      endAt: officeTime("2030-01-15", "10:30"),
    });
    expect((await api(server, "GET", `/bookings/${booking.id}/ics`, { user: ton.id })).status).toBe(403);
    expect((await api(server, "GET", `/bookings/${booking.id}/ics`, { user: mali.id })).status).toBe(200);
    expect((await api(server, "GET", `/bookings/${booking.id}/ics`)).status).toBe(401);
  });
});

describe("GET /me/bookings.csv", () => {
  it("exports every booking of the current user, safe to open in a spreadsheet", async () => {
    const first = await server.repo.createBooking({
      roomId: chiangMai.id,
      userId: ploy.id,
      title: "=HYPERLINK(\"http://example.test\")",
      attendees: 2,
      startAt: officeTime("2030-01-15", "09:00"),
      endAt: officeTime("2030-01-15", "09:30"),
    });
    await server.repo.checkInBooking(first.id, officeTime("2030-01-15", "08:55"));
    await server.repo.createBooking({
      roomId: phuket.id,
      userId: ploy.id,
      title: "Retro",
      attendees: 5,
      startAt: officeTime("2030-01-16", "14:00"),
      endAt: officeTime("2030-01-16", "15:00"),
      notes: "Bring sticky notes, pens",
    });
    await server.repo.createBooking({
      roomId: phuket.id,
      userId: ton.id,
      title: "Not mine",
      attendees: 5,
      startAt: officeTime("2030-01-16", "09:00"),
      endAt: officeTime("2030-01-16", "10:00"),
    });

    const res = await api(server, "GET", "/me/bookings.csv", { user: ploy.id });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="my-bookings-2030-01-14.csv"');
    expect((res.body as string).split("\r\n")).toEqual([
      "Title,Room,Building,Floor,Date,Start,End,Attendees,Status,Checked in,Notes",
      `"'=HYPERLINK(""http://example.test"")",Chiang Mai,Tower A,3,2030-01-15,09:00,09:30,2,confirmed,08:55,`,
      `Retro,Phuket,Tower A,3,2030-01-16,14:00,15:00,5,confirmed,,"Bring sticky notes, pens"`,
      "",
    ]);
  });
});
