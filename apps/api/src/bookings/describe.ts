import type { TimeRange } from "./overlap.ts";
import { localDateKey, localTimeKey } from "./rules.ts";
import type { Booking } from "./types.ts";

const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });

/** "Mon 7 Dec, 10:00–11:00" in office time */
export function describeSlot(range: TimeRange): string {
  return `${dayFormat.format(range.startAt)}, ${localTimeKey(range.startAt)}–${localTimeKey(range.endAt)}`;
}

/** web path of the booking form with the slot filled in */
export function bookingFormLink(roomId: string, range: TimeRange): string {
  const minutes = Math.round((range.endAt.getTime() - range.startAt.getTime()) / 60000);
  const query = new URLSearchParams({
    date: localDateKey(range.startAt),
    start: localTimeKey(range.startAt),
    duration: String(minutes),
  });
  return `/rooms/${encodeURIComponent(roomId)}/book?${query.toString()}`;
}

/** One line for the audit log, e.g. `title "A" → "B"; moved to Tue 8 Dec, 10:00–11:00` */
export function describeChanges(before: Booking, after: Booking, roomName: (id: string) => string): string {
  const changes: string[] = [];
  if (before.roomId !== after.roomId) changes.push(`room ${roomName(before.roomId)} → ${roomName(after.roomId)}`);
  if (before.startAt.getTime() !== after.startAt.getTime() || before.endAt.getTime() !== after.endAt.getTime()) {
    changes.push(`moved from ${describeSlot(before)} to ${describeSlot(after)}`);
  }
  if (before.title !== after.title) changes.push(`title "${before.title}" → "${after.title}"`);
  if (before.attendees !== after.attendees) changes.push(`attendees ${before.attendees} → ${after.attendees}`);
  if (before.notes !== after.notes) changes.push("notes changed");
  return changes.length > 0 ? changes.join("; ") : "No changes";
}
