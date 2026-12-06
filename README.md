# Room Booking

Internal tool for booking the office meeting rooms. Staff pick a room, choose a time slot and see their
upcoming bookings. Two people cannot hold the same room at the same time.

| Part | What it is |
| --- | --- |
| `apps/web` | Next.js app: rooms list, booking form, My bookings |
| `apps/api` | Node.js (Express) API with the booking module: rooms, create/cancel bookings, list by user, room or day |
| `db/migrations` | PostgreSQL schema as plain SQL files, applied in order |
| `tests` | Vitest unit and integration tests for the booking module, a Playwright smoke test for the booking page |
| `docker-compose.yml` | Postgres, API and web for local development |

There is no login yet. The web app acts as a demo user and the API trusts the `x-user-id` header.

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

The API container applies `db/migrations` on start. The last migration seeds two users and three rooms.

## Run locally with pnpm

```bash
cp .env.example .env
pnpm install
docker compose up -d db   # or point DATABASE_URL at your own Postgres
pnpm db:migrate
pnpm dev                  # api on :4000, web on :3000
```

## API

All bookings endpoints that change data need an `x-user-id` header.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/health` | `{ "status": "ok" }` |
| GET | `/rooms` | all rooms |
| GET | `/rooms/:id` | one room |
| GET | `/bookings?userId=&roomId=&date=YYYY-MM-DD` | confirmed bookings, every filter optional |
| POST | `/bookings` | body `{ roomId, title, startAt, endAt, attendees }`, ISO 8601 times |
| POST | `/bookings/:id/cancel` | only the person who booked can cancel |

Booking rules: rooms open 08:00 to 18:00 office time, start and end on a quarter hour, at most 3 hours,
no more attendees than the room fits, no overlap with another confirmed booking in the same room.

## Tests

```bash
pnpm test        # Vitest: unit + integration, uses the in-memory repository (no Postgres needed)
pnpm typecheck   # tsc for api, web and tests
pnpm test:e2e    # Playwright smoke test, needs the stack running on :3000
```

The first Playwright run needs a browser: `pnpm exec playwright install chromium`.

The booking routes talk to a `Repository` interface (`apps/api/src/bookings/repository.ts`).
Tests use `InMemoryRepository`; the running API uses `PgRepository`.

## Project layout

```
apps/
  api/src/
    app.ts                 Express app (createApp(repo))
    server.ts              starts the API with PgRepository
    routes/                rooms and bookings endpoints
    bookings/              repository interface, in-memory and pg implementations, overlap check
    db/                    pg pool and migration runner
  web/
    app/                   Next.js App Router pages and server actions
    components/            BookingForm, CancelButton
    lib/                   API client, booking rules for the form, formatting
db/migrations/             001..004 SQL files
tests/
  unit/                    overlap check, in-memory repository
  integration/             HTTP tests against the API with the in-memory repository
  e2e/                     Playwright smoke test
```
