import { Router } from "express";
import { checkAvailability } from "../bookings/availability.ts";
import type { TimeRange } from "../bookings/overlap.ts";
import type { Repository } from "../bookings/repository.ts";
import { addDays, checkBookingTimes, localDateKey, parseLocalDate, startOfLocalDay } from "../bookings/rules.ts";
import { type Clock, fail, parseDateTime, parseEquipment, parseInteger, queryValue } from "../http.ts";
import { withUserNames } from "./rooms.ts";

export function scheduleRouter(repo: Repository, now: Clock = () => new Date()): Router {
  const router = Router();

  // GET /schedule/day?date=YYYY-MM-DD → every active room with its confirmed bookings and maintenance that day
  router.get("/day", async (req, res) => {
    const dateText = queryValue(req.query.date);
    const day = dateText === undefined ? startOfLocalDay(now()) : parseLocalDate(dateText);
    if (!day) {
      fail(res, 400, "date must be YYYY-MM-DD");
      return;
    }
    const dayEnd = addDays(day, 1);
    const [rooms, bookings, maintenance, users] = await Promise.all([
      repo.listRooms(),
      repo.listBookings({ status: "confirmed", from: day, to: dayEnd }),
      repo.listMaintenance({ from: day, to: dayEnd }),
      repo.listUsers(),
    ]);
    res.json({ date: localDateKey(day), rooms, bookings: withUserNames(bookings, users), maintenance });
  });

  return router;
}

export function availabilityRouter(repo: Repository, now: Clock = () => new Date()): Router {
  const router = Router();

  // GET /availability?startAt=&endAt=&attendees=4&equipment=video,whiteboard
  router.get("/", async (req, res) => {
    const start = parseDateTime(queryValue(req.query.startAt), "startAt");
    const end = parseDateTime(queryValue(req.query.endAt), "endAt");
    if (!start.ok) {
      fail(res, 400, start.error);
      return;
    }
    if (!end.ok) {
      fail(res, 400, end.error);
      return;
    }
    const problem = checkBookingTimes(start.value, end.value, now());
    if (problem) {
      fail(res, 400, problem);
      return;
    }
    const attendees = parseInteger(queryValue(req.query.attendees) ?? "1", "attendees", 1, 500);
    if (!attendees.ok) {
      fail(res, 400, attendees.error);
      return;
    }
    const equipment = parseEquipment(req.query.equipment);
    if (!equipment.ok) {
      fail(res, 400, equipment.error);
      return;
    }

    const day = startOfLocalDay(start.value);
    const from = addDays(day, -1);
    const to = addDays(day, 2);
    const [rooms, bookings, maintenance] = await Promise.all([
      repo.listRooms(),
      repo.listBookings({ status: "confirmed", from, to }),
      repo.listMaintenance({ from, to }),
    ]);
    const times = new Map(rooms.map((room) => [room.id, { bookings: [] as TimeRange[], maintenance: [] as TimeRange[] }]));
    for (const booking of bookings) times.get(booking.roomId)?.bookings.push(booking);
    for (const block of maintenance) times.get(block.roomId)?.maintenance.push(block);

    const results = checkAvailability(
      rooms,
      times,
      { startAt: start.value, endAt: end.value },
      { attendees: attendees.value, equipment: equipment.value },
    );
    res.json({
      startAt: start.value,
      endAt: end.value,
      attendees: attendees.value,
      equipment: equipment.value,
      available: results.filter((result) => result.free).map((result) => result.room),
      busy: results.filter((result) => !result.free),
    });
  });

  return router;
}
