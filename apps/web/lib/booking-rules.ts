// Rules the booking form checks before submitting.
// The API checks the same rules in apps/api/src/routes/bookings.ts, keep them in sync.
export const OPENING_HOUR = 8;
export const CLOSING_HOUR = 18;
export const SLOT_MINUTES = 30;
export const MAX_DURATION_MINUTES = 4 * 60;

export const DURATIONS = [30, 60, 90, 120, 180, 240];

export const START_TIMES: string[] = [];
for (let minutes = OPENING_HOUR * 60; minutes < CLOSING_HOUR * 60; minutes += SLOT_MINUTES) {
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  START_TIMES.push(`${hh}:${mm}`);
}

export interface BookingDraft {
  start: string;
  durationMinutes: number;
  attendees: number;
  capacity: number;
}

/** Returns the message for the first rule the draft breaks, or null when it looks bookable. */
export function validateBooking(draft: BookingDraft): string | null {
  const [hours = 0, minutes = 0] = draft.start.split(":").map(Number);
  const endMinutes = hours * 60 + minutes + draft.durationMinutes;

  if (endMinutes > CLOSING_HOUR * 60) return `Meetings must end by ${CLOSING_HOUR}:00`;
  if (draft.durationMinutes > MAX_DURATION_MINUTES) return "Meetings can be at most 4 hours long";
  if (draft.attendees < 1) return "Add at least one attendee";
  if (draft.attendees > draft.capacity) return `This room fits ${draft.capacity} people`;
  return null;
}
