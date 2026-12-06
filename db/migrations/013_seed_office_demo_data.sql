-- Demo data for local development, so every screen has something to show:
-- six people (one admin), twelve rooms in two buildings and about three weeks of bookings
-- around the day this migration runs (two weeks back, one week ahead, Monday to Friday).
-- Office time is Asia/Bangkok. The first three rooms and the admin match apps/api/src/bookings/in-memory-repository.ts.

-- people --------------------------------------------------------------------------------------
UPDATE users SET department = 'Product' WHERE id = '11111111-1111-4111-8111-111111111111';
UPDATE users SET department = 'Engineering' WHERE id = '22222222-2222-4222-8222-222222222222';

INSERT INTO users (id, name, email, role, department) VALUES
  ('33333333-3333-4333-8333-333333333333', 'Mali Wongsa', 'mali@acme.test', 'admin', 'Facilities'),
  ('44444444-4444-4444-8444-444444444444', 'Krit Thongdee', 'krit@acme.test', 'employee', 'Sales'),
  ('55555555-5555-4555-8555-555555555555', 'Fah Rattanakorn', 'fah@acme.test', 'employee', 'People team'),
  ('66666666-6666-4666-8666-666666666666', 'Nat Siriwan', 'nat@acme.test', 'employee', 'Engineering');

-- rooms ---------------------------------------------------------------------------------------
UPDATE rooms SET building = 'Tower A', equipment = ARRAY['whiteboard'],
  description = 'Quiet corner room next to the pantry, good for 1:1s and small huddles.'
  WHERE id = 'aaaaaaaa-0000-4000-8000-000000000001';
UPDATE rooms SET building = 'Tower A', equipment = ARRAY['projector', 'video', 'whiteboard'],
  description = 'Bright team room with a ceiling projector and a video bar for hybrid meetings.'
  WHERE id = 'aaaaaaaa-0000-4000-8000-000000000002';
UPDATE rooms SET building = 'Tower A', equipment = ARRAY['projector', 'video', 'whiteboard'],
  description = 'Large meeting room for planning sessions and all-hands of one team.'
  WHERE id = 'aaaaaaaa-0000-4000-8000-000000000003';

INSERT INTO rooms (id, name, capacity, floor, has_projector, building, equipment, description, is_active) VALUES
  ('aaaaaaaa-0000-4000-8000-000000000004', 'Krabi', 2, 3, false, 'Tower A', ARRAY['video'],
   'Phone booth with a webcam and good sound insulation for calls.', true),
  ('aaaaaaaa-0000-4000-8000-000000000005', 'Lampang', 6, 4, false, 'Tower A', ARRAY['tv', 'whiteboard'],
   'Workshop room with a wall-to-wall whiteboard and a 65" screen.', true),
  ('aaaaaaaa-0000-4000-8000-000000000006', 'Ayutthaya', 20, 5, true, 'Tower A', ARRAY['projector', 'video', 'whiteboard', 'tv'],
   'Boardroom with two screens, a projector and ceiling microphones.', true),
  ('aaaaaaaa-0000-4000-8000-000000000007', 'Hua Hin', 4, 1, false, 'Riverside', ARRAY['tv', 'whiteboard'],
   'Small room by the lobby, handy for guests and interviews.', true),
  ('aaaaaaaa-0000-4000-8000-000000000008', 'Pai', 6, 1, false, 'Riverside', ARRAY['video', 'tv'],
   'Video-first room for squads that meet with remote teammates every day.', true),
  ('aaaaaaaa-0000-4000-8000-000000000009', 'Khao Yai', 10, 2, true, 'Riverside', ARRAY['projector', 'video', 'whiteboard'],
   'Training room with movable tables and a river view.', true),
  ('aaaaaaaa-0000-4000-8000-000000000010', 'Samui', 12, 2, true, 'Riverside', ARRAY['projector', 'tv', 'whiteboard'],
   'Long table room for workshops and customer sessions.', true),
  ('aaaaaaaa-0000-4000-8000-000000000011', 'Nan', 3, 2, false, 'Riverside', ARRAY['video'],
   'Focus room for deep work or a small call. Please keep it quiet.', true),
  ('aaaaaaaa-0000-4000-8000-000000000012', 'Koh Chang', 8, 3, false, 'Riverside', ARRAY['tv'],
   'Closed while the new AV system is installed.', false);

