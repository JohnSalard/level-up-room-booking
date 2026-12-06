import express, { type NextFunction, type Request, type Response } from "express";
import type { Repository } from "./bookings/repository.ts";
import type { Clock } from "./http.ts";
import { adminRouter } from "./routes/admin.ts";
import { bookingsRouter } from "./routes/bookings.ts";
import { meRouter, usersRouter } from "./routes/me.ts";
import { roomsRouter } from "./routes/rooms.ts";
import { availabilityRouter, scheduleRouter } from "./routes/schedule.ts";

export interface AppOptions {
  /** clock for the features added after the starter (tests pass a fixed one) */
  now?: Clock;
}

export function createApp(repo: Repository, options: AppOptions = {}) {
  const now = options.now ?? (() => new Date());
  const app = express();
  app.use(express.json());

  app.use((req, _res, next) => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
    next();
  });

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/rooms", roomsRouter(repo, now));
  app.use("/bookings", bookingsRouter(repo, now));
  app.use("/schedule", scheduleRouter(repo, now));
  app.use("/availability", availabilityRouter(repo, now));
  app.use("/users", usersRouter(repo));
  app.use("/me", meRouter(repo, now));
  app.use("/admin", adminRouter(repo, now));

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: err.message });
  });

  return app;
}
