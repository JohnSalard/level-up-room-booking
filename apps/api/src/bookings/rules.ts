// Time rules for the endpoints that place or move a booking (edit, recurring, waitlist, availability).
// They are the same checks, in the same order and with the same messages, as POST /bookings
// (apps/api/src/routes/bookings.ts). Times are office time: the server runs with TZ=Asia/Bangkok.

export const OPENING_HOUR = 8;
export const CLOSING_HOUR = 18;
export const SLOT_MINUTES = 15;
export const MAX_BOOKING_MINUTES = 3 * 60;
/** check-in opens this many minutes before the start, and a booking without check-in is released this long after it */
export const CHECK_IN_MINUTES = 15;
export const MAX_OCCURRENCES = 12;

const MINUTE = 60 * 1000;

export function isValidDate(value: Date): boolean {
  return !Number.isNaN(value.getTime());
}

/** Returns the message of the first rule the range breaks, or null when it can be booked. */
export function checkBookingTimes(start: Date, end: Date, now: Date): string | null {
  if (!isValidDate(start) || !isValidDate(end)) return "startAt and endAt must be ISO 8601 dates";
  if (end <= start) return "endAt must be after startAt";
  if (start.getTime() < now.getTime()) return "Cannot book a room in the past";
  if (
    start.getHours() < OPENING_HOUR ||
    end.getHours() > CLOSING_HOUR ||
    (end.getHours() === CLOSING_HOUR && end.getMinutes() > 0)
  ) {
    return "Rooms can only be booked between 08:00 and 18:00";
  }
  if (start.getMinutes() % SLOT_MINUTES !== 0 || end.getMinutes() % SLOT_MINUTES !== 0) {
    return "Bookings must start and end on a quarter hour";
  }
  if (end.getTime() - start.getTime() > MAX_BOOKING_MINUTES * MINUTE) {
    return "A booking can be at most 3 hours long";
  }
  return null;
}

export type CheckInState = "too-early" | "open" | "closed";

export function checkInState(startAt: Date, now: Date): CheckInState {
  const opensAt = startAt.getTime() - CHECK_IN_MINUTES * MINUTE;
  const closesAt = startAt.getTime() + CHECK_IN_MINUTES * MINUTE;
  if (now.getTime() < opensAt) return "too-early";
  if (now.getTime() > closesAt) return "closed";
  return "open";
}

/** "2026-12-07" → local midnight of that day, or undefined when the text is not a real date */
export function parseLocalDate(value: unknown): Date | undefined {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return undefined;
  return date;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Monday of the week that holds `date`, at local midnight */
export function startOfWeek(date: Date): Date {
  const day = startOfLocalDay(date);
  const offset = (day.getDay() + 6) % 7;
  return addDays(day, -offset);
}

/** local calendar date as YYYY-MM-DD */
export function localDateKey(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mm}-${dd}`;
}

/** local time as HH:MM */
export function localTimeKey(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
