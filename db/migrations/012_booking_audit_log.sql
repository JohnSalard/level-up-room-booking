-- Every change to a booking: who did what and when. actor_id is NULL for the no-show job.
CREATE TABLE booking_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings (id),
  room_id uuid NOT NULL REFERENCES rooms (id),
  booking_title text NOT NULL,
  actor_id uuid REFERENCES users (id),
  action text NOT NULL CHECK (action IN ('created', 'updated', 'cancelled', 'checked_in', 'released')),
  summary text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX booking_audit_log_created_idx ON booking_audit_log (created_at DESC);
CREATE INDEX booking_audit_log_booking_idx ON booking_audit_log (booking_id);
