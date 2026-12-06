-- Demo users can be employees or admins (admins manage rooms and see usage and the audit log).
ALTER TABLE users
  ADD COLUMN role text NOT NULL DEFAULT 'employee' CHECK (role IN ('employee', 'admin')),
  ADD COLUMN department text NOT NULL DEFAULT '';
