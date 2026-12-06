import { Router } from "express";
import type { Repository } from "../bookings/repository.ts";

export function roomsRouter(repo: Repository): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    const rooms = await repo.listRooms();
    res.json(rooms);
  });

  router.get("/:id", async (req, res) => {
    const room = await repo.findRoom(req.params.id);
    if (!room) {
      res.status(404).send("Room not found");
      return;
    }
    res.json(room);
  });

  return router;
}
