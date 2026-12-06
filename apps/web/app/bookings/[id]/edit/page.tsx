import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EditBookingForm } from "@/components/EditBookingForm";
import { PageHeader } from "@/components/PageHeader";
import { getBooking, getRooms } from "@/lib/api";
import { dateKey, durationMinutes, timeKey } from "@/lib/calendar";
import { formatRange } from "@/lib/format";
import { currentUserId } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Edit booking · Room Booking" };

export default async function EditBookingPage({ params }: PageProps<"/bookings/[id]/edit">) {
  const { id } = await params;
  const userId = await currentUserId();
  const [booking, rooms] = await Promise.all([getBooking(id, userId), getRooms()]);
  if (!booking || booking.userId !== userId) notFound();
  const room = rooms.find((r) => r.id === booking.roomId);

  return (
    <>
      <PageHeader
        title={`Edit ${booking.title}`}
        back={<Link href="/my-bookings">← My bookings</Link>}
        intro={`${room?.name ?? "Room"} · ${formatRange(booking.startAt, booking.endAt)}. Moving it frees the old slot for the waitlist.`}
      />
      {booking.status !== "confirmed" || new Date(booking.startAt) <= new Date() ? (
        <p className="notice warning">This booking has started or is no longer active, so it cannot be changed.</p>
      ) : (
        <div className="two-columns">
          <EditBookingForm
            booking={booking}
            rooms={rooms}
            date={dateKey(new Date(booking.startAt))}
            start={timeKey(booking.startAt)}
            duration={durationMinutes(booking.startAt, booking.endAt)}
          />
          <aside className="card">
            <h2>Good to know</h2>
            <ul className="tips">
              <li>The same rules as a new booking apply: office hours, the room size and no clash with other bookings.</li>
              <li>If you move it, the first person on the waitlist for the old slot gets a notification.</li>
              <li>Moving it to another time or room clears your check-in.</li>
            </ul>
          </aside>
        </div>
      )}
    </>
  );
}
