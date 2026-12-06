CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES rooms (id),
  user_id uuid NOT NULL REFERENCES users (id),
  title text NOT NULL,
  attendees integer NOT NULL DEFAULT 1,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'confirmed',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- "My bookings" page
CREATE INDEX bookings_user_id_idx ON bookings (user_id);
