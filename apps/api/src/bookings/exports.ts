import { localDateKey, localTimeKey } from "./rules.ts";
import type { Booking, Room, User } from "./types.ts";

// ---------- iCalendar (RFC 5545) ----------

function icsDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** escapes TEXT values: backslash, semicolon, comma and line breaks */
export function escapeIcsText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** folds a content line to 75 octets, continuation lines start with one space */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let currentBytes = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74;
    if (currentBytes + bytes > limit) {
      parts.push(current);
      current = "";
      currentBytes = 0;
    }
    current += char;
    currentBytes += bytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

export function bookingToIcs(booking: Booking, room: Room, organizer: User | undefined, now: Date): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Room Booking//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${booking.id}@room-booking.local`,
    `DTSTAMP:${icsDate(now)}`,
    `DTSTART:${icsDate(booking.startAt)}`,
    `DTEND:${icsDate(booking.endAt)}`,
    `SUMMARY:${escapeIcsText(booking.title)}`,
    `LOCATION:${escapeIcsText(`${room.name}, ${room.building} floor ${room.floor}`)}`,
  ];
  if (booking.notes) lines.push(`DESCRIPTION:${escapeIcsText(booking.notes)}`);
  if (organizer) lines.push(`ORGANIZER;CN=${escapeIcsText(organizer.name)}:mailto:${organizer.email}`);
  lines.push(`STATUS:${booking.status === "confirmed" ? "CONFIRMED" : "CANCELLED"}`, "END:VEVENT", "END:VCALENDAR");
  return lines.map(foldIcsLine).join("\r\n") + "\r\n";
}

// ---------- CSV (RFC 4180) ----------

/**
 * Quotes a cell when needed. Cells that a spreadsheet would run as a formula
 * (starting with = + - @ or a tab/CR) get a leading apostrophe.
 */
export function csvCell(value: string | number): string {
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: readonly string[], rows: readonly (readonly (string | number)[])[]): string {
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export const MY_BOOKINGS_CSV_HEADER = [
  "Title",
  "Room",
  "Building",
  "Floor",
  "Date",
  "Start",
  "End",
  "Attendees",
  "Status",
  "Checked in",
  "Notes",
] as const;

export function myBookingsCsv(bookings: readonly Booking[], rooms: ReadonlyMap<string, Room>): string {
  const rows = bookings.map((booking) => {
    const room = rooms.get(booking.roomId);
    return [
      booking.title,
      room?.name ?? "Unknown room",
      room?.building ?? "",
      room?.floor ?? "",
      localDateKey(booking.startAt),
      localTimeKey(booking.startAt),
      localTimeKey(booking.endAt),
      booking.attendees,
      booking.status,
      booking.checkedInAt ? localTimeKey(booking.checkedInAt) : "",
      booking.notes,
    ];
  });
  return toCsv(MY_BOOKINGS_CSV_HEADER, rows);
}

/** "Sprint planning!" on 2026-12-07 → booking-2026-12-07-sprint-planning.ics */
export function icsFileName(booking: Booking): string {
  const slug = booking.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `booking-${localDateKey(booking.startAt)}${slug ? `-${slug}` : ""}.ics`;
}
