-- Demo data for local development. Keep in sync with apps/api/src/bookings/in-memory-repository.ts
INSERT INTO users (id, name, email) VALUES
  ('11111111-1111-4111-8111-111111111111', 'Ploy Srisuk', 'ploy@acme.test'),
  ('22222222-2222-4222-8222-222222222222', 'Ton Chaiyo', 'ton@acme.test');

INSERT INTO rooms (id, name, capacity, floor, has_projector) VALUES
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Chiang Mai', 4, 3, false),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'Phuket', 8, 3, true),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'Sukhothai', 14, 5, true);
