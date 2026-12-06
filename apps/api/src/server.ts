import { createApp } from "./app.ts";
import { startNoShowJob } from "./bookings/no-show.ts";
import { PgRepository } from "./bookings/pg-repository.ts";
import { config } from "./config.ts";
import { pool } from "./db/pool.ts";

const repo = new PgRepository(pool);
const app = createApp(repo);

// releases bookings nobody checked in to, every minute, in this process
startNoShowJob(repo, { intervalMs: config.noShowJobIntervalMs });

app.listen(config.port, () => {
  console.log(`Room Booking API listening on http://localhost:${config.port}`);
});
