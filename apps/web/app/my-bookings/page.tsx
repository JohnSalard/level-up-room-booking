import Link from "next/link";
import { CancelButton } from "@/components/CancelButton";
import { getMyBookings, getRooms } from "@/lib/api";
import { formatRange } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function MyBookingsPage() {
  const [bookings, rooms] = await Promise.all([getMyBookings(), getRooms()]);
  const roomName = (id: string) => rooms.find((room) => room.id === id)?.name ?? "Unknown room";
  const upcoming = bookings.filter((booking) => new Date(booking.endAt) > new Date());

  return (
    <>
      <h1>My bookings</h1>
      {upcoming.length === 0 ? (
        <p className="muted">
          You have no upcoming bookings. <Link href="/">Book a room</Link>
        </p>
      ) : (
        <ul className="booking-list">
          {upcoming.map((booking) => (
            <li key={booking.id} className="card row">
              <div>
                <strong>{booking.title}</strong>
                <p className="muted">
                  {roomName(booking.roomId)} · {formatRange(booking.startAt, booking.endAt)} · {booking.attendees}{" "}
                  people
                </p>
              </div>
              <CancelButton bookingId={booking.id} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