-- bookings ------------------------------------------------------------------------------------
-- Each template repeats on the given ISO weekdays (1 = Monday). No two templates of one room touch.
CREATE TEMP TABLE seed_templates (
  no integer,
  room_id uuid,
  user_id uuid,
  title text,
  attendees integer,
  starts time,
  minutes integer,
  weekdays integer[],
  notes text
) ON COMMIT DROP;

INSERT INTO seed_templates VALUES
  -- Chiang Mai (4)
  (1, 'aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '1:1 Ploy / Krit', 2, '09:00', 30, '{2,4}', ''),
  (2, 'aaaaaaaa-0000-4000-8000-000000000001', '55555555-5555-4555-8555-555555555555', 'Interview: product designer', 3, '10:30', 60, '{1,3}', 'Candidate joins in person, please greet at reception.'),
  (3, 'aaaaaaaa-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'Pairing session', 2, '14:00', 90, '{1,2,3,4,5}', ''),
  (4, 'aaaaaaaa-0000-4000-8000-000000000001', '44444444-4444-4444-8444-444444444444', 'Client call prep', 3, '16:30', 45, '{5}', ''),
  -- Phuket (8)
  (5, 'aaaaaaaa-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'Daily standup: Platform', 7, '09:30', 30, '{1,2,3,4,5}', ''),
  (6, 'aaaaaaaa-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Sprint planning', 8, '10:30', 120, '{1}', 'Bring the top 10 tickets from the backlog.'),
  (7, 'aaaaaaaa-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Design review', 6, '13:30', 60, '{3}', ''),
  (8, 'aaaaaaaa-0000-4000-8000-000000000002', '44444444-4444-4444-8444-444444444444', 'Sales pipeline review', 5, '15:00', 60, '{2,4}', ''),
  (9, 'aaaaaaaa-0000-4000-8000-000000000002', '55555555-5555-4555-8555-555555555555', 'Onboarding: new joiners', 6, '11:00', 90, '{4}', 'Laptops are set up the day before.'),
  -- Sukhothai (14)
  (10, 'aaaaaaaa-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'Product roadmap review', 12, '10:00', 120, '{2}', ''),
  (11, 'aaaaaaaa-0000-4000-8000-000000000003', '33333333-3333-4333-8333-333333333333', 'Facilities weekly', 6, '14:00', 60, '{1}', ''),
  (12, 'aaaaaaaa-0000-4000-8000-000000000003', '22222222-2222-4222-8222-222222222222', 'Architecture guild', 10, '15:30', 90, '{4}', 'Topic rotates, see the guild page.'),
  (13, 'aaaaaaaa-0000-4000-8000-000000000003', '55555555-5555-4555-8555-555555555555', 'Lunch & learn', 14, '12:00', 60, '{5}', 'Lunch is ordered for 14 people.'),
  -- Krabi (2)
  (14, 'aaaaaaaa-0000-4000-8000-000000000004', '44444444-4444-4444-8444-444444444444', 'Customer call', 2, '09:00', 45, '{1,2,3,4,5}', ''),
  (15, 'aaaaaaaa-0000-4000-8000-000000000004', '66666666-6666-4666-8666-666666666666', 'Vendor call', 1, '11:00', 30, '{2,4}', ''),
  (16, 'aaaaaaaa-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'User interview (remote)', 2, '15:00', 60, '{3,5}', ''),
  -- Lampang (6)
  (17, 'aaaaaaaa-0000-4000-8000-000000000005', '55555555-5555-4555-8555-555555555555', 'Hiring sync', 4, '09:30', 60, '{2}', ''),
  (18, 'aaaaaaaa-0000-4000-8000-000000000005', '66666666-6666-4666-8666-666666666666', 'Incident review', 5, '13:00', 60, '{3}', ''),
  (19, 'aaaaaaaa-0000-4000-8000-000000000005', '44444444-4444-4444-8444-444444444444', 'Account planning', 4, '10:00', 120, '{4}', ''),
  -- Ayutthaya (20)
  (20, 'aaaaaaaa-0000-4000-8000-000000000006', '33333333-3333-4333-8333-333333333333', 'All-hands rehearsal', 15, '16:00', 60, '{5}', ''),
  (21, 'aaaaaaaa-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', 'Quarterly business review', 18, '09:00', 180, '{3}', 'Exec team joins by video.'),
  (22, 'aaaaaaaa-0000-4000-8000-000000000006', '55555555-5555-4555-8555-555555555555', 'Training: giving feedback', 16, '13:30', 120, '{2}', ''),
  -- Hua Hin (4)
  (23, 'aaaaaaaa-0000-4000-8000-000000000007', '44444444-4444-4444-8444-444444444444', 'Partner meeting', 4, '10:00', 60, '{1,3}', ''),
  (24, 'aaaaaaaa-0000-4000-8000-000000000007', '55555555-5555-4555-8555-555555555555', 'Coffee chat', 2, '15:30', 30, '{2,4}', ''),
  -- Pai (6)
  (25, 'aaaaaaaa-0000-4000-8000-000000000008', '66666666-6666-4666-8666-666666666666', 'Mobile squad standup', 6, '09:00', 30, '{1,2,3,4,5}', ''),
  (26, 'aaaaaaaa-0000-4000-8000-000000000008', '11111111-1111-4111-8111-111111111111', 'Research synthesis', 4, '13:00', 120, '{4}', ''),
  -- Khao Yai (10)
  (27, 'aaaaaaaa-0000-4000-8000-000000000009', '22222222-2222-4222-8222-222222222222', 'Backend guild', 8, '11:00', 60, '{2}', ''),
  (28, 'aaaaaaaa-0000-4000-8000-000000000009', '44444444-4444-4444-8444-444444444444', 'Sales kickoff', 10, '09:00', 90, '{1}', ''),
  (29, 'aaaaaaaa-0000-4000-8000-000000000009', '33333333-3333-4333-8333-333333333333', 'Fire safety training', 9, '14:00', 120, '{5}', ''),
  -- Samui (12)
  (30, 'aaaaaaaa-0000-4000-8000-000000000010', '55555555-5555-4555-8555-555555555555', 'Offsite planning', 8, '10:00', 180, '{5}', ''),
  (31, 'aaaaaaaa-0000-4000-8000-000000000010', '11111111-1111-4111-8111-111111111111', 'Customer advisory board', 10, '14:00', 90, '{2}', 'Three customers join on site.'),
  -- Nan (3)
  (32, 'aaaaaaaa-0000-4000-8000-000000000011', '11111111-1111-4111-8111-111111111111', 'Focus: roadmap doc', 1, '08:30', 90, '{1,3}', ''),
  (33, 'aaaaaaaa-0000-4000-8000-000000000011', '66666666-6666-4666-8666-666666666666', 'Code review', 2, '16:00', 60, '{1,2,3,4,5}', '');

-- h spreads the outcomes: 0 = cancelled, 1-2 = nobody checked in (released), the rest checked in
CREATE TEMP TABLE seed_bookings ON COMMIT DROP AS
SELECT
  gen_random_uuid() AS id,
  t.no,
  t.room_id,
  t.user_id,
  t.title,
  t.attendees,
  t.notes,
  (d.day + t.starts) AT TIME ZONE 'Asia/Bangkok' AS start_at,
  (d.day + t.starts + make_interval(mins => t.minutes)) AT TIME ZONE 'Asia/Bangkok' AS end_at,
  (d.o * 7 + t.no * 3 + 170) % 17 AS h,
  md5('seed-series-' || t.no)::uuid AS series_id
FROM seed_templates t
CROSS JOIN (
  SELECT o, (now() AT TIME ZONE 'Asia/Bangkok')::date + o AS day FROM generate_series(-14, 7) AS o
) d
WHERE extract(isodow FROM d.day)::integer = ANY (t.weekdays);

INSERT INTO bookings (id, room_id, user_id, title, attendees, start_at, end_at, status, created_at, notes, series_id,
                      checked_in_at, released_at)
SELECT
  id, room_id, user_id, title, attendees, start_at, end_at,
  CASE
    WHEN h = 0 THEN 'cancelled'
    WHEN h IN (1, 2) AND start_at + interval '15 minutes' <= now() THEN 'released'
    ELSE 'confirmed'
  END,
  LEAST(now() - interval '1 hour', start_at - make_interval(days => 2 + h % 5)),
  notes,
  series_id,
  CASE WHEN h > 2 AND start_at + interval '15 minutes' <= now() THEN start_at + make_interval(mins => h % 13 - 8) END,
  CASE WHEN h IN (1, 2) AND start_at + interval '15 minutes' <= now() THEN start_at + interval '15 minutes' END
FROM seed_bookings;

-- audit log for the seeded bookings
INSERT INTO booking_audit_log (booking_id, room_id, booking_title, actor_id, action, summary, created_at)
SELECT b.id, b.room_id, b.title, b.user_id, 'created',
       'Booked ' || r.name || ' for ' || to_char(b.start_at AT TIME ZONE 'Asia/Bangkok', 'Dy FMDD Mon, HH24:MI')
         || '–' || to_char(b.end_at AT TIME ZONE 'Asia/Bangkok', 'HH24:MI'),
       b.created_at
FROM bookings b JOIN rooms r ON r.id = b.room_id
WHERE b.id IN (SELECT id FROM seed_bookings)
UNION ALL
SELECT b.id, b.room_id, b.title, b.user_id, 'checked_in',
       'Checked in at ' || to_char(b.checked_in_at AT TIME ZONE 'Asia/Bangkok', 'HH24:MI'),
       b.checked_in_at
FROM bookings b
WHERE b.id IN (SELECT id FROM seed_bookings) AND b.checked_in_at IS NOT NULL
UNION ALL
SELECT b.id, b.room_id, b.title, NULL, 'released',
       'Released: nobody checked in within 15 minutes of the start',
       b.released_at
FROM bookings b
WHERE b.id IN (SELECT id FROM seed_bookings) AND b.status = 'released'
UNION ALL
SELECT b.id, b.room_id, b.title, b.user_id, 'cancelled',
       'Cancelled ' || to_char(b.start_at AT TIME ZONE 'Asia/Bangkok', 'Dy FMDD Mon, HH24:MI')
         || '–' || to_char(b.end_at AT TIME ZONE 'Asia/Bangkok', 'HH24:MI'),
       GREATEST(b.created_at + interval '10 minutes', LEAST(now() - interval '30 minutes', b.start_at - interval '1 day'))
FROM bookings b
WHERE b.id IN (SELECT id FROM seed_bookings) AND b.status = 'cancelled';

-- maintenance -------------------------------------------------------------------------------
CREATE TEMP TABLE seed_next_weekdays ON COMMIT DROP AS
SELECT row_number() OVER (ORDER BY o) AS n, (now() AT TIME ZONE 'Asia/Bangkok')::date + o AS day
FROM generate_series(1, 14) AS o
WHERE extract(isodow FROM (now() AT TIME ZONE 'Asia/Bangkok')::date + o) < 6;

INSERT INTO maintenance_blocks (room_id, start_at, end_at, reason, created_by, created_at)
SELECT 'aaaaaaaa-0000-4000-8000-000000000009'::uuid, (day + time '16:30') AT TIME ZONE 'Asia/Bangkok',
       (day + time '18:00') AT TIME ZONE 'Asia/Bangkok', 'Projector replacement',
       '33333333-3333-4333-8333-333333333333'::uuid, now() - interval '2 days'
FROM seed_next_weekdays WHERE n = 1
UNION ALL
SELECT 'aaaaaaaa-0000-4000-8000-000000000003'::uuid, (day + time '08:00') AT TIME ZONE 'Asia/Bangkok',
       (day + time '09:30') AT TIME ZONE 'Asia/Bangkok', 'Deep cleaning',
       '33333333-3333-4333-8333-333333333333'::uuid, now() - interval '1 day'
FROM seed_next_weekdays WHERE n = 2
UNION ALL
SELECT 'aaaaaaaa-0000-4000-8000-000000000012'::uuid,
       ((now() AT TIME ZONE 'Asia/Bangkok')::date - 7 + time '08:00') AT TIME ZONE 'Asia/Bangkok',
       ((now() AT TIME ZONE 'Asia/Bangkok')::date + 21 + time '18:00') AT TIME ZONE 'Asia/Bangkok',
       'Renovation: new AV system', '33333333-3333-4333-8333-333333333333'::uuid, now() - interval '8 days';

-- favourites --------------------------------------------------------------------------------
INSERT INTO favourite_rooms (user_id, room_id) VALUES
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000002'),
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000008'),
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000011'),
  ('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-0000-4000-8000-000000000001'),
  ('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-0000-4000-8000-000000000009');

-- waitlist: Ploy, then Fah, wait for the next Architecture guild slot in Sukhothai --------------
INSERT INTO waitlist_entries (room_id, user_id, start_at, end_at, status, created_at)
SELECT room_id, waiter.user_id, start_at, end_at, 'waiting', now() - waiter.ago
FROM (
  SELECT room_id, start_at, end_at FROM bookings
  WHERE id IN (SELECT id FROM seed_bookings WHERE no = 12) AND status = 'confirmed' AND start_at > now()
  ORDER BY start_at LIMIT 1
) slot
CROSS JOIN (VALUES
  ('11111111-1111-4111-8111-111111111111'::uuid, interval '26 hours'),
  ('55555555-5555-4555-8555-555555555555'::uuid, interval '20 hours')
) AS waiter (user_id, ago);

-- Ploy waited for Samui on the next weekday afternoon and was told it is free
INSERT INTO waitlist_entries (room_id, user_id, start_at, end_at, status, created_at, notified_at)
SELECT 'aaaaaaaa-0000-4000-8000-000000000010'::uuid, '11111111-1111-4111-8111-111111111111'::uuid,
       (day + time '16:00') AT TIME ZONE 'Asia/Bangkok', (day + time '17:00') AT TIME ZONE 'Asia/Bangkok',
       'notified', now() - interval '3 days', now() - interval '2 hours'
FROM seed_next_weekdays WHERE n = 1;

-- notifications -----------------------------------------------------------------------------
INSERT INTO notifications (user_id, kind, title, body, link, created_at, read_at)
SELECT '11111111-1111-4111-8111-111111111111'::uuid, 'waitlist_slot_free', 'Samui is free',
       'The slot you were waiting for, ' || to_char(day, 'Dy FMDD Mon') || ', 16:00–17:00, just opened up. '
         || 'Book it before someone else does.',
       '/rooms/aaaaaaaa-0000-4000-8000-000000000010/book?date=' || to_char(day, 'YYYY-MM-DD') || '&start=16%3A00&duration=60',
       now() - interval '2 hours', NULL
FROM seed_next_weekdays WHERE n = 1;

INSERT INTO notifications (user_id, kind, title, body, link, created_at, read_at)
SELECT user_id, 'booking_released', title || ' was released',
       'Nobody checked in to ' || room_name || ' within 15 minutes ('
         || to_char(start_at AT TIME ZONE 'Asia/Bangkok', 'Dy FMDD Mon, HH24:MI') || '–'
         || to_char(end_at AT TIME ZONE 'Asia/Bangkok', 'HH24:MI') || '), so the room is free for others now.',
       '/my-bookings', released_at,
       CASE WHEN newest = 1 THEN NULL ELSE released_at + interval '1 hour' END
FROM (
  SELECT b.user_id, b.title, r.name AS room_name, b.start_at, b.end_at, b.released_at,
         row_number() OVER (PARTITION BY b.user_id ORDER BY b.released_at DESC) AS newest
  FROM bookings b JOIN rooms r ON r.id = b.room_id
  WHERE b.id IN (SELECT id FROM seed_bookings) AND b.status = 'released'
) released;
