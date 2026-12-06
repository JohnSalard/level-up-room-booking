import Link from "next/link";
import { notFound } from "next/navigation";
import { DateNav } from "@/components/DateNav";
import { Track, type TrackItem } from "@/components/Track";
import { getRoomWeek } from "@/lib/api";
import { isWeekend, officeHours, parseDateKey, weekStartKey } from "@/lib/calendar";
import { formatDay, today } from "@/lib/format";
import { currentUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function RoomWeekPage({ params, searchParams }: PageProps<"/rooms/[id]/week">) {
  const { id } = await params;
  const { date } = await searchParams;
  const day = parseDateKey(date) ? (date as string) : today();
  const [week, userId] = await Promise.all([getRoomWeek(id, day), currentUserId()]);
  if (!week) notFound();
  const { room } = week;
  const now = new Date();

  return (
    <>
      <p className="back-link">
        <Link href={`/rooms/${room.id}`}>← {room.name}</Link>
      </p>
      <div className="row wrap">
        <h1>{room.name}: week of {formatDay(`${week.start}T12:00:00`)}</h1>
        <Link href={`/rooms/${room.id}/book`} className="button">
          Book {room.name}
        </Link>
      </div>
      <p className="muted">
        {room.building} · Floor {room.floor} · up to {room.capacity} people. Click a free hour to book it.
      </p>

      <DateNav basePath={`/rooms/${room.id}/week`} date={week.start} today={weekStartKey(today())} step={7} unit="week" />

      <div className="week-grid card">
        <div className="week-hours" aria-hidden="true">
          <span className="week-corner" />
          {officeHours().map((time) => (
            <span key={time}>{time}</span>
          ))}
        </div>
        {week.days.map((weekDay) => {
          const items: TrackItem[] = [
            ...weekDay.bookings.map((booking): TrackItem => ({
              id: booking.id,
              startAt: booking.startAt,
              endAt: booking.endAt,
              kind: booking.userId === userId ? "mine" : "booking",
              label: booking.title,
              detail: booking.userId === userId ? "You" : booking.userName,
            })),
            ...weekDay.maintenance.map((block): TrackItem => ({
              id: `${block.id}-${weekDay.date}`,
              startAt: block.startAt,
              endAt: block.endAt,
              kind: "maintenance",
              label: "Maintenance",
              detail: block.reason,
            })),
          ];
          const label = formatDay(`${weekDay.date}T12:00:00`);
          return (
            <section
              key={weekDay.date}
              className={`week-day${isWeekend(weekDay.date) ? " weekend" : ""}${weekDay.date === today() ? " today" : ""}`}
              aria-label={label}
            >
              <h2 className="week-day-name">
                <Link href={`/calendar?date=${weekDay.date}`}>{label}</Link>
              </h2>
              <Track
                day={weekDay.date}
                items={items}
                label={`${room.name} on ${label}`}
                vertical
                now={now}
                slotHref={room.isActive ? (time) => `/rooms/${room.id}/book?date=${weekDay.date}&start=${encodeURIComponent(time)}&duration=60` : undefined}
              />
            </section>
          );
        })}
      </div>
    </>
  );
}
