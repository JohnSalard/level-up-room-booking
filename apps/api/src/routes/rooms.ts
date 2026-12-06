import { Router } from "express";
import { nextFreeSlot } from "../bookings/availability.ts";
import { filterRooms, type RoomSearch } from "../bookings/catalogue.ts";
import type { Repository } from "../bookings/repository.ts";
import { addDays, localDateKey, parseLocalDate, startOfLocalDay, startOfWeek } from "../bookings/rules.ts";
import type { Booking, User } from "../bookings/types.ts";
import { type Clock, fail, idParam, parseEquipment, parseInteger, queryValue } from "../http.ts";

/** bookings as JSON with the name of the person who booked */
export function withUserNames(bookings: readonly Booking[], users: readonly User[]) {
  const names = new Map(users.map((user) => [user.id, user.name]));
  return bookings.map((booking) => ({ ...booking, userName: names.get(booking.userId) ?? "Unknown" }));
}

export function roomsRouter(repo: Repository, now: Clock = () => new Date()): Router {
  const router = Router();

  // GET /rooms?q=&building=&floor=&capacity=&equipment=projector,tv&includeInactive=true
  router.get("/", async (req, res) => {
    const search: RoomSearch = {};
    const q = queryValue(req.query.q);
    if (q) search.q = q;
    const building = queryValue(req.query.building);
    if (building) search.building = building;
    for (const [key, field, min, max] of [
      ["floor", "floor", -5, 200],
      ["capacity", "minCapacity", 1, 500],
    ] as const) {
      const raw = queryValue(req.query[key]);
      if (!raw) continue;
      const parsed = parseInteger(raw, key, min, max);
      if (!parsed.ok) {
        fail(res, 400, parsed.error);
        return;
      }
      search[field] = parsed.value;
    }
    const equipment = parseEquipment(req.query.equipment);
    if (!equipment.ok) {
      fail(res, 400, equipment.error);
      return;
    }
    search.equipment = equipment.value;

    const rooms = await repo.listRooms({ includeInactive: queryValue(req.query.includeInactive) === "true" });
    res.json(filterRooms(rooms, search));
  });

  router.get("/:id", async (req, res) => {
    const room = await repo.findRoom(req.params.id);
    if (!room) {
      res.status(404).send("Room not found");
      return;
    }
    res.json(room);
  });

  // GET /rooms/:id/schedule?date=YYYY-MM-DD → the day's bookings, maintenance and the next free 30 minutes
  router.get("/:id/schedule", async (req, res) => {
    const id = idParam(req, res, "id", "Room");
    if (!id) return;
    const dateText = queryValue(req.query.date);
    const day = dateText === undefined ? startOfLocalDay(now()) : parseLocalDate(dateText);
    if (!day) {
      fail(res, 400, "date must be YYYY-MM-DD");
      return;
    }
    const room = await repo.findRoom(id);
    if (!room) {
      fail(res, 404, "Room not found");
      return;
    }

    const current = now();
    const searchFrom = current > day ? current : day;
    const searchTo = addDays(startOfLocalDay(searchFrom), 7);
    const windowFrom = addDays(day < searchFrom ? day : startOfLocalDay(searchFrom), -1);
    const [bookings, maintenance, users] = await Promise.all([
      repo.listBookings({ roomId: id, status: "confirmed", from: windowFrom, to: searchTo }),
      repo.listMaintenance({ roomId: id, from: windowFrom, to: searchTo }),
      repo.listUsers(),
    ]);
    const dayEnd = addDays(day, 1);
    const onDay = <T extends { startAt: Date; endAt: Date }>(item: T) => item.startAt < dayEnd && item.endAt > day;
    const nextFree = room.isActive ? nextFreeSlot(searchFrom, 30, [...bookings, ...maintenance], 7) : null;

    res.json({
      room,
      date: localDateKey(day),
      bookings: withUserNames(bookings.filter(onDay), users),
      maintenance: maintenance.filter(onDay),
      nextFree,
    });
  });

  // GET /rooms/:id/week?start=YYYY-MM-DD → Monday to Sunday of the week that holds `start`
  router.get("/:id/week", async (req, res) => {
    const id = idParam(req, res, "id", "Room");
    if (!id) return;
    const startText = queryValue(req.query.start);
    const anyDay = startText === undefined ? now() : parseLocalDate(startText);
    if (!anyDay) {
      fail(res, 400, "start must be YYYY-MM-DD");
      return;
    }
    const room = await repo.findRoom(id);
    if (!room) {
      fail(res, 404, "Room not found");
      return;
    }
    const monday = startOfWeek(anyDay);
    const nextMonday = addDays(monday, 7);
    const [bookings, maintenance, users] = await Promise.all([
      repo.listBookings({ roomId: id, status: "confirmed", from: monday, to: nextMonday }),
      repo.listMaintenance({ roomId: id, from: monday, to: nextMonday }),
      repo.listUsers(),
    ]);
    const named = withUserNames(bookings, users);
    const days = Array.from({ length: 7 }, (_, index) => {
      const day = addDays(monday, index);
      const dayEnd = addDays(day, 1);
      const onDay = (item: { startAt: Date; endAt: Date }) => item.startAt < dayEnd && item.endAt > day;
      return {
        date: localDateKey(day),
        bookings: named.filter(onDay),
        maintenance: maintenance.filter(onDay),
      };
    });
    res.json({ room, start: localDateKey(monday), days });
  });

  return router;
}
