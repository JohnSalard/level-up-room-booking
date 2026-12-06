import Link from "next/link";
import { officeHours, nowPosition, timeKey, trackPosition } from "@/lib/calendar";

export interface TrackItem {
  id: string;
  startAt: string;
  endAt: string;
  kind: "booking" | "mine" | "maintenance";
  label: string;
  detail?: string;
  href?: string;
}

interface TrackProps {
  day: string;
  items: TrackItem[];
  /** accessible name of the list of items, e.g. "Phuket on Mon 7 Dec" */
  label: string;
  vertical?: boolean;
  /** link for a click on a free hour ("08:00" … "17:00"); keyboard users get a separate Book link */
  slotHref?: (time: string) => string;
  now?: Date;
}

/** Office hours of one day as a bar (or a column with `vertical`), with bookings and maintenance placed on it. */
export function Track({ day, items, label, vertical = false, slotHref, now }: TrackProps) {
  const nowAt = now ? nowPosition(now, day) : null;
  const place = (offset: number, size: number) =>
    vertical ? { top: `${offset}%`, height: `${size}%` } : { left: `${offset}%`, width: `${size}%` };

  return (
    <div className={`track${vertical ? " vertical" : ""}`}>
      {slotHref && (
        <div className="track-slots" aria-hidden="true">
          {officeHours().map((time, index) => (
            <Link key={time} href={slotHref(time)} tabIndex={-1} className="track-slot" style={place(index * 10, 10)} title={`Book at ${time}`} />
          ))}
        </div>
      )}
      <ul className="track-items" aria-label={label}>
        {items.map((item) => {
          const position = trackPosition(item.startAt, item.endAt, day);
          if (!position) return null;
          const time = `${timeKey(item.startAt)}–${timeKey(item.endAt)}`;
          const text = `${time} ${item.label}${item.detail ? `, ${item.detail}` : ""}`;
          const content = (
            <>
              <span className="sr-only">{text}</span>
              <span aria-hidden="true" className="track-text">
                <span className="track-time">{time}</span>
                <span className="track-label">{item.label}</span>
                {item.detail && <span className="track-detail">{item.detail}</span>}
              </span>
            </>
          );
          return (
            <li key={item.id} className={`track-item ${item.kind}`} style={place(position.offset, position.size)} title={text}>
              {item.href ? <Link href={item.href}>{content}</Link> : <span>{content}</span>}
            </li>
          );
        })}
      </ul>
      {nowAt !== null && <div className="track-now" style={vertical ? { top: `${nowAt}%` } : { left: `${nowAt}%` }} aria-hidden="true" />}
    </div>
  );
}

/** "08", "09" … labels above a horizontal track */
export function HourScale() {
  return (
    <div className="hour-scale" aria-hidden="true">
      {officeHours().map((time) => (
        <span key={time}>{time.slice(0, 2)}</span>
      ))}
    </div>
  );
}
