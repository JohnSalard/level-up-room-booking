-- People waiting for a slot that someone else holds. Oldest entry is first in line.
CREATE TABLE waitlist_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES rooms (id),
  user_id uuid NOT NULL REFERENCES users (id),
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'notified', 'left')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  notified_at timestamptz,
  CHECK (end_at > start_at)
);

CREATE INDEX waitlist_entries_waiting_idx ON waitlist_entries (room_id, created_at) WHERE status = 'waiting';
CREATE INDEX waitlist_entries_user_idx ON waitlist_entries (user_id);
