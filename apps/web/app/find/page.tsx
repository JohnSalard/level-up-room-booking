import type { Metadata } from "next";
import Link from "next/link";
import { joinWaitlistAction } from "@/app/actions";
import { ActionButton } from "@/components/ActionButton";
import { EquipmentList } from "@/components/EquipmentList";
import { PageHeader } from "@/components/PageHeader";
import { RoomFacts } from "@/components/RoomFacts";
import { RoomIllustration } from "@/components/RoomIllustration";
import { errorMessage, findAvailability } from "@/lib/api";
import { DURATIONS, START_TIMES } from "@/lib/booking-rules";
import { dateKey, durationMinutes, officeIso, parseDateKey, timeKey } from "@/lib/calendar";
import { EQUIPMENT, pickEquipment } from "@/lib/equipment";
import { formatRange, today } from "@/lib/format";
import { durationLabel } from "@/lib/form-options";
import type { Availability } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Find a room · Room Booking" };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function FindRoomPage({ searchParams }: PageProps<"/find">) {
  const params = await searchParams;
  const searched = one(params.date) !== undefined;
  const date = parseDateKey(one(params.date)) ? (one(params.date) as string) : today();
  const start = START_TIMES.includes(one(params.start) ?? "") ? (one(params.start) as string) : "10:00";
  const duration = DURATIONS.includes(Number(one(params.duration))) ? Number(one(params.duration)) : 60;
  const attendeesText = one(params.attendees) ?? "4";
  const attendees = /^\d{1,3}$/.test(attendeesText) && Number(attendeesText) > 0 ? Number(attendeesText) : 4;
  const equipment = pickEquipment(params.equipment);

  let result: Availability | null = null;
  let problem: string | null = null;
  if (searched) {
    const startAt = officeIso(date, start);
    const endAt = new Date(new Date(startAt).getTime() + duration * 60000).toISOString();
    const response = await findAvailability({ startAt, endAt, attendees, equipment });
    if (response.ok) result = response.body;
    else problem = errorMessage(response);
  }
  const bookLink = (roomId: string, slotStart: string, minutes: number) =>
    `/rooms/${roomId}/book?date=${dateKey(new Date(slotStart))}&start=${encodeURIComponent(timeKey(slotStart))}&duration=${minutes}`;

  return (
    <>
      <PageHeader title="Find a room" intro="Tell us when and how many people, and we list the rooms that are free and fit." />

      <form className="card filters finder" aria-label="Find a free room">
        <label className="field">
          Day
          <input type="date" name="date" defaultValue={date} required />
        </label>
        <label className="field">
          From
          <select name="start" defaultValue={start}>
            {START_TIMES.map((time) => (
              <option key={time}>{time}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Length
          <select name="duration" defaultValue={duration}>
            {DURATIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {durationLabel(minutes)}
              </option>
            ))}
          </select>
        </label>
        <label className="field narrow">
          People
          <input type="number" name="attendees" min={1} max={200} defaultValue={attendees} required />
        </label>
        <fieldset className="field checks">
          <legend>Needs</legend>
          {EQUIPMENT.map((item) => (
            <label key={item.value} className="check">
              <input type="checkbox" name="equipment" value={item.value} defaultChecked={equipment.includes(item.value)} />
              {item.label}
            </label>
          ))}
        </fieldset>
        <div className="filter-actions">
          <button type="submit" className="button">
            Find rooms
          </button>
        </div>
      </form>

      {problem && (
        <p className="notice danger" role="alert">
          {problem}
        </p>
      )}

      {result && (
        <section aria-labelledby="free-heading" className="results">
          <h2 id="free-heading">
            {result.available.length === 0 ? "No room is free" : `${result.available.length} free ${result.available.length === 1 ? "room" : "rooms"}`}{" "}
            <span className="muted">
              · {formatRange(result.startAt, result.endAt)} · {result.attendees} {result.attendees === 1 ? "person" : "people"}
            </span>
          </h2>
          {result.available.length > 0 && (
            <ul className="room-grid compact">
              {result.available.map((room) => (
                <li key={room.id} className="card room-card">
                  <div className="room-card-top">
                    <RoomIllustration room={room} className="room-photo" headroom={24} />
                    <span className="status free">
                      Free {start}–{timeKey(result.endAt)}
                    </span>
                  </div>
                  <div className="room-card-body">
                    <h3>
                      <Link href={`/rooms/${room.id}?date=${date}`} className="plain-link">
                        {room.name}
                      </Link>
                    </h3>
                    <RoomFacts room={room} />
                    <EquipmentList items={room.equipment} />
                    <div className="card-actions">
                      <Link href={bookLink(room.id, result.startAt, duration)} className="button" aria-label={`Book ${room.name} at ${start}`}>
                        Book {start}
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {result.busy.length > 0 && (
            <>
              <h2>Fits, but busy then</h2>
              <ul className="busy-list">
                {result.busy.map((busy) => (
                  <li key={busy.room.id} className="card busy-row">
                    <div>
                      <strong>{busy.room.name}</strong>
                      <span className="muted">
                        {" "}
                        · {busy.room.building} · {busy.room.capacity} seats
                      </span>
                      <p className="muted small">
                        {busy.reason === "maintenance" ? "Closed for maintenance" : "Booked"} {timeKey(busy.busy.startAt)}–
                        {timeKey(busy.busy.endAt)}
                      </p>
                    </div>
                    <div className="busy-actions">
                      {busy.nextFree ? (
                        <Link
                          href={bookLink(busy.room.id, busy.nextFree.startAt, durationMinutes(busy.nextFree.startAt, busy.nextFree.endAt))}
                          className="button ghost small"
                        >
                          Free from {timeKey(busy.nextFree.startAt)}
                        </Link>
                      ) : (
                        <span className="muted small">Not free again that day</span>
                      )}
                      {busy.reason === "booked" && (
                        <ActionButton
                          action={joinWaitlistAction.bind(null, busy.room.id, result.startAt, result.endAt)}
                          className="button ghost small"
                          pendingLabel="Joining…"
                          showSuccess
                        >
                          Join waitlist
                        </ActionButton>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </>
  );
}
