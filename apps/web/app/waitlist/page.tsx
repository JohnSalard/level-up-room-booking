import type { Metadata } from "next";
import Link from "next/link";
import { leaveWaitlistAction } from "@/app/actions";
import { ActionButton } from "@/components/ActionButton";
import { DateTile } from "@/components/DateTile";
import { PageHeader } from "@/components/PageHeader";
import { getAllRooms, getMyWaitlist } from "@/lib/api";
import { dateKey, durationMinutes, timeKey } from "@/lib/calendar";
import { formatAgo, formatRange } from "@/lib/format";
import { currentUserId } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Waitlist · Room Booking" };

export default async function WaitlistPage() {
  const userId = await currentUserId();
  const [entries, rooms] = await Promise.all([getMyWaitlist(userId), getAllRooms()]);
  const roomName = (id: string) => rooms.find((room) => room.id === id)?.name ?? "Unknown room";
  const now = new Date();
  const active = entries.filter((entry) => new Date(entry.endAt) > now).sort((a, b) => a.startAt.localeCompare(b.startAt));
  const expired = entries.filter((entry) => new Date(entry.endAt) <= now);

  return (
    <>
      <PageHeader
        title="Waitlist"
        intro="Slots you are waiting for. When the booking is cancelled or released because nobody checked in, the first person in line gets a notification."
        actions={
          <Link href="/find" className="button ghost">
            Find a free room instead
          </Link>
        }
      />
      {active.length === 0 ? (
        <div className="card empty">
          <p>You are not waiting for any slot.</p>
          <p className="muted small">
            Open a room or <Link href="/find">find a room</Link>, and choose <strong>Join waitlist</strong> on a booked slot.
          </p>
        </div>
      ) : (
        <ul className="booking-list">
          {active.map((entry) => (
            <li key={entry.id} className="card row booking-row">
              <DateTile iso={entry.startAt} />
              <div className="booking-what">
                <strong className="booking-title">{roomName(entry.roomId)}</strong>{" "}
                {entry.status === "notified" ? (
                  <span className="badge success">Slot is free</span>
                ) : (
                  <span className="badge">Waiting</span>
                )}
                <p className="muted">{formatRange(entry.startAt, entry.endAt)}</p>
                <p className="small muted">
                  {entry.status === "notified" && entry.notifiedAt
                    ? `We told you ${formatAgo(entry.notifiedAt, now)}. Book it before someone else does.`
                    : `Joined ${formatAgo(entry.createdAt, now)}.`}
                </p>
              </div>
              <div className="booking-actions">
                {entry.status === "notified" && (
                  <Link
                    href={`/rooms/${entry.roomId}/book?date=${dateKey(new Date(entry.startAt))}&start=${encodeURIComponent(timeKey(entry.startAt))}&duration=${durationMinutes(entry.startAt, entry.endAt)}`}
                    className="button"
                  >
                    Book now
                  </Link>
                )}
                <ActionButton
                  action={leaveWaitlistAction.bind(null, entry.id)}
                  className="button secondary"
                  pendingLabel="Leaving…"
                  confirm="Leave the waitlist for this slot?"
                >
                  Leave
                </ActionButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      {expired.length > 0 && <p className="muted small spaced">{expired.length} older entries have passed and are hidden.</p>}
    </>
  );
}
