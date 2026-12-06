"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createBookingAction, joinWaitlistAction, type BookingFormResult } from "@/app/actions";
import { DURATIONS, START_TIMES, validateBooking } from "@/lib/booking-rules";
import { durationLabel, withOption } from "@/lib/form-options";
import type { Room } from "@/lib/types";
import { ActionButton } from "./ActionButton";
import { SeriesReport } from "./SeriesReport";

const initialState: BookingFormResult = { ok: false };

interface BookingFormProps {
  room: Room;
  defaultDate: string;
  defaultStart?: string;
  defaultDuration?: number;
}

export function BookingForm({ room, defaultDate, defaultStart, defaultDuration }: BookingFormProps) {
  const [state, formAction, pending] = useActionState(createBookingAction, initialState);
  const [start, setStart] = useState(defaultStart ?? "09:00");
  const [duration, setDuration] = useState(defaultDuration ?? 60);
  const [attendees, setAttendees] = useState(2);
  const [repeat, setRepeat] = useState("none");
  const [count, setCount] = useState(4);
  const repeatRef = useRef<HTMLSelectElement>(null);
  const countRef = useRef<HTMLInputElement>(null);

  // A finished form action resets the form to its first values; keep the repeat choice the user made.
  useEffect(() => {
    if (repeatRef.current) repeatRef.current.value = repeat;
    if (countRef.current) countRef.current.value = String(count);
  }, [state, repeat, count]);

  const problem = validateBooking({ start, durationMinutes: duration, attendees, capacity: room.capacity });
  const startTimes = withOption(START_TIMES, defaultStart, (a, b) => a.localeCompare(b));
  const durations = withOption(DURATIONS, defaultDuration, (a, b) => a - b);

  return (
    <div className="card booking-form">
      <form action={formAction} className="form">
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
            max={room.capacity}
            value={attendees}
            onChange={(e) => setAttendees(Number(e.target.value))}
          />
        </label>
      </div>

      <label>
        Notes <span className="muted small">(optional)</span>
        <textarea name="notes" rows={3} maxLength={1000} placeholder="Agenda, setup, catering…" />
      </label>

      <div className="row repeat-row">
        <label>
          Repeat
          <select ref={repeatRef} name="repeat" value={repeat} onChange={(e) => setRepeat(e.target.value)}>
            <option value="none">Does not repeat</option>
            <option value="daily">Every day</option>
            <option value="weekly">Every week</option>
          </select>
        </label>
        {repeat !== "none" && (
          <label>
            How many times
            <input
              ref={countRef}
              type="number"
              name="count"
              min={2}
              max={12}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            />
          </label>
        )}
      </div>
      {repeat !== "none" && (
        <p className="muted small">
          We book every date that is free and list the ones that clash, so you can pick another time for them.
        </p>
      )}

      {problem && <p className="error">{problem}</p>}
      {state.message && (
        <p role="status" className={state.ok ? "success" : "error"}>
          {state.message}
        </p>
      )}

      <button type="submit" className="button" disabled={pending || problem !== null}>
        {pending ? "Booking…" : repeat === "none" ? "Book room" : `Book room for ${count} dates`}
      </button>
      </form>

      {state.conflict && (
        <div className="notice">
          <p>Someone else holds this slot. Join the waitlist and we will tell you here if it opens up.</p>
          <ActionButton
            action={joinWaitlistAction.bind(null, state.conflict.roomId, state.conflict.startAt, state.conflict.endAt)}
            className="button ghost"
            pendingLabel="Joining…"
            showSuccess
          >
            Join the waitlist
          </ActionButton>
        </div>
      )}

      {state.occurrences && <SeriesReport occurrences={state.occurrences} />}
    </div>
  );
}
