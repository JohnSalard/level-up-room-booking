// What a room is doing right now, for the rooms list. Times are office time. Imports only calendar.ts,
// so the unit tests can load it directly.
import { CLOSING_HOUR, OPENING_HOUR, timeKey } from "./calendar.ts";

export interface BusySlot {
  startAt: string;
  endAt: string;
  kind: "booking" | "maintenance";
}

export interface RoomStatus {
  kind: "free" | "busy" | "closed";
  label: string;
}

const clock = (time: number) => timeKey(new Date(time).toISOString());

/** Free or busy at `now`, and until when. `slots` are the bookings and maintenance blocks of that day. */
export function roomStatus(slots: BusySlot[], now: Date): RoomStatus {
  const at = now.getTime();
  const open = new Date(at).setHours(OPENING_HOUR, 0, 0, 0);
  const close = new Date(at).setHours(CLOSING_HOUR, 0, 0, 0);
  if (at >= close) return { kind: "closed", label: "Office closed" };

  const from = Math.max(at, open);
  const ahead = slots
    .map((slot) => ({ start: new Date(slot.startAt).getTime(), end: new Date(slot.endAt).getTime(), kind: slot.kind }))
    .filter((slot) => slot.end > from && slot.start < close)
    .sort((a, b) => a.start - b.start);
  const first = ahead[0];

  if (first && first.start <= from) {
    // back-to-back slots are one busy stretch
    const end = ahead.reduce((last, slot) => (slot.start <= last ? Math.max(last, slot.end) : last), first.end);
    const closed = first.kind === "maintenance";
    const word = closed ? "Closed" : "Busy";
    return { kind: closed ? "closed" : "busy", label: end >= close ? `${word} for today` : `${word} until ${clock(end)}` };
  }
  if (first) return { kind: "free", label: `Free until ${clock(first.start)}` };
  return { kind: "free", label: at < open ? "Free all day" : "Free the rest of today" };
}
