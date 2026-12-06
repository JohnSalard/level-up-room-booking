import { describe, expect, it } from "vitest";
import {
  addDays,
  checkBookingTimes,
  checkInState,
  localDateKey,
  localTimeKey,
  parseLocalDate,
  startOfWeek,
} from "../../apps/api/src/bookings/rules.ts";

const at = (day: string, time: string) => new Date(`${day}T${time}:00+07:00`);
const NOW = at("2030-01-14", "09:00");

describe("checkBookingTimes", () => {
  it("accepts a quarter-hour booking inside office hours", () => {
    expect(checkBookingTimes(at("2030-01-15", "10:15"), at("2030-01-15", "11:45"), NOW)).toBeNull();
  });

  it("names the first rule that is broken, with the same messages as POST /bookings", () => {
    expect(checkBookingTimes(new Date("nope"), at("2030-01-15", "11:00"), NOW)).toBe("startAt and endAt must be ISO 8601 dates");
    expect(checkBookingTimes(at("2030-01-15", "11:00"), at("2030-01-15", "10:00"), NOW)).toBe("endAt must be after startAt");
    expect(checkBookingTimes(at("2030-01-13", "10:00"), at("2030-01-13", "11:00"), NOW)).toBe("Cannot book a room in the past");
    expect(checkBookingTimes(at("2030-01-15", "07:30"), at("2030-01-15", "08:30"), NOW)).toBe("Rooms can only be booked between 08:00 and 18:00");
    expect(checkBookingTimes(at("2030-01-15", "17:30"), at("2030-01-15", "18:15"), NOW)).toBe("Rooms can only be booked between 08:00 and 18:00");
    expect(checkBookingTimes(at("2030-01-15", "10:10"), at("2030-01-15", "11:00"), NOW)).toBe("Bookings must start and end on a quarter hour");
    expect(checkBookingTimes(at("2030-01-15", "09:00"), at("2030-01-15", "12:15"), NOW)).toBe("A booking can be at most 3 hours long");
  });

  it("allows a booking that ends exactly at 18:00", () => {
    expect(checkBookingTimes(at("2030-01-15", "17:00"), at("2030-01-15", "18:00"), NOW)).toBeNull();
  });
});

describe("checkInState", () => {
  const start = at("2030-01-15", "10:00");
  it("is too early before 09:45, open until 10:15 and closed after", () => {
    expect(checkInState(start, at("2030-01-15", "09:44"))).toBe("too-early");
    expect(checkInState(start, at("2030-01-15", "09:45"))).toBe("open");
    expect(checkInState(start, at("2030-01-15", "10:15"))).toBe("open");
    expect(checkInState(start, at("2030-01-15", "10:16"))).toBe("closed");
  });
});

describe("dates in office time", () => {
  it("parses real YYYY-MM-DD dates only", () => {
    expect(parseLocalDate("2030-01-15")?.getTime()).toBe(at("2030-01-15", "00:00").getTime());
    expect(parseLocalDate("2030-02-30")).toBeUndefined();
    expect(parseLocalDate("15/01/2030")).toBeUndefined();
    expect(parseLocalDate(20300115)).toBeUndefined();
  });

  it("finds the Monday of a week and formats keys", () => {
    expect(localDateKey(startOfWeek(at("2030-01-20", "12:00")))).toBe("2030-01-14");
    expect(localDateKey(startOfWeek(at("2030-01-14", "00:00")))).toBe("2030-01-14");
    expect(localDateKey(addDays(at("2030-01-31", "10:00"), 1))).toBe("2030-02-01");
    expect(localTimeKey(at("2030-01-15", "09:05"))).toBe("09:05");
  });
});
