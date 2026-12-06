-- In-app notifications (the bell in the web app).
CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id),
  kind text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  link text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  read_at timestamptz
);

CREATE INDEX notifications_user_created_idx ON notifications (user_id, created_at DESC);
