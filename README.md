# Room Booking

Internal tool for booking the office meeting rooms. Staff pick a room, choose a time slot and see their
upcoming bookings. Two people cannot hold the same room at the same time.

| Part | What it is |
| --- | --- |
| `apps/web` | Next.js app: rooms catalogue, room pages, finder, calendars, booking form, My bookings, waitlist, notifications, admin |
| `apps/api` | Node.js (Express) API with the booking module: rooms, bookings, availability, waitlist, notifications, admin, no-show job |
| `db/migrations` | PostgreSQL schema as plain SQL files, applied in order |
| `tests` | Vitest unit, repository contract and integration tests, Playwright end-to-end tests |
| `docker-compose.yml` | Postgres, API and web for local development |

There is no login yet. The web app acts as a demo user and the API trusts the `x-user-id` header.
The **Acting as** menu in the header switches between the seeded people (stored in a cookie).

## Features

- **Rooms catalogue**: twelve rooms in two buildings with floor, seats and equipment (projector, video call,
  whiteboard, TV screen) and a drawn picture of each room. Filter by seats, equipment, building and floor, search
  by name, star your favourites and show only them.
- **Room page**: the day's timeline (bookings, maintenance, a "now" line), the next free half hour, the week view,
  and **Join waitlist** on a slot someone else holds.
- **Find a room**: day, start, length, people and needs → the rooms that are free and fit, and for busy rooms when
  they free up.
- **Calendar**: every room by hour for one day (click a free hour to book it), and one room for a whole week.
- **Booking form**: title, attendees, notes, and repeat every day or every week for up to 12 dates. Every free date
  is booked and each date that clashes is listed with the reason.
- **My bookings**: check in (from 15 minutes before the start), edit or move a booking under the same rules,
  cancel, add one booking to your calendar (`.ics`) and export all of them as CSV. Past, cancelled and released
  bookings are listed below.
- **No-show release**: a job in the API process checks every minute. A booking nobody checked in to 15 minutes after
  the start is released, the owner gets a notification, and so does the first person on the waitlist.
- **Waitlist**: queue for a taken slot. When the booking is cancelled, moved or released and the slot is free, the
  first person in line gets an in-app notification with a link to book it.
- **Notifications**: bell with the unread count, a list, mark one or all as read.
- **Admin** (Mali Wongsa in the seed): add, edit, close and reopen rooms; block a room for maintenance; a usage
  dashboard (bookings per room, utilisation, busiest hours, no-show rate) for the last 7, 30 or 90 days; and an audit
  log of every booking change.

## Screens

Taken with Playwright at 1440×900 (and 390×844 for the phone), on the seeded data. To take them again, see
`tests/screenshots/screens.spec.ts`.

**Video:** a walkthrough of every feature, from the rooms catalogue to the audit log:
[room-booking-tour.mp4](docs/video/room-booking-tour.mp4),
recorded by `tests/screenshots/tour.spec.ts`.

| | |
| --- | --- |
| Rooms catalogue ![Rooms](docs/screenshots/01-rooms.png) | Room page with timeline and next free slot ![Room](docs/screenshots/02-room-detail.png) |
| Find a room ![Find a room](docs/screenshots/03-find-a-room.png) | Day calendar, every room ![Calendar](docs/screenshots/04-day-calendar.png) |
| Week view of one room ![Week](docs/screenshots/05-room-week.png) | Booking form with a weekly repeat and its date report ![Recurring](docs/screenshots/06-booking-form-recurring.png) |
| My bookings: check in, edit, `.ics`, CSV ![My bookings](docs/screenshots/07-my-bookings.png) | Edit a booking ![Edit](docs/screenshots/08-edit-booking.png) |
| Notifications ![Notifications](docs/screenshots/09-notifications.png) | Waitlist ![Waitlist](docs/screenshots/10-waitlist.png) |
| Admin: rooms ![Admin rooms](docs/screenshots/11-admin-rooms.png) | Admin: one room and its maintenance ![Maintenance](docs/screenshots/12-admin-room-maintenance.png) |
| Admin: usage dashboard ![Dashboard](docs/screenshots/13-admin-dashboard.png) | Admin: audit log ![Audit log](docs/screenshots/14-audit-log.png) |
| Phone: room page ![Phone room](docs/screenshots/15-mobile-room-detail.png) | Phone: My bookings ![Phone bookings](docs/screenshots/16-mobile-my-bookings.png) |

## Workshop

This repository is the starting point for the workshop. The code runs and the tests pass, but nothing
helps a coding agent work on it the same way every time yet.

1. Install and check that everything is green:

   ```bash
   pnpm install
   pnpm typecheck
   pnpm test
   ```

