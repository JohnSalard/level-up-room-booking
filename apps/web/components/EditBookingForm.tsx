"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { updateBookingAction, type ActionResult } from "@/app/actions";
import { DURATIONS, START_TIMES, validateBooking } from "@/lib/booking-rules";
import { durationLabel, withOption } from "@/lib/form-options";
import type { Booking, Room } from "@/lib/types";

interface EditBookingFormProps {
  booking: Booking;
  rooms: Room[];
  date: string;
  start: string;
  duration: number;
}

/** Change title, attendees, notes, room or time of an upcoming booking. The API applies the booking rules again. */
export function EditBookingForm({ booking, rooms, date, start: initialStart, duration: initialDuration }: EditBookingFormProps) {
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(
    updateBookingAction.bind(null, booking.id),
    { ok: false },
  );
  const [roomId, setRoomId] = useState(booking.roomId);
  const [title, setTitle] = useState(booking.title);
  const [day, setDay] = useState(date);
  const [start, setStart] = useState(initialStart);
  const [duration, setDuration] = useState(initialDuration);
  const [attendees, setAttendees] = useState(booking.attendees);
  const [notes, setNotes] = useState(booking.notes);

  const capacity = rooms.find((room) => room.id === roomId)?.capacity ?? 0;
  const problem = validateBooking({ start, durationMinutes: duration, attendees, capacity });
  const startTimes = withOption(START_TIMES, initialStart, (a, b) => a.localeCompare(b));
  const durations = withOption(DURATIONS, initialDuration, (a, b) => a - b);

  return (
    <form action={formAction} className="card form">
      <label>
        Title
        <input name="title" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>

      <label>
        Room
        <select name="roomId" value={roomId} onChange={(e) => setRoomId(e.target.value)}>
          {rooms.map((room) => (
            <option key={room.id} value={room.id}>
              {room.name} ({room.building}, {room.capacity} seats)
            </option>
          ))}
        </select>
      </label>

      <label>
        Date
        <input type="date" name="date" value={day} onChange={(e) => setDay(e.target.value)} required />
      </label>

      <div className="row">
        <label>
          Start
          <select name="start" value={start} onChange={(e) => setStart(e.target.value)}>
            {startTimes.map((time) => (
              <option key={time}>{time}</option>
            ))}
          </select>
        </label>
        <label>
          Duration
          <select name="duration" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
            {durations.map((minutes) => (
              <option key={minutes} value={minutes}>
                {durationLabel(minutes)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Attendees
          <input
            type="number"
            name="attendees"
            min={1}
            max={capacity}
            value={attendees}
            onChange={(e) => setAttendees(Number(e.target.value))}
          />
        </label>
      </div>

      <label>
        Notes
        <textarea name="notes" rows={3} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>

      {problem && <p className="error">{problem}</p>}
      {state.message && (
        <p role="status" className={state.ok ? "success" : "error"}>
          {state.message}
        </p>
      )}

      <div className="card-actions">
        <button type="submit" className="button" disabled={pending || problem !== null}>
          {pending ? "Saving…" : "Save changes"}
        </button>
        <Link href="/my-bookings" className="button ghost">
          Back
        </Link>
      </div>
    </form>
  );
}
