import express, { type NextFunction, type Request, type Response } from "express";
import type { Repository } from "./bookings/repository.ts";
import { bookingsRouter } from "./routes/bookings.ts";
import { roomsRouter } from "./routes/rooms.ts";

export function createApp(repo: Repository) {
  const app = express();
  app.use(express.json());

  app.use((req, _res, next) => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
    next();
  });

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/rooms", roomsRouter(repo));
  app.use("/bookings", bookingsRouter(repo));

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: err.message });
  });

  return app;
}
