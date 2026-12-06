import { createApp } from "./app.ts";
import { PgRepository } from "./bookings/pg-repository.ts";
import { config } from "./config.ts";
import { pool } from "./db/pool.ts";

const app = createApp(new PgRepository(pool));

app.listen(config.port, () => {
  console.log(`Room Booking API listening on http://localhost:${config.port}`);
});
