export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: process.env.DATABASE_URL ?? "postgres://booking:change-me@localhost:5432/room_booking",
  noShowJobIntervalMs: Number(process.env.NO_SHOW_JOB_INTERVAL_MS ?? 60_000),
};
