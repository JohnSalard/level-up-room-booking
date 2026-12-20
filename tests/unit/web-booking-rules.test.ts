import { describe, expect, it } from "vitest";
import { MAX_BOOKING_MINUTES } from "../../apps/api/src/bookings/rules.ts";
import { DURATIONS, MAX_DURATION_MINUTES, validateBooking } from "../../apps/web/lib/booking-rules.ts";
import { withOption } from "../../apps/web/lib/form-options.ts";

const TOO_LONG = "A booking can be at most 3 hours long";
const draft = (start: string, durationMinutes: number) => ({ start, durationMinutes, attendees: 2, capacity: 4 });

describe("web booking rules", () => {
  it("accepts exactly 3 hours, also when it ends at closing time", () => {
    expect(validateBooking(draft("09:00", 180))).toBeNull();
    expect(validateBooking(draft("15:00", 180))).toBeNull();
  });

  it("offers durations up to 3 hours and nothing longer", () => {
    expect(DURATIONS).toContain(180);
    expect(Math.max(...DURATIONS)).toBe(180);
  });

  it.each([195, 240])("refuses %i minutes from a link before the form is sent, with the API's message", (minutes) => {
    // the forms add a prefilled duration to the list, so a link can still select it
    expect(withOption(DURATIONS, minutes, (a, b) => a - b)).toContain(minutes);
    expect(validateBooking(draft("09:00", minutes))).toBe(TOO_LONG);
  });

  it("has the same maximum as the API", () => {
    expect(MAX_DURATION_MINUTES).toBe(MAX_BOOKING_MINUTES);
  });
});
