import { describe, expect, it } from "vitest";
import { DEMO_ROOMS } from "../../apps/api/src/bookings/in-memory-repository.ts";
import { computeUsage, countWorkingDays } from "../../apps/api/src/bookings/stats.ts";
import type { Booking } from "../../apps/api/src/bookings/types.ts";

const at = (day: string, time: string) => new Date(`${day}T${time}:00+07:00`);
const [chiangMai, phuket] = DEMO_ROOMS;

function booking(roomId: string, day: string, start: string, end: string, extra: Partial<Booking> = {}): Booking {
  return {
    id: `${roomId}-${day}-${start}`,
    roomId,
    userId: "u",
    title: "t",
    attendees: 2,
    startAt: at(day, start),
    endAt: at(day, end),
    status: "confirmed",
    createdAt: at(day, "07:00"),
    notes: "",
    seriesId: null,
    checkedInAt: null,
    releasedAt: null,
    updatedAt: null,
    ...extra,
  };
}

describe("countWorkingDays", () => {
  it("counts Monday to Friday in local days", () => {
    expect(countWorkingDays(at("2030-01-14", "00:00"), at("2030-01-21", "00:00"))).toBe(5);
    expect(countWorkingDays(at("2030-01-19", "00:00"), at("2030-01-21", "00:00"))).toBe(0);
  });
});

describe("computeUsage", () => {
  const from = at("2030-01-14", "00:00");
  const to = at("2030-01-15", "00:00");

  it("adds booked time per room and per office hour", () => {
    const stats = computeUsage(
      DEMO_ROOMS,
      [
        booking(phuket.id, "2030-01-14", "09:30", "11:00", { checkedInAt: at("2030-01-14", "09:30") }),
        booking(phuket.id, "2030-01-14", "13:00", "14:00", { status: "released" }),
        booking(chiangMai.id, "2030-01-14", "17:00", "18:00", { status: "cancelled" }),
      ],
      from,
      to,
      at("2030-01-14", "18:00"),
    );
    expect(stats.workingDays).toBe(1);
    expect(stats.rooms[0]).toEqual({ roomId: phuket.id, name: "Phuket", building: "Tower A", bookings: 2, bookedMinutes: 90, utilisation: 90 / 600 });
    expect(stats.hours.find((h) => h.hour === 9)?.bookedMinutes).toBe(30);
    expect(stats.hours.find((h) => h.hour === 10)?.bookedMinutes).toBe(60);
    expect(stats.hours.find((h) => h.hour === 13)?.bookedMinutes).toBe(0);
    expect(stats.totals).toMatchObject({ bookings: 2, bookedMinutes: 90, cancelled: 1, checkedIn: 1, noShows: 1, noShowRate: 0.5 });
    expect(stats.totals.utilisation).toBeCloseTo(90 / (600 * 3));
  });

  it("has no no-show rate before anything started", () => {
    const stats = computeUsage(DEMO_ROOMS, [booking(phuket.id, "2030-01-14", "15:00", "16:00")], from, to, at("2030-01-14", "09:00"));
    expect(stats.totals.noShowRate).toBeNull();
  });
});
