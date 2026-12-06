import { overlaps, type TimeRange } from "./overlap.ts";
import { CLOSING_HOUR, OPENING_HOUR, SLOT_MINUTES, addDays } from "./rules.ts";
import type { Equipment, Room } from "./types.ts";

const MINUTE = 60 * 1000;

/** The first item that clashes with `range`, using the same `overlaps()` as POST /bookings. */
export function findClash<T extends TimeRange>(range: TimeRange, items: readonly T[]): T | undefined {
  return items.find((item) => overlaps(item, range));
}

function roundUpToSlot(date: Date): Date {
  const rounded = new Date(date);
  rounded.setSeconds(0, 0);
  if (rounded < date) rounded.setMinutes(rounded.getMinutes() + 1);
  const rest = rounded.getMinutes() % SLOT_MINUTES;
  if (rest !== 0) rounded.setMinutes(rounded.getMinutes() + SLOT_MINUTES - rest);
  return rounded;
}

function atLocalTime(day: Date, hour: number, minute = 0): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
}

function endsByClosing(start: Date, end: Date): boolean {
  const closing = atLocalTime(start, CLOSING_HOUR);
  return end <= closing;
}

/**
 * Earliest start on a quarter hour, at or after `from`, where a meeting of `durationMinutes`
 * fits inside office hours and clashes with nothing in `busy`. Looks at most `days` calendar days ahead.
 */
export function nextFreeSlot(
  from: Date,
  durationMinutes: number,
  busy: readonly TimeRange[],
  days = 1,
): TimeRange | null {
  const lastDay = atLocalTime(addDays(from, days - 1), CLOSING_HOUR);
  let start = roundUpToSlot(from);
  if (start < atLocalTime(start, OPENING_HOUR)) start = atLocalTime(start, OPENING_HOUR);

  while (start < lastDay) {
    const end = new Date(start.getTime() + durationMinutes * MINUTE);
    if (!endsByClosing(start, end)) {
      start = atLocalTime(addDays(start, 1), OPENING_HOUR);
      continue;
    }
    const range = { startAt: start, endAt: end };
    if (!findClash(range, busy)) return range;
    start = new Date(start.getTime() + SLOT_MINUTES * MINUTE);
  }
  return null;
}

export interface RoomNeeds {
  attendees: number;
  equipment: readonly Equipment[];
}

export function fitsNeeds(room: Room, needs: RoomNeeds): boolean {
  return room.isActive && room.capacity >= needs.attendees && needs.equipment.every((item) => room.equipment.includes(item));
}

export interface RoomTimes {
  bookings: readonly TimeRange[];
  maintenance: readonly TimeRange[];
}

export type RoomAvailability =
  | { room: Room; free: true }
  | { room: Room; free: false; reason: "booked" | "maintenance"; busy: TimeRange; nextFree: TimeRange | null };

/**
 * For every room that fits the needs: is it free for `range`? Busy rooms also get the next free start
 * on the same day for the same length. `timesByRoom` holds the confirmed bookings and maintenance of each room.
 */
export function checkAvailability(
  rooms: readonly Room[],
  timesByRoom: ReadonlyMap<string, RoomTimes>,
  range: TimeRange,
  needs: RoomNeeds,
): RoomAvailability[] {
  const minutes = Math.round((range.endAt.getTime() - range.startAt.getTime()) / MINUTE);
  return rooms
    .filter((room) => fitsNeeds(room, needs))
    .sort((a, b) => a.capacity - b.capacity || a.name.localeCompare(b.name))
    .map((room): RoomAvailability => {
      const times = timesByRoom.get(room.id) ?? { bookings: [], maintenance: [] };
      const blocked = findClash(range, times.maintenance);
      const booked = findClash(range, times.bookings);
      const clash = blocked ?? booked;
      if (!clash) return { room, free: true };
      const busy = [...times.bookings, ...times.maintenance];
      return {
        room,
        free: false,
        reason: blocked ? "maintenance" : "booked",
        busy: { startAt: clash.startAt, endAt: clash.endAt },
        nextFree: nextFreeSlot(range.startAt, minutes, busy, 1),
      };
    });
}
