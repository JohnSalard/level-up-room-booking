import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingForm } from "@/components/BookingForm";
import { getRoom, getRoomBookings } from "@/lib/api";
import { formatTime, today } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function BookRoomPage({ params, searchParams }: PageProps<"/rooms/[id]/book">) {
  const { id } = await params;
  const { date } = await searchParams;
  const day = typeof date === "string" ? date : today();

  const room = await getRoom(id);
  if (!room) notFound();
  const bookings = await getRoomBookings(room.id, day);

  return (
    <>
      <p>
        <Link href="/">← All rooms</Link>
      </p>
      <h1>Book {room.name}</h1>
      <p className="muted">
        Floor {room.floor} · up to {room.capacity} people
      </p>

      <div className="two-columns">
        <BookingForm room={room} defaultDate={day} />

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
        </section>
      </div>
    </>
  );
}
