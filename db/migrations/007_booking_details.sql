-- Notes, recurring series, check-in and release, last change.
ALTER TABLE bookings
  ADD COLUMN notes text NOT NULL DEFAULT '',
  ADD COLUMN series_id uuid,
  ADD COLUMN checked_in_at timestamptz,
  ADD COLUMN released_at timestamptz,
  ADD COLUMN updated_at timestamptz;
