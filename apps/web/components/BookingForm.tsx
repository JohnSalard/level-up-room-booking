"use client";

import { useActionState, useState } from "react";
import { createBookingAction, type ActionResult } from "@/app/actions";
import { DURATIONS, START_TIMES, validateBooking } from "@/lib/booking-rules";
import type { Room } from "@/lib/types";

const initialState: ActionResult = { ok: false };

function durationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  return `${hours} hour${hours === 1 ? "" : "s"}`;
}

export function BookingForm({ room, defaultDate }: { room: Room; defaultDate: string }) {
  const [state, formAction, pending] = useActionState(createBookingAction, initialState);
  const [start, setStart] = useState("09:00");
  const [duration, setDuration] = useState(60);
  const [attendees, setAttendees] = useState(2);

  const problem = validateBooking({ start, durationMinutes: duration, attendees, capacity: room.capacity });

  return (
    <form action={formAction} className="card form">
      <input type="hidden" name="roomId" value={room.id} />

      <label>
        Title
        <input name="title" required maxLength={120} placeholder="Sprint planning" />
      </label>

      <label>
        Date
        <input type="date" name="date" defaultValue={defaultDate} required />
      </label>

      <div className="row">
        <label>
          Start
          <select name="start" value={start} onChange={(e) => setStart(e.target.value)}>
            {START_TIMES.map((time) => (
              <option key={time}>{time}</option>
            ))}
          </select>
        </label>

        <label>
          Duration
          <select name="duration" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
            {DURATIONS.map((minutes) => (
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
            max={room.capacity}
            value={attendees}
            onChange={(e) => setAttendees(Number(e.target.value))}
          />
        </label>
      </div>

      {problem && <p className="error">{problem}</p>}
      {state.message && (
        <p role="status" className={state.ok ? "success" : "error"}>
          {state.message}
        </p>
      )}

      <button type="submit" className="button" disabled={pending || problem !== null}>
        {pending ? "Booking…" : "Book room"}
      </button>
    </form>
  );
}
