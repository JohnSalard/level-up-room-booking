import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingForm } from "@/components/BookingForm";
import { getRoom, getRoomBookings, getRoomSchedule } from "@/lib/api";
import { formatTime, today } from "@/lib/format";

export const dynamic = "force-dynamic";

/** "?start=10:15&duration=45" from a link (next free slot, calendar, waitlist) */
function prefill(start: unknown, duration: unknown) {
  const time = typeof start === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(start) ? start : undefined;
  const minutes = typeof duration === "string" && /^\d{1,3}$/.test(duration) ? Number(duration) : undefined;
  return { start: time, duration: minutes && minutes > 0 ? minutes : undefined };
}

export default async function BookRoomPage({ params, searchParams }: PageProps<"/rooms/[id]/book">) {
  const { id } = await params;
  const { date, start, duration } = await searchParams;
  const day = typeof date === "string" ? date : today();
  const preset = prefill(start, duration);

  const room = await getRoom(id);
  if (!room) notFound();
  const [bookings, schedule] = await Promise.all([getRoomBookings(room.id, day), getRoomSchedule(room.id, day).catch(() => null)]);
  const maintenance = schedule?.maintenance ?? [];

  return (
    <>
      <p>
        <Link href={`/rooms/${room.id}`}>← {room.name}</Link>
      </p>
      <h1>Book {room.name}</h1>
      <p className="muted">
        {room.building} · Floor {room.floor} · up to {room.capacity} people
      </p>
      {!room.isActive && <p className="notice warning">This room is closed for booking.</p>}

      <div className="two-columns">
        <BookingForm room={room} defaultDate={day} defaultStart={preset.start} defaultDuration={preset.duration} />

        <section className="card">
          <h2>Booked on {day}</h2>
          {bookings.length === 0 ? (
            <p className="muted">Nothing booked yet.</p>
          ) : (
            <ul className="booking-list">
              {bookings.map((booking) => (
                <li key={booking.id}>
                  <strong>
                    {formatTime(booking.startAt)}–{formatTime(booking.endAt)}
                  </strong>{" "}
                  {booking.title}
                </li>
              ))}
            </ul>
          )}
          {maintenance.length > 0 && (
            <>
              <h3>Closed for maintenance</h3>
              <ul className="booking-list">
                {maintenance.map((block) => (
                  <li key={block.id}>
                    <strong>
                      {formatTime(block.startAt)}–{formatTime(block.endAt)}
                    </strong>{" "}
                    {block.reason}
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="small muted spaced">
            <Link href={`/rooms/${room.id}?date=${day}`}>See the day on a timeline</Link>
          </p>
        </section>
      </div>
    </>
  );
}
