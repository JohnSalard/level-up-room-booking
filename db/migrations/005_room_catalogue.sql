-- Rooms catalogue: building, equipment, description, and rooms an admin can switch off.
ALTER TABLE rooms
  ADD COLUMN building text NOT NULL DEFAULT 'Tower A',
  ADD COLUMN equipment text[] NOT NULL DEFAULT '{}',
  ADD COLUMN description text NOT NULL DEFAULT '',
  ADD COLUMN is_active boolean NOT NULL DEFAULT true;

UPDATE rooms SET equipment = ARRAY['projector'] WHERE has_projector;

ALTER TABLE rooms
  ADD CONSTRAINT rooms_equipment_known CHECK (equipment <@ ARRAY['projector', 'video', 'whiteboard', 'tv']::text[]);

-- "Phuket" and "phuket" are the same room name
CREATE UNIQUE INDEX rooms_name_lower_key ON rooms (lower(name));
