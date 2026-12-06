import { Router } from "express";
import { findClash } from "../bookings/availability.ts";
import { myBookingsCsv } from "../bookings/exports.ts";
import type { Repository } from "../bookings/repository.ts";
import { addDays, checkBookingTimes, localDateKey } from "../bookings/rules.ts";
import { type Clock, currentUser, fail, idParam, isUuid, parseDateTime, parseInteger, queryValue, requireUser } from "../http.ts";

/** Everything about the user named by `x-user-id`. */
export function meRouter(repo: Repository, now: Clock = () => new Date()): Router {
  const router = Router();
  router.use(requireUser(repo));

  router.get("/", (_req, res) => {
    res.json(currentUser(res));
  });

  // every booking of mine, whatever its status, oldest first
  router.get("/bookings", async (_req, res) => {
    res.json(await repo.listBookings({ userId: currentUser(res).id }));
  });

  router.get("/bookings.csv", async (_req, res) => {
    const user = currentUser(res);
    const [bookings, rooms] = await Promise.all([
      repo.listBookings({ userId: user.id }),
      repo.listRooms({ includeInactive: true }),
    ]);
    res
      .type("text/csv; charset=utf-8")
      .set("content-disposition", `attachment; filename="my-bookings-${localDateKey(now())}.csv"`)
      .send(myBookingsCsv(bookings, new Map(rooms.map((room) => [room.id, room]))));
  });

  router.get("/favourites", async (_req, res) => {
    res.json({ roomIds: await repo.listFavouriteRoomIds(currentUser(res).id) });
  });

  router.put("/favourites/:roomId", async (req, res) => {
    const roomId = idParam(req, res, "roomId", "Room");
    if (!roomId) return;
    if (!(await repo.findRoom(roomId))) return fail(res, 404, "Room not found");
    await repo.addFavourite(currentUser(res).id, roomId);
    res.status(204).end();
  });

  router.delete("/favourites/:roomId", async (req, res) => {
    const roomId = idParam(req, res, "roomId", "Room");
    if (!roomId) return;
    await repo.removeFavourite(currentUser(res).id, roomId);
    res.status(204).end();
  });

  router.get("/waitlist", async (_req, res) => {
    const entries = await repo.listWaitlist({ userId: currentUser(res).id });
    res.json(entries.filter((entry) => entry.status !== "left"));
  });

  // POST /me/waitlist { roomId, startAt, endAt }: queue for a slot that someone else holds
  router.post("/waitlist", async (req, res) => {
    const user = currentUser(res);
    const body = (req.body ?? {}) as Record<string, unknown>;
    if (!isUuid(body.roomId)) return fail(res, 400, "roomId is required");
    const start = parseDateTime(body.startAt, "startAt");
    if (!start.ok) return fail(res, 400, start.error);
    const end = parseDateTime(body.endAt, "endAt");
    if (!end.ok) return fail(res, 400, end.error);
    const slot = { startAt: start.value, endAt: end.value };
    const problem = checkBookingTimes(slot.startAt, slot.endAt, now());
    if (problem) return fail(res, 400, problem);

    const room = await repo.findRoom(body.roomId);
    if (!room || !room.isActive) return fail(res, 404, "Room not found");
    const [bookings, maintenance, mine] = await Promise.all([
      repo.listBookings({ roomId: room.id, status: "confirmed", from: addDays(slot.startAt, -1), to: new Date(slot.endAt.getTime() + 1) }),
      repo.listMaintenance({ roomId: room.id, from: new Date(slot.startAt.getTime() - 1), to: new Date(slot.endAt.getTime() + 1) }),
      repo.listWaitlist({ userId: user.id, roomId: room.id, status: "waiting" }),
    ]);
    if (findClash(slot, maintenance)) return fail(res, 409, `${room.name} is closed for maintenance at that time`);
    const holder = findClash(slot, bookings);
    if (!holder) return fail(res, 409, `${room.name} is free at that time, book it instead`, { code: "SLOT_FREE" });
    if (holder.userId === user.id) return fail(res, 409, "You already hold this slot");
    if (mine.some((entry) => entry.startAt.getTime() === slot.startAt.getTime() && entry.endAt.getTime() === slot.endAt.getTime())) {
      return fail(res, 409, "You are already on the waitlist for this slot");
    }

    const entry = await repo.createWaitlistEntry({ roomId: room.id, userId: user.id, ...slot });
    const queue = await repo.listWaitlist({ roomId: room.id, status: "waiting" });
    const position = queue.filter((other) => findClash(entry, [other])).findIndex((other) => other.id === entry.id) + 1;
    res.status(201).json({ ...entry, position });
  });

  router.delete("/waitlist/:id", async (req, res) => {
    const id = idParam(req, res, "id", "Waitlist entry");
    if (!id) return;
    const entry = await repo.findWaitlistEntry(id);
    if (!entry || entry.userId !== currentUser(res).id) return fail(res, 404, "Waitlist entry not found");
    await repo.setWaitlistStatus(entry.id, "left", now());
    res.status(204).end();
  });

  // GET /me/notifications?limit=20 → { unread, items } newest first
  router.get("/notifications", async (req, res) => {
    const limit = parseInteger(queryValue(req.query.limit) ?? "20", "limit", 1, 100);
    if (!limit.ok) return fail(res, 400, limit.error);
    const userId = currentUser(res).id;
    const [unread, items] = await Promise.all([
      repo.countUnreadNotifications(userId),
      repo.listNotifications(userId, limit.value),
    ]);
    res.json({ unread, items });
  });

  router.post("/notifications/read-all", async (_req, res) => {
    res.json({ updated: await repo.markAllNotificationsRead(currentUser(res).id, now()) });
  });

  router.post("/notifications/:id/read", async (req, res) => {
    const id = idParam(req, res, "id", "Notification");
    if (!id) return;
    const notification = await repo.markNotificationRead(currentUser(res).id, id, now());
    if (!notification) return fail(res, 404, "Notification not found");
    res.json(notification);
  });

  return router;
}

export function usersRouter(repo: Repository): Router {
  const router = Router();
  // the people the demo can act as (there is no login yet)
  router.get("/", async (_req, res) => {
    res.json(await repo.listUsers());
  });
  return router;
}
