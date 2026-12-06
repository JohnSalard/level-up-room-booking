// Date and time-grid helpers for the calendar screens. Dates are office time (the server's TZ),
// written as YYYY-MM-DD keys. No imports, so the unit tests can load this file directly.

export const OPENING_HOUR = 8;
export const CLOSING_HOUR = 18;

const DAY_MINUTES = (CLOSING_HOUR - OPENING_HOUR) * 60;

export function dateKey(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mm}-${dd}`;
}

/** local midnight of a YYYY-MM-DD key, or null when it is not a real date */
export function parseDateKey(key: unknown): Date | null {
  if (typeof key !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

export function shiftDateKey(key: string, days: number): string {
  const date = parseDateKey(key) ?? new Date();
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

/** Monday of the week that holds the day */
export function weekStartKey(key: string): string {
  const date = parseDateKey(key) ?? new Date();
  return shiftDateKey(dateKey(date), -((date.getDay() + 6) % 7));
}

export function isWeekend(key: string): boolean {
  const day = (parseDateKey(key) ?? new Date()).getDay();
  return day === 0 || day === 6;
}

/** "HH:MM" of an ISO time in office time */
export function timeKey(iso: string): string {
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function durationMinutes(startIso: string, endIso: string): number {
  return Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000);
}

/** "2026-12-07" + "09:30" → ISO string of that office time */
export function officeIso(date: string, time: string): string {
  return new Date(`${date}T${time}:00`).toISOString();
}

/**
 * Where a time range sits on a 08:00-18:00 track of `day`, in percent of the track.
 * Parts outside office hours are cut off; null when nothing is left.
 */
export function trackPosition(startIso: string, endIso: string, day: string): { offset: number; size: number } | null {
  const midnight = parseDateKey(day);
  if (!midnight) return null;
  const open = midnight.getTime() + OPENING_HOUR * 3600000;
  const start = Math.max(new Date(startIso).getTime(), open);
  const end = Math.min(new Date(endIso).getTime(), open + DAY_MINUTES * 60000);
  if (end <= start) return null;
  return {
    offset: ((start - open) / 60000 / DAY_MINUTES) * 100,
    size: ((end - start) / 60000 / DAY_MINUTES) * 100,
  };
}

/** ["08:00", "09:00", …, "17:00"] */
export function officeHours(): string[] {
  return Array.from({ length: CLOSING_HOUR - OPENING_HOUR }, (_, i) => `${String(OPENING_HOUR + i).padStart(2, "0")}:00`);
}

/** position of "now" on the track of `day`, or null when now is not inside that day's office hours */
export function nowPosition(now: Date, day: string): number | null {
  if (dateKey(now) !== day) return null;
  const minutes = now.getHours() * 60 + now.getMinutes() - OPENING_HOUR * 60;
  if (minutes < 0 || minutes > DAY_MINUTES) return null;
  return (minutes / DAY_MINUTES) * 100;
}
