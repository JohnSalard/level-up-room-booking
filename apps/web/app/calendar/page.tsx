import type { Metadata } from "next";
import Link from "next/link";
import { DateNav } from "@/components/DateNav";
import { PageHeader } from "@/components/PageHeader";
import { HourScale, Track, type TrackItem } from "@/components/Track";
import { getDaySchedule } from "@/lib/api";
import { parseDateKey } from "@/lib/calendar";
import { formatDay, today } from "@/lib/format";
import { currentUserId } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Calendar · Room Booking" };

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const { date } = await searchParams;
  const day = parseDateKey(date) ? (date as string) : today();
  const [schedule, userId] = await Promise.all([getDaySchedule(day), currentUserId()]);
  const now = new Date();
  const dayLabel = formatDay(`${day}T12:00:00`);
  const buildings = [...new Set(schedule.rooms.map((room) => room.building))];

  return (
    <>
      <PageHeader
        title="Calendar"
        intro="Every room for one day. Click a free hour to book it, or a booking to see the room."
        actions={
          <span className="legend" aria-hidden="true">
            <span className="legend-item booking">Booked</span>
            <span className="legend-item mine">Yours</span>
            <span className="legend-item maintenance">Maintenance</span>
          </span>
        }
      />
      <DateNav basePath="/calendar" date={day} today={today()} />

      <div className="card day-grid-card">
        <table className="day-grid">
          <caption className="sr-only">Bookings of every room on {dayLabel}</caption>
          <thead>
            <tr>
              <th scope="col" className="day-grid-room">
                Room
              </th>
              <th scope="col">
                <span className="sr-only">Office hours 08:00 to 18:00</span>
                <HourScale />
              </th>
            </tr>
          </thead>
          {buildings.map((building) => (
            <tbody key={building}>
              <tr className="day-grid-building">
                <th scope="colgroup" colSpan={2}>
                  {building}
                </th>
              </tr>
              {schedule.rooms
                .filter((room) => room.building === building)
                .map((room) => {
                  const items: TrackItem[] = [
                    ...schedule.bookings
                      .filter((booking) => booking.roomId === room.id)
                      .map((booking): TrackItem => ({
                        id: booking.id,
                        startAt: booking.startAt,
                        endAt: booking.endAt,
                        kind: booking.userId === userId ? "mine" : "booking",
                        label: booking.title,
                        detail: booking.userId === userId ? "You" : booking.userName,
                        href: `/rooms/${room.id}?date=${day}`,
                      })),
                    ...schedule.maintenance
                      .filter((block) => block.roomId === room.id)
                      .map((block): TrackItem => ({
                        id: block.id,
                        startAt: block.startAt,
                        endAt: block.endAt,
                        kind: "maintenance",
                        label: "Maintenance",
                        detail: block.reason,
                      })),
                  ];
                  return (
                    <tr key={room.id}>
                      <th scope="row" className="day-grid-room">
                        <Link href={`/rooms/${room.id}?date=${day}`}>{room.name}</Link>
                        <span className="muted small">
                          {room.capacity} seats · F{room.floor}
                        </span>
                        <Link href={`/rooms/${room.id}/book?date=${day}`} className="small" aria-label={`Book ${room.name} on ${dayLabel}`}>
                          Book
                        </Link>
                      </th>
                      <td>
                        <Track
                          day={day}
                          items={items}
                          label={`${room.name} on ${dayLabel}`}
                          now={now}
                          slotHref={(time) => `/rooms/${room.id}/book?date=${day}&start=${encodeURIComponent(time)}&duration=60`}
                        />
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          ))}
        </table>
      </div>
    </>
  );
}
