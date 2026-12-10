import Link from "next/link";
import { checkInAction } from "@/app/actions";
import { ActionButton } from "@/components/ActionButton";
import { CancelButton } from "@/components/CancelButton";
import { DateTile } from "@/components/DateTile";
import { getAllRooms, getMyBookingHistory, getMyBookings } from "@/lib/api";
import { formatRange, formatTime } from "@/lib/format";
import { currentUserId } from "@/lib/session";
import type { Booking } from "@/lib/types";

export const dynamic = "force-dynamic";

const CHECK_IN_MINUTES = 15;

function checkIn(booking: Booking, now: Date): "open" | "later" | "done" | "missed" {
  if (booking.checkedInAt) return "done";
  const start = new Date(booking.startAt).getTime();
  if (now.getTime() < start - CHECK_IN_MINUTES * 60000) return "later";
  if (now.getTime() > start + CHECK_IN_MINUTES * 60000) return "missed";
  return "open";
}

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  cancelled: { label: "Cancelled", className: "badge" },
  released: { label: "Released, nobody checked in", className: "badge warning" },
  confirmed: { label: "Done", className: "badge success" },
};

export default async function MyBookingsPage({ searchParams }: PageProps<"/my-bookings">) {
  const { updated } = await searchParams;
  const userId = await currentUserId();
  const [bookings, rooms, history] = await Promise.all([getMyBookings(userId), getAllRooms(), getMyBookingHistory(userId)]);
  const roomName = (id: string) => rooms.find((room) => room.id === id)?.name ?? "Unknown room";
  const now = new Date();
  const upcoming = bookings.filter((booking) => new Date(booking.endAt) > now);
  const past = history
    .filter((booking) => booking.status !== "confirmed" || new Date(booking.endAt) <= now)
    .sort((a, b) => b.startAt.localeCompare(a.startAt))
    .slice(0, 12);

  return (
    <>
      <div className="row wrap">
        <h1>My bookings</h1>
        <div className="header-actions">
          <a href="/my-bookings/export" className="button ghost" download>
            Export CSV
          </a>
          <Link href="/find" className="button">
            Find a room
          </Link>
        </div>
      </div>
      {updated === "1" && <p className="notice success-notice">Your booking was updated.</p>}

      {upcoming.length === 0 ? (
        <p className="muted">
          You have no upcoming bookings. <Link href="/">Book a room</Link>
        </p>
      ) : (
        <ul className="booking-list">
          {upcoming.map((booking) => {
            const state = checkIn(booking, now);
            return (
              <li key={booking.id} className="card row booking-row">
                <DateTile iso={booking.startAt} />
                <div className="booking-what">
                  <strong className="booking-title">{booking.title}</strong>
                  {booking.seriesId && <span className="badge">Repeats</span>}
                  {state === "done" && <span className="badge success">Checked in</span>}
                  <p className="muted">
                    {roomName(booking.roomId)} · {formatRange(booking.startAt, booking.endAt)} · {booking.attendees}{" "}
                    people
                  </p>
                  {booking.notes && <p className="small notes">{booking.notes}</p>}
                  {state === "later" && (
                    <p className="small muted">
                      Check in from {formatTime(new Date(new Date(booking.startAt).getTime() - CHECK_IN_MINUTES * 60000).toISOString())}{" "}
                      or the room is released {CHECK_IN_MINUTES} minutes after the start.
                    </p>
                  )}
                </div>
                <div className="booking-actions">
                  {state === "open" && (
                    <ActionButton action={checkInAction.bind(null, booking.id)} pendingLabel="Checking in…">
                      Check in
                    </ActionButton>
                  )}
                  {new Date(booking.startAt) > now && (
                    <Link href={`/bookings/${booking.id}/edit`} className="button ghost" aria-label={`Edit ${booking.title}`}>
                      Edit
                    </Link>
                  )}
                  <a href={`/bookings/${booking.id}/ics`} className="button ghost" download aria-label={`Add ${booking.title} to your calendar`}>
                    .ics
                  </a>
                  <CancelButton bookingId={booking.id} />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {past.length > 0 && (
        <section className="history" aria-labelledby="history-heading">
          <h2 id="history-heading">Past and cancelled</h2>
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Booking</th>
                <th scope="col">Room</th>
                <th scope="col">When</th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {past.map((booking) => {
                const badge =
                  booking.status === "confirmed" && !booking.checkedInAt
                    ? { label: "Ended", className: "badge" }
                    : STATUS_BADGE[booking.status];
                return (
                  <tr key={booking.id}>
                    <td>{booking.title}</td>
                    <td>{roomName(booking.roomId)}</td>
                    <td>{formatRange(booking.startAt, booking.endAt)}</td>
                    <td>
                      <span className={badge.className}>{badge.label}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
