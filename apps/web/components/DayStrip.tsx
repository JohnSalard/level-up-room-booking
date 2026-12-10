import { nowPosition, trackPosition } from "@/lib/calendar";
import type { BusySlot } from "@/lib/room-status";

/** The room's day, 08:00 to 18:00, as one thin bar: busy parts filled, a mark for now. The status text says the same. */
export function DayStrip({ slots, day, now }: { slots: BusySlot[]; day: string; now: Date }) {
  const at = nowPosition(now, day);
  return (
    <div className="day-strip" aria-hidden="true">
      {slots.map((slot) => {
        const place = trackPosition(slot.startAt, slot.endAt, day);
        return place && <span key={slot.startAt} className={`day-strip-slot ${slot.kind}`} style={{ left: `${place.offset}%`, width: `${place.size}%` }} />;
      })}
      {at !== null && <span className="day-strip-now" style={{ left: `${at}%` }} />}
    </div>
  );
}
