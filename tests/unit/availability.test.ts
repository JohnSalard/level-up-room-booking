import { describe, expect, it } from "vitest";
import { checkAvailability, findClash, nextFreeSlot } from "../../apps/api/src/bookings/availability.ts";
import { DEMO_ROOMS } from "../../apps/api/src/bookings/in-memory-repository.ts";

const at = (time: string, day = "2030-01-15") => new Date(`${day}T${time}:00+07:00`);
const range = (start: string, end: string, day?: string) => ({ startAt: at(start, day), endAt: at(end, day) });
const [chiangMai, phuket, sukhothai] = DEMO_ROOMS;

describe("findClash", () => {
  it("returns the first item that overlaps", () => {
    const items = [range("09:00", "10:00"), range("13:00", "14:00")];
    expect(findClash(range("13:30", "14:30"), items)).toBe(items[1]);
    expect(findClash(range("11:00", "12:00"), items)).toBeUndefined();
  });
});

describe("nextFreeSlot", () => {
  it("rounds up to the next quarter hour", () => {
    expect(nextFreeSlot(at("10:05"), 30, [])).toEqual(range("10:15", "10:45"));
    expect(nextFreeSlot(at("10:15"), 30, [])).toEqual(range("10:15", "10:45"));
  });

  it("starts at opening time when asked before 08:00", () => {
    expect(nextFreeSlot(at("06:40"), 60, [])).toEqual(range("08:00", "09:00"));
  });

  it("steps over busy times", () => {
    const busy = [range("10:00", "11:40")];
    expect(nextFreeSlot(at("10:05"), 30, busy)).toEqual(range("11:45", "12:15"));
  });

  it("moves to the next day when the meeting would end after 18:00", () => {
    expect(nextFreeSlot(at("17:40"), 30, [], 2)).toEqual(range("08:00", "08:30", "2030-01-16"));
    expect(nextFreeSlot(at("17:40"), 30, [], 1)).toBeNull();
  });
});

describe("checkAvailability", () => {
  const times = new Map([
    [phuket.id, { bookings: [range("10:00", "11:00")], maintenance: [] }],
    [sukhothai.id, { bookings: [], maintenance: [range("08:00", "12:00")] }],
  ]);

  it("lists the rooms that fit, smallest first, with why busy ones are busy", () => {
    const result = checkAvailability(DEMO_ROOMS, times, range("10:15", "10:45"), { attendees: 3, equipment: [] });
    expect(result.map((r) => [r.room.name, r.free])).toEqual([
      ["Chiang Mai", true],
      ["Phuket", false],
      ["Sukhothai", false],
    ]);
    expect(result[1]).toMatchObject({ reason: "booked", nextFree: range("11:15", "11:45") });
    expect(result[2]).toMatchObject({ reason: "maintenance", nextFree: range("12:15", "12:45") });
  });

  it("drops rooms without the seats, the equipment or that are switched off", () => {
    const rooms = [chiangMai, phuket, { ...sukhothai, isActive: false }];
    const result = checkAvailability(rooms, times, range("15:00", "16:00"), { attendees: 5, equipment: ["video"] });
    expect(result.map((r) => r.room.name)).toEqual(["Phuket"]);
  });
});