2. Open the app (see [Run everything with Docker](#run-everything-with-docker) or
   [Run locally with pnpm](#run-locally-with-pnpm)) and book a room.
3. Point your coding agent at the repository and work through the exercises.

What is intentionally missing, because you add it during the workshop:

- `AGENTS.md` / `CLAUDE.md` with project rules
- `.claude/skills/` (Agent Skills)
- hooks
- `evals/` to measure whether a skill helps

Try each skill on its own branch from `main` (for example `feature/skill-1.1-<skill-name>`), so `main`
stays the clean starting point.

## Requirements

- Node.js 24 (see `.nvmrc`)
- pnpm 12 (`corepack enable` or `npm install -g pnpm`)
- Docker with Compose, for Postgres or the whole stack

## Run everything with Docker

```bash
cp .env.example .env
docker compose up --build
```

- Web: http://localhost:3000
- API: http://localhost:4000 (try `curl localhost:4000/rooms`)

The API container applies `db/migrations` on start. Migrations 004 and 013 seed demo data: six people (Mali Wongsa
is the admin, the others are employees), twelve rooms in two buildings, about three weeks of bookings around the day
the migration runs, a few maintenance blocks, favourites, waitlist entries and notifications.

## Run locally with pnpm

```bash
cp .env.example .env
pnpm install
docker compose up -d db   # or point DATABASE_URL at your own Postgres
pnpm db:migrate
pnpm dev                  # api on :4000, web on :3000
```

## API

All bookings endpoints that change data need an `x-user-id` header. So do the `/me` and `/admin` endpoints;
`/admin` also needs a user with the `admin` role.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/health` | `{ "status": "ok" }` |
| GET | `/rooms?q=&building=&floor=&capacity=&equipment=projector,video&includeInactive=true` | active rooms, every filter optional |
| GET | `/rooms/:id` | one room |
| GET | `/rooms/:id/schedule?date=YYYY-MM-DD` | that day's bookings and maintenance, and the next free half hour |
| GET | `/rooms/:id/week?start=YYYY-MM-DD` | Monday to Sunday of the week that holds `start` |
| GET | `/schedule/day?date=YYYY-MM-DD` | every active room with the day's bookings and maintenance |
| GET | `/availability?startAt=&endAt=&attendees=&equipment=` | free rooms that fit, and busy ones with when they free up |
| GET | `/bookings?userId=&roomId=&date=YYYY-MM-DD` | confirmed bookings, every filter optional |
| POST | `/bookings` | body `{ roomId, title, startAt, endAt, attendees, notes? }`, ISO 8601 times |
| POST | `/bookings/series` | body as above plus `{ repeat: "daily" \| "weekly", count: 2..12, dryRun? }`; books the free dates, reports each one |
| GET | `/bookings/:id` | the owner or an admin |
| PATCH | `/bookings/:id` | change `title`, `attendees`, `notes`, `roomId`, `startAt` + `endAt` of your own upcoming booking |
| POST | `/bookings/:id/check-in` | from 15 minutes before the start until 15 minutes after it |
| GET | `/bookings/:id/ics` | calendar file, the owner or an admin |
| POST | `/bookings/:id/cancel` | only the person who booked can cancel |
| GET | `/users` | the people the demo can act as |
| GET | `/me`, `/me/bookings`, `/me/bookings.csv` | the current user, all of their bookings, the same as CSV |
| GET, PUT, DELETE | `/me/favourites`, `/me/favourites/:roomId` | favourite rooms |
| GET, POST, DELETE | `/me/waitlist`, `/me/waitlist/:id` | join with `{ roomId, startAt, endAt }` for a slot someone else holds |
| GET, POST | `/me/notifications?limit=`, `/me/notifications/:id/read`, `/me/notifications/read-all` | in-app notifications |
| GET, POST, PATCH | `/admin/rooms`, `/admin/rooms/:id` | manage rooms (`isActive: false` closes one) |
| GET, POST, DELETE | `/admin/maintenance?roomId=`, `/admin/maintenance/:id` | block a room for a time |
| GET | `/admin/stats?days=7\|30\|90` | usage per room and per hour, no-show rate |
| GET | `/admin/audit?limit=&bookingId=` | booking changes, newest first |

Booking rules: rooms open 08:00 to 18:00 office time, start and end on a quarter hour, at most 3 hours,
no more attendees than the room fits, no overlap with another confirmed booking in the same room.
Closed rooms and maintenance blocks cannot be booked. A confirmed booking that nobody checks in to within
15 minutes of its start is released.

## Tests

```bash
pnpm test        # Vitest: unit + integration, uses the in-memory repository (no Postgres needed)
pnpm typecheck   # tsc for api, web and tests
pnpm test:e2e    # Playwright end-to-end tests, need the seeded stack running on :3000
pnpm test:pg     # repository contract tests against Postgres, see below
```

The first Playwright run needs a browser: `pnpm exec playwright install chromium`.

The booking routes talk to a `Repository` interface (`apps/api/src/bookings/repository.ts`).
Tests use `InMemoryRepository`; the running API uses `PgRepository`. `tests/contract/repository-contract.ts` holds
one set of expectations for both: `pnpm test` runs it against the in-memory repository, and `pnpm test:pg` against
Postgres. `test:pg` empties the database it is given, so point it at a separate one:

```bash
createdb room_booking_test   # or any empty database
DATABASE_URL=postgres://booking:change-me@localhost:5432/room_booking_test pnpm db:migrate
TEST_DATABASE_URL=postgres://booking:change-me@localhost:5432/room_booking_test pnpm test:pg
```

## Project layout

```
apps/
  api/src/
    app.ts                 Express app (createApp(repo, { now }))
    server.ts              starts the API with PgRepository and the no-show job
    http.ts                current user from x-user-id, admin check, input parsing
    routes/                rooms, bookings, schedule + availability, me (favourites, waitlist, notifications), admin
    bookings/              repository interface, in-memory and pg implementations, overlap check,
                           time rules, availability, recurrence, waitlist, no-show job, usage stats, .ics/CSV
    db/                    pg pool and migration runner
  web/
    app/                   Next.js App Router pages, server actions, .ics and CSV download routes, admin area
    components/            room card and picture, time tracks, booking and edit forms, admin forms and charts
    lib/                   API client, current demo user, calendar maths, booking rules for the form, formatting
db/migrations/             001..013 SQL files (004 and 013 are demo data)
docs/screenshots/          the pictures in "Screens"
tests/
  unit/                    overlap check, rules, availability, recurrence, stats, exports, no-show job, web helpers
  contract/                one set of repository expectations, run in-memory (unit/) and on Postgres (pg/)
  integration/             HTTP tests against the API with the in-memory repository
  e2e/                     Playwright tests for the main flows
  screenshots/             Playwright script that takes the README screens
```
