import Link from "next/link";
import { notFound } from "next/navigation";
import { joinWaitlistAction } from "@/app/actions";
import { ActionButton } from "@/components/ActionButton";
import { DateNav } from "@/components/DateNav";
import { EquipmentList } from "@/components/EquipmentList";
import { FavouriteButton } from "@/components/FavouriteButton";
import { RoomIllustration } from "@/components/RoomIllustration";
import { HourScale, Track, type TrackItem } from "@/components/Track";
import { getFavouriteRoomIds, getRoomSchedule } from "@/lib/api";
import { dateKey, durationMinutes, parseDateKey, timeKey } from "@/lib/calendar";
import { formatDay, today } from "@/lib/format";
import { currentUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function RoomPage({ params, searchParams }: PageProps<"/rooms/[id]">) {
  const { id } = await params;
  const { date } = await searchParams;
  const day = parseDateKey(date) ? (date as string) : today();
  const userId = await currentUserId();

  const [schedule, favouriteIds] = await Promise.all([getRoomSchedule(id, day), getFavouriteRoomIds(userId)]);
  if (!schedule) notFound();
  const { room, bookings, maintenance, nextFree } = schedule;
  const now = new Date();

  const items: TrackItem[] = [
    ...bookings.map((booking): TrackItem => ({
      id: booking.id,
      startAt: booking.startAt,
      endAt: booking.endAt,
      kind: booking.userId === userId ? "mine" : "booking",
      label: booking.title,
      detail: booking.userId === userId ? "You" : booking.userName,
    })),
    ...maintenance.map((block): TrackItem => ({
      id: block.id,
      startAt: block.startAt,
      endAt: block.endAt,
      kind: "maintenance",
      label: "Maintenance",
      detail: block.reason,
    })),
  ];
  const bookHref = (time: string, minutes = 60, onDay = day) =>
    `/rooms/${room.id}/book?date=${onDay}&start=${encodeURIComponent(time)}&duration=${minutes}`;

  return (
    <>
      <p className="back-link">
        <Link href="/">← All rooms</Link>
      </p>

      <section className="card room-hero">
        <RoomIllustration room={room} className="room-photo large" />
        <div className="room-hero-body">
          <div className="row">
            <h1>{room.name}</h1>
            <FavouriteButton roomId={room.id} roomName={room.name} favourite={favouriteIds.includes(room.id)} />
          </div>
          <p className="muted">
            {room.building} · Floor {room.floor} · up to {room.capacity} people
          </p>
          <EquipmentList items={room.equipment} />
          {room.description && <p>{room.description}</p>}
          {!room.isActive && <p className="notice warning">This room is closed for booking.</p>}
          <div className="card-actions">
            {room.isActive && (
              <Link href={`/rooms/${room.id}/book?date=${day}`} className="button">
                Book this room
              </Link>
            )}
            <Link href={`/rooms/${room.id}/week?date=${day}`} className="button ghost">
              Week view
            </Link>
          </div>
        </div>
      </section>

      <div className="two-columns detail-columns">
        <section className="card" aria-labelledby="schedule-heading">
          <h2 id="schedule-heading">Schedule</h2>
          <DateNav basePath={`/rooms/${room.id}`} date={day} today={today()} />
          <HourScale />
          <Track
            day={day}
            items={items}
            label={`${room.name} on ${formatDay(`${day}T12:00:00`)}`}
            slotHref={room.isActive ? (time) => bookHref(time, 60) : undefined}
            now={now}
          />
          {items.length === 0 ? (
            <p className="muted">Nothing booked on this day.</p>
          ) : (
            <ul className="booking-list schedule-list">
              {bookings.map((booking) => {
                const mine = booking.userId === userId;
                return (
                  <li key={booking.id} className="schedule-row">
                    <span className="time">
                      {timeKey(booking.startAt)}–{timeKey(booking.endAt)}
                    </span>
                    <span>
                      <strong>{booking.title}</strong>
                      <span className="muted"> · {mine ? "you" : booking.userName}</span>
                    </span>
                    {!mine && new Date(booking.startAt) > now && (
                      <ActionButton
                        action={joinWaitlistAction.bind(null, room.id, booking.startAt, booking.endAt)}
                        className="button ghost small"
                        pendingLabel="Joining…"
                        showSuccess
                      >
                        Join waitlist
                      </ActionButton>
                    )}
                    {mine && <span className="badge">Yours</span>}
                  </li>
                );
              })}
              {maintenance.map((block) => (
                <li key={block.id} className="schedule-row">
                  <span className="time">
                    {timeKey(block.startAt)}–{timeKey(block.endAt)}
                  </span>
                  <span>
                    <strong>Maintenance</strong>
                    <span className="muted"> · {block.reason}</span>
                  </span>
                  <span className="badge warning">Closed</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="card next-free" aria-labelledby="next-free-heading">
          <h2 id="next-free-heading">Next free slot</h2>
          {nextFree ? (
            <>
              <p className="big-time">
                {dateKey(new Date(nextFree.startAt)) === today() ? "Today" : formatDay(nextFree.startAt)},{" "}
                {timeKey(nextFree.startAt)}
              </p>
              <p className="muted">The first half hour that is free from {day === today() ? "now" : formatDay(`${day}T12:00:00`)}.</p>
              <Link
                href={bookHref(timeKey(nextFree.startAt), durationMinutes(nextFree.startAt, nextFree.endAt), dateKey(new Date(nextFree.startAt)))}
                className="button"
              >
                Book from {timeKey(nextFree.startAt)}
              </Link>
            </>
          ) : (
            <p className="muted">{room.isActive ? "No free half hour in the next 7 days." : "The room is closed."}</p>
          )}
          <p className="small muted spaced">
            Times are office time. Busy slots show who booked them; join the waitlist to hear when one opens up.
          </p>
        </aside>
      </div>
    </>
  );
}
