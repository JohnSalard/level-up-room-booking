import { describe, expect, it } from "vitest";
import { roomStatus, type BusySlot } from "../../apps/web/lib/room-status.ts";

// vitest.config.ts sets TZ to Asia/Bangkok, the office time
const at = (time: string) => new Date(`2026-12-10T${time}:00+07:00`);
const slot = (start: string, end: string, kind: BusySlot["kind"] = "booking"): BusySlot => ({
  startAt: at(start).toISOString(),
  endAt: at(end).toISOString(),
  kind,
});

describe("roomStatus", () => {
  it("is free until the next booking", () => {
    expect(roomStatus([slot("14:00", "15:00"), slot("11:00", "12:00")], at("10:20"))).toEqual({ kind: "free", label: "Free until 11:00" });
  });

  it("is free the rest of the day when nothing follows", () => {
    expect(roomStatus([slot("08:00", "09:00")], at("10:20")).label).toBe("Free the rest of today");
    expect(roomStatus([], at("07:30")).label).toBe("Free all day");
  });

  it("counts back-to-back bookings as one busy stretch", () => {
    const slots = [slot("10:00", "11:00"), slot("11:00", "12:30"), slot("13:00", "14:00")];
    expect(roomStatus(slots, at("10:20"))).toEqual({ kind: "busy", label: "Busy until 12:30" });
  });

  it("is free at the minute a booking ends and busy at the minute it starts", () => {
    const slots = [slot("10:00", "11:00")];
    expect(roomStatus(slots, at("11:00")).kind).toBe("free");
    expect(roomStatus(slots, at("10:00")).kind).toBe("busy");
  });

  it("says closed during maintenance and after office hours", () => {
    expect(roomStatus([slot("10:00", "12:00", "maintenance")], at("10:20"))).toEqual({ kind: "closed", label: "Closed until 12:00" });
    expect(roomStatus([slot("10:00", "18:00", "maintenance")], at("10:20")).label).toBe("Closed for today");
    expect(roomStatus([], at("18:00"))).toEqual({ kind: "closed", label: "Office closed" });
  });
});
