import { CLOSING_HOUR, OPENING_HOUR, addDays, startOfLocalDay } from "./rules.ts";
import type { Booking, Room } from "./types.ts";

const MINUTE = 60 * 1000;
const OFFICE_MINUTES_PER_DAY = (CLOSING_HOUR - OPENING_HOUR) * 60;

export interface RoomUsage {
  roomId: string;
  name: string;
  building: string;
  /** confirmed and released bookings (cancelled ones are left out) */
  bookings: number;
  bookedMinutes: number;
  /** booked share of office hours on working days, 0..1 */
  utilisation: number;
}

export interface HourUsage {
  /** local hour, 8 = 08:00-09:00 */
  hour: number;
  bookedMinutes: number;
  /** booked share of that hour over all rooms and working days, 0..1 */
  occupancy: number;
}

export interface UsageStats {
  from: Date;
  to: Date;
  workingDays: number;
  totals: {
    bookings: number;
    bookedMinutes: number;
    cancelled: number;
    checkedIn: number;
    noShows: number;
    /** released / (released + checked in) for bookings that already started; null when none started */
    noShowRate: number | null;
    utilisation: number;
  };
  rooms: RoomUsage[];
  hours: HourUsage[];
}

/** Monday to Friday between `from` (inclusive) and `to` (exclusive), counted in local days */
export function countWorkingDays(from: Date, to: Date): number {
  let count = 0;
  for (let day = startOfLocalDay(from); day < to; day = addDays(day, 1)) {
    const weekday = day.getDay();
    if (weekday !== 0 && weekday !== 6) count += 1;
  }
  return count;
}

/** Minutes of [start, end) that fall inside each office hour, keyed by local hour. */
function minutesPerHour(start: Date, end: Date): Map<number, number> {
  const result = new Map<number, number>();
  for (let hour = OPENING_HOUR; hour < CLOSING_HOUR; hour += 1) {
    const hourStart = new Date(start.getFullYear(), start.getMonth(), start.getDate(), hour);
    const hourEnd = new Date(hourStart.getTime() + 60 * MINUTE);
    const overlap = Math.min(end.getTime(), hourEnd.getTime()) - Math.max(start.getTime(), hourStart.getTime());
    if (overlap > 0) result.set(hour, Math.round(overlap / MINUTE));
  }
  return result;
}

/**
 * Usage of the rooms between `from` and `to`. `bookings` are every booking that starts in that window,
 * whatever its status; `now` decides which bookings already started (for the no-show rate).
 */
export function computeUsage(rooms: readonly Room[], bookings: readonly Booking[], from: Date, to: Date, now: Date): UsageStats {
  const workingDays = countWorkingDays(from, to);
  const capacityMinutes = workingDays * OFFICE_MINUTES_PER_DAY;
  const byRoom = new Map(rooms.map((room) => [room.id, { bookings: 0, bookedMinutes: 0 }]));
  const byHour = new Map<number, number>();
  let cancelled = 0;
  let checkedIn = 0;
  let noShows = 0;

  for (const booking of bookings) {
    if (booking.status === "cancelled") {
      cancelled += 1;
      continue;
    }
    const usage = byRoom.get(booking.roomId);
    if (usage) usage.bookings += 1;

    if (booking.status === "released") {
      noShows += 1;
      continue;
    }
    if (booking.checkedInAt) checkedIn += 1;
    const minutes = Math.round((booking.endAt.getTime() - booking.startAt.getTime()) / MINUTE);
    if (usage) usage.bookedMinutes += minutes;
    for (const [hour, value] of minutesPerHour(booking.startAt, booking.endAt)) {
      byHour.set(hour, (byHour.get(hour) ?? 0) + value);
    }
  }

  const roomUsage: RoomUsage[] = rooms
    .map((room) => {
      const usage = byRoom.get(room.id) ?? { bookings: 0, bookedMinutes: 0 };
      return {
        roomId: room.id,
        name: room.name,
        building: room.building,
        bookings: usage.bookings,
        bookedMinutes: usage.bookedMinutes,
        utilisation: capacityMinutes > 0 ? Math.min(1, usage.bookedMinutes / capacityMinutes) : 0,
      };
    })
    .sort((a, b) => b.utilisation - a.utilisation || a.name.localeCompare(b.name));

  const hourCapacity = workingDays * rooms.length * 60;
  const hours: HourUsage[] = [];
  for (let hour = OPENING_HOUR; hour < CLOSING_HOUR; hour += 1) {
    const bookedMinutes = byHour.get(hour) ?? 0;
    hours.push({ hour, bookedMinutes, occupancy: hourCapacity > 0 ? Math.min(1, bookedMinutes / hourCapacity) : 0 });
  }

  const startedNoShowBase = bookings.filter(
    (b) => b.startAt <= now && (b.status === "released" || (b.status === "confirmed" && b.checkedInAt)),
  );
  const startedNoShows = startedNoShowBase.filter((b) => b.status === "released").length;
  const bookedMinutes = roomUsage.reduce((sum, room) => sum + room.bookedMinutes, 0);

  return {
    from,
    to,
    workingDays,
    totals: {
      bookings: roomUsage.reduce((sum, room) => sum + room.bookings, 0),
      bookedMinutes,
      cancelled,
      checkedIn,
      noShows,
      noShowRate: startedNoShowBase.length > 0 ? startedNoShows / startedNoShowBase.length : null,
      utilisation: capacityMinutes > 0 && rooms.length > 0 ? Math.min(1, bookedMinutes / (capacityMinutes * rooms.length)) : 0,
    },
    rooms: roomUsage,
    hours,
  };
}
