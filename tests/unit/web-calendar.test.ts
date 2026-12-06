import { describe, expect, it } from "vitest";
import {
  dateKey,
  durationMinutes,
  isWeekend,
  nowPosition,
  officeHours,
  officeIso,
  parseDateKey,
  shiftDateKey,
  timeKey,
  trackPosition,
  weekStartKey,
} from "../../apps/web/lib/calendar.ts";
import { durationLabel, withOption } from "../../apps/web/lib/form-options.ts";

const iso = (day: string, time: string) => new Date(`${day}T${time}:00+07:00`).toISOString();

describe("web calendar helpers", () => {
  it("reads and moves YYYY-MM-DD keys in office time", () => {
    expect(parseDateKey("2030-01-15")?.getDate()).toBe(15);
    expect(parseDateKey("2030-02-30")).toBeNull();
    expect(parseDateKey(undefined)).toBeNull();
    expect(shiftDateKey("2030-01-31", 1)).toBe("2030-02-01");
    expect(weekStartKey("2030-01-20")).toBe("2030-01-14");
    expect(isWeekend("2030-01-19")).toBe(true);
    expect(isWeekend("2030-01-18")).toBe(false);
    expect(dateKey(new Date(iso("2030-01-15", "23:30")))).toBe("2030-01-15");
  });

  it("turns a date and a time into the ISO instant, and back", () => {
    expect(officeIso("2030-01-15", "09:30")).toBe("2030-01-15T02:30:00.000Z");
    expect(timeKey(iso("2030-01-15", "09:30"))).toBe("09:30");
    expect(durationMinutes(iso("2030-01-15", "09:30"), iso("2030-01-15", "11:00"))).toBe(90);
  });

  it("places a range on the 08:00-18:00 track", () => {
    expect(trackPosition(iso("2030-01-15", "08:00"), iso("2030-01-15", "09:00"), "2030-01-15")).toEqual({ offset: 0, size: 10 });
    expect(trackPosition(iso("2030-01-15", "13:00"), iso("2030-01-15", "14:30"), "2030-01-15")).toEqual({ offset: 50, size: 15 });
    // cut to office hours, and nothing outside them
    expect(trackPosition(iso("2030-01-15", "07:00"), iso("2030-01-15", "08:30"), "2030-01-15")).toEqual({ offset: 0, size: 5 });
    expect(trackPosition(iso("2030-01-15", "18:00"), iso("2030-01-15", "19:00"), "2030-01-15")).toBeNull();
    expect(trackPosition(iso("2030-01-14", "08:00"), iso("2030-01-16", "18:00"), "2030-01-15")).toEqual({ offset: 0, size: 100 });
  });

  it("marks now only inside that day's office hours", () => {
    expect(nowPosition(new Date(iso("2030-01-15", "13:00")), "2030-01-15")).toBe(50);
    expect(nowPosition(new Date(iso("2030-01-15", "19:00")), "2030-01-15")).toBeNull();
    expect(nowPosition(new Date(iso("2030-01-16", "13:00")), "2030-01-15")).toBeNull();
    expect(officeHours()).toHaveLength(10);
    expect(officeHours()[0]).toBe("08:00");
  });
});

describe("form options", () => {
  it("labels durations", () => {
    expect(durationLabel(30)).toBe("30 min");
    expect(durationLabel(60)).toBe("1 hour");
    expect(durationLabel(90)).toBe("1.5 hours");
  });

  it("adds a prefilled value that is not in the list, in order", () => {
    expect(withOption(["09:00", "09:30"], "09:15", (a, b) => a.localeCompare(b))).toEqual(["09:00", "09:15", "09:30"]);
    expect(withOption([30, 60], 60, (a, b) => a - b)).toEqual([30, 60]);
    expect(withOption([30, 60], undefined, (a, b) => a - b)).toEqual([30, 60]);
  });
});
