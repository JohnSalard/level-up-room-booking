import { describe, expect, it } from "vitest";
import { filterRooms } from "../../apps/api/src/bookings/catalogue.ts";
import { DEMO_ROOMS } from "../../apps/api/src/bookings/in-memory-repository.ts";
import { expandOccurrences, isRepeat } from "../../apps/api/src/bookings/recurrence.ts";

const at = (day: string, time: string) => new Date(`${day}T${time}:00+07:00`);

describe("expandOccurrences", () => {
  const first = { startAt: at("2030-01-30", "10:00"), endAt: at("2030-01-30", "11:00") };

  it("repeats daily at the same office time, across month ends", () => {
    expect(expandOccurrences(first, "daily", 3).map((o) => o.startAt)).toEqual([
      at("2030-01-30", "10:00"),
      at("2030-01-31", "10:00"),
      at("2030-02-01", "10:00"),
    ]);
  });

  it("repeats weekly", () => {
    const weekly = expandOccurrences(first, "weekly", 2);
    expect(weekly[1]).toEqual({ startAt: at("2030-02-06", "10:00"), endAt: at("2030-02-06", "11:00") });
  });

  it("knows the repeat values", () => {
    expect(isRepeat("weekly")).toBe(true);
    expect(isRepeat("monthly")).toBe(false);
    expect(isRepeat(undefined)).toBe(false);
  });
});

describe("filterRooms", () => {
  const names = (search: Parameters<typeof filterRooms>[1]) => filterRooms(DEMO_ROOMS, search).map((room) => room.name);

  it("combines every filter", () => {
    expect(names({})).toEqual(["Chiang Mai", "Phuket", "Sukhothai"]);
    expect(names({ q: "  chiang " })).toEqual(["Chiang Mai"]);
    expect(names({ minCapacity: 8, equipment: ["video"] })).toEqual(["Phuket", "Sukhothai"]);
    expect(names({ floor: 3, equipment: ["projector"] })).toEqual(["Phuket"]);
    expect(names({ building: "Tower A", minCapacity: 15 })).toEqual([]);
  });
});
