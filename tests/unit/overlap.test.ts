import { describe, expect, it } from "vitest";
import { overlaps } from "../../apps/api/src/bookings/overlap.ts";

const range = (start: string, end: string) => ({
  startAt: new Date(`2030-01-15T${start}:00+07:00`),
  endAt: new Date(`2030-01-15T${end}:00+07:00`),
});

describe("overlaps", () => {
  it("detects a partial overlap", () => {
    expect(overlaps(range("09:00", "10:00"), range("09:30", "10:30"))).toBe(true);
  });

  it("detects a range inside another", () => {
    expect(overlaps(range("09:00", "12:00"), range("10:00", "11:00"))).toBe(true);
  });

  it("detects identical ranges", () => {
    expect(overlaps(range("14:00", "15:00"), range("14:00", "15:00"))).toBe(true);
  });

  it("returns false for ranges far apart", () => {
    expect(overlaps(range("09:00", "10:00"), range("13:00", "14:00"))).toBe(false);
  });

  it("is symmetric", () => {
    const a = range("09:00", "10:00");
    const b = range("09:45", "11:00");
    expect(overlaps(a, b)).toBe(overlaps(b, a));
  });
});
