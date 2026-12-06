import { randomUUID } from "node:crypto";
import { Router } from "express";
import { recordAudit } from "../bookings/audit.ts";
import { findClash } from "../bookings/availability.ts";
import { describeChanges, describeSlot } from "../bookings/describe.ts";
import { bookingToIcs, icsFileName } from "../bookings/exports.ts";
import type { Repository } from "../bookings/repository.ts";
import { overlaps, type TimeRange } from "../bookings/overlap.ts";
import { expandOccurrences, isRepeat } from "../bookings/recurrence.ts";
import {
  CHECK_IN_MINUTES,
  MAX_OCCURRENCES,
  addDays,
  checkBookingTimes,
  checkInState,
  localTimeKey,
} from "../bookings/rules.ts";
import type { Booking, BookingPatch } from "../bookings/types.ts";
import { offerFreedSlot } from "../bookings/waitlist.ts";
import {
  type Clock,
  currentUser,
  fail,
  idParam,
  isUuid,
  parseDateTime,
  parseInteger,
  parseText,
  requireUser,
} from "../http.ts";

/** confirmed bookings and maintenance of a room that could clash with `range` */
async function roomTimesAround(repo: Repository, roomId: string, range: TimeRange, ignoreBookingId?: string) {
  const [bookings, maintenance] = await Promise.all([
    repo.listBookings({ roomId, status: "confirmed", from: addDays(range.startAt, -1), to: new Date(range.endAt.getTime() + 1) }),
    repo.listMaintenance({ roomId, from: new Date(range.startAt.getTime() - 1), to: new Date(range.endAt.getTime() + 1) }),
  ]);
  return { bookings: bookings.filter((b) => b.id !== ignoreBookingId), maintenance };
}

export function bookingsRouter(repo: Repository, now: Clock = () => new Date()): Router {
  const router = Router();

  // GET /bookings?userId=…&roomId=…&date=YYYY-MM-DD
  router.get("/", async (req, res) => {
    const { userId, roomId, date } = req.query as { userId?: string; roomId?: string; date?: string };

    let from: Date | undefined;
    let to: Date | undefined;
    if (date) {
      from = new Date(date);
      to = new Date(from.getTime() + 24 * 60 * 60 * 1000);
    }

    const bookings = await repo.listBookings({ userId, roomId, from, to, status: "confirmed" });
    res.json(bookings);
  });

  router.post("/", async (req, res) => {
    const userId = req.header("x-user-id");
    if (!userId) {
      res.status(401).json({ error: "Missing x-user-id header" });
      return;
    }
    const user = await repo.findUser(userId);
    if (!user) {
      res.status(401).json({ error: "Unknown user" });
      return;
    }

    const { roomId, title, startAt, endAt } = req.body ?? {};
    const attendees = Number(req.body?.attendees ?? 1);
    if (!roomId || !title || !startAt || !endAt) {
      res.status(400).json({ error: "roomId, title, startAt and endAt are required" });
      return;
    }
    const notes = parseText(req.body?.notes, "notes", 1000);
    if (!notes.ok) {
      res.status(400).json({ error: notes.error });
      return;
    }

    const start = new Date(startAt);
    const end = new Date(endAt);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      res.status(400).json({ error: "startAt and endAt must be ISO 8601 dates" });
      return;
    }
    if (end <= start) {
      res.status(400).json({ error: "endAt must be after startAt" });
      return;
    }
    if (start.getTime() < Date.now()) {
      res.status(400).json({ error: "Cannot book a room in the past" });
      return;
    }

    // office hours
    if (start.getHours() < 8 || end.getHours() > 18 || (end.getHours() === 18 && end.getMinutes() > 0)) {
      res.status(400).json({ error: "Rooms can only be booked between 08:00 and 18:00" });
      return;
    }
    if (start.getMinutes() % 15 !== 0 || end.getMinutes() % 15 !== 0) {
      res.status(400).json({ error: "Bookings must start and end on a quarter hour" });
      return;
    }
    // facilities asked for a 3 hour limit (was 4)
    if (end.getTime() - start.getTime() > 3 * 60 * 60 * 1000) {
      res.status(400).json({ error: "A booking can be at most 3 hours long" });
      return;
    }

    const room = await repo.findRoom(roomId);
    if (!room) {
      res.status(404).send("Room not found");
      return;
    }
    if (!room.isActive) {
      res.status(409).json({ error: `${room.name} is closed for booking` });
      return;
    }
    if (attendees > room.capacity) {
      res.status(400).json({ message: `${room.name} fits at most ${room.capacity} people` });
      return;
    }

    const roomBookings = await repo.listBookings({ roomId, status: "confirmed" });
    const conflict = roomBookings.find((b) => overlaps(b, { startAt: start, endAt: end }));
    if (conflict) {
      res.status(409).json({
        code: "BOOKING_CONFLICT",
        message: `${room.name} is already booked at that time`,
        conflictingBookingId: conflict.id,
      });
      return;
    }
    const maintenance = await repo.listMaintenance({
      roomId,
      from: new Date(start.getTime() - 1),
      to: new Date(end.getTime() + 1),
    });
    const closed = maintenance.find((block) => overlaps(block, { startAt: start, endAt: end }));
    if (closed) {
      res.status(409).json({ code: "ROOM_MAINTENANCE", message: `${room.name} is closed for maintenance at that time` });
      return;
    }

    const booking = await repo.createBooking({
      roomId,
      userId,
      title,
      attendees,
      startAt: start,
      endAt: end,
      notes: notes.value,
    });
    console.log("booking created " + booking.id + " room=" + room.name + " user=" + user.email);
    await recordAudit(repo, booking, user.id, "created", `Booked ${room.name} for ${describeSlot(booking)}`);
    res.status(201).json(booking);
  });

  router.post("/:id/cancel", async (req, res) => {
    const userId = req.header("x-user-id");
    const booking = await repo.findBooking(req.params.id);
    if (!booking) {
      res.status(404).send("Booking not found");
      return;
    }
    if (booking.userId !== userId) {
      res.status(403).json({ message: "You can only cancel your own bookings" });
      return;
    }
    if (booking.status === "cancelled") {
      res.status(409).json({ error: "Booking is already cancelled" });
      return;
    }
    if (booking.startAt.getTime() < Date.now()) {
      res.status(400).json({ error: "Cannot cancel a booking that has already started" });
      return;
    }

    const updated = await repo.setBookingStatus(booking.id, "cancelled");
    console.log("booking cancelled " + booking.id);
    if (updated) {
      await recordAudit(repo, updated, booking.userId, "cancelled", `Cancelled ${describeSlot(booking)}`);
      await offerFreedSlot(repo, booking.roomId, booking, now());
    }
    res.json(updated);
  });

  // GET /bookings/:id: the owner or an admin
  router.get("/:id", requireUser(repo), async (req, res) => {
    const id = idParam(req, res, "id", "Booking");
    if (!id) return;
    const user = currentUser(res);
    const booking = await repo.findBooking(id);
    if (!booking) {
      fail(res, 404, "Booking not found");
      return;
    }
    if (booking.userId !== user.id && user.role !== "admin") {
      fail(res, 403, "You can only see your own bookings");
      return;
    }
    res.json(booking);
  });

  // PATCH /bookings/:id: change title, attendees, notes, room or time of your own upcoming booking
  router.patch("/:id", requireUser(repo), async (req, res) => {
    const id = idParam(req, res, "id", "Booking");
    if (!id) return;
    const user = currentUser(res);
    const booking = await repo.findBooking(id);
    if (!booking) {
      fail(res, 404, "Booking not found");
      return;
    }
    if (booking.userId !== user.id) {
      fail(res, 403, "You can only change your own bookings");
      return;
    }
    if (booking.status !== "confirmed") {
      fail(res, 409, `This booking is ${booking.status} and can no longer be changed`);
      return;
    }
    const current = now();
    if (booking.startAt.getTime() < current.getTime()) {
      fail(res, 400, "Cannot change a booking that has already started");
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const patch: BookingPatch = {};
    if ("title" in body) {
      const title = parseText(body.title, "title", 120, { required: true });
      if (!title.ok) return fail(res, 400, title.error);
      patch.title = title.value;
    }
    if ("notes" in body) {
      const notes = parseText(body.notes, "notes", 1000);
      if (!notes.ok) return fail(res, 400, notes.error);
      patch.notes = notes.value;
    }
    if ("attendees" in body) {
      const attendees = parseInteger(body.attendees, "attendees", 1, 500);
      if (!attendees.ok) return fail(res, 400, attendees.error);
      patch.attendees = attendees.value;
    }
    if ("roomId" in body) {
      if (!isUuid(body.roomId)) return fail(res, 400, "roomId must be a room id");
      patch.roomId = body.roomId;
    }
    if ("startAt" in body || "endAt" in body) {
      const start = parseDateTime(body.startAt, "startAt");
      if (!start.ok) return fail(res, 400, start.error);
      const end = parseDateTime(body.endAt, "endAt");
      if (!end.ok) return fail(res, 400, end.error);
      patch.startAt = start.value;
      patch.endAt = end.value;
    }

    const next = { ...booking, ...patch };
    const problem = checkBookingTimes(next.startAt, next.endAt, current);
    if (problem) return fail(res, 400, problem);
    const room = await repo.findRoom(next.roomId);
    if (!room) return fail(res, 404, "Room not found");
    if (!room.isActive) return fail(res, 409, `${room.name} is closed for booking`);
    if (next.attendees > room.capacity) return fail(res, 400, `${room.name} fits at most ${room.capacity} people`);

    const times = await roomTimesAround(repo, next.roomId, next, booking.id);
    const blocked = findClash(next, times.maintenance);
    if (blocked) {
      return fail(res, 409, `${room.name} is closed for maintenance at that time`, { code: "ROOM_MAINTENANCE" });
    }
    const conflict = findClash(next, times.bookings);
    if (conflict) {
      return fail(res, 409, `${room.name} is already booked at that time`, {
        code: "BOOKING_CONFLICT",
        conflictingBookingId: conflict.id,
      });
    }

    const updated = await repo.updateBooking(booking.id, patch, current);
    if (!updated) return fail(res, 404, "Booking not found");
    const rooms = new Map((await repo.listRooms({ includeInactive: true })).map((r) => [r.id, r.name]));
    await recordAudit(repo, updated, user.id, "updated", describeChanges(booking, updated, (rid) => rooms.get(rid) ?? "?"));
    const moved =
      updated.roomId !== booking.roomId ||
      updated.startAt.getTime() !== booking.startAt.getTime() ||
      updated.endAt.getTime() !== booking.endAt.getTime();
    if (moved) await offerFreedSlot(repo, booking.roomId, booking, current);
    res.json(updated);
  });

  // POST /bookings/:id/check-in: from 15 minutes before the start until 15 minutes after it
  router.post("/:id/check-in", requireUser(repo), async (req, res) => {
    const id = idParam(req, res, "id", "Booking");
    if (!id) return;
    const user = currentUser(res);
    const booking = await repo.findBooking(id);
    if (!booking) return fail(res, 404, "Booking not found");
    if (booking.userId !== user.id) return fail(res, 403, "You can only check in to your own bookings");
    if (booking.status !== "confirmed") return fail(res, 409, `This booking is ${booking.status}`);
    if (booking.checkedInAt) return fail(res, 409, "You already checked in");

    const current = now();
    const state = checkInState(booking.startAt, current);
    if (state === "too-early") {
      const opensAt = new Date(booking.startAt.getTime() - CHECK_IN_MINUTES * 60 * 1000);
      return fail(res, 409, `Check-in opens at ${localTimeKey(opensAt)}`);
    }
    if (state === "closed") return fail(res, 409, "Check-in has closed for this booking");

    const updated = await repo.checkInBooking(booking.id, current);
    if (!updated) return fail(res, 409, "This booking can no longer be checked in");
    await recordAudit(repo, updated, user.id, "checked_in", `Checked in at ${localTimeKey(current)}`);
    res.json(updated);
  });

  // GET /bookings/:id/ics: calendar file for the owner or an admin
  router.get("/:id/ics", requireUser(repo), async (req, res) => {
    const id = idParam(req, res, "id", "Booking");
    if (!id) return;
    const user = currentUser(res);
    const booking = await repo.findBooking(id);
    if (!booking) return fail(res, 404, "Booking not found");
    if (booking.userId !== user.id && user.role !== "admin") {
      return fail(res, 403, "You can only export your own bookings");
    }
    const [room, organizer] = await Promise.all([repo.findRoom(booking.roomId), repo.findUser(booking.userId)]);
    if (!room) return fail(res, 404, "Room not found");
    res
      .type("text/calendar; charset=utf-8")
      .set("content-disposition", `attachment; filename="${icsFileName(booking)}"`)
      .send(bookingToIcs(booking, room, organizer, now()));
  });

  // POST /bookings/series: the same slot daily or weekly; books every free date and reports the rest
  router.post("/series", requireUser(repo), async (req, res) => {
    const user = currentUser(res);
    const body = (req.body ?? {}) as Record<string, unknown>;
    if (!isUuid(body.roomId)) return fail(res, 400, "roomId is required");
    const title = parseText(body.title, "title", 120, { required: true });
    if (!title.ok) return fail(res, 400, title.error);
    const notes = parseText(body.notes, "notes", 1000);
    if (!notes.ok) return fail(res, 400, notes.error);
    const attendees = parseInteger(body.attendees ?? 1, "attendees", 1, 500);
    if (!attendees.ok) return fail(res, 400, attendees.error);
    const start = parseDateTime(body.startAt, "startAt");
    if (!start.ok) return fail(res, 400, start.error);
    const end = parseDateTime(body.endAt, "endAt");
    if (!end.ok) return fail(res, 400, end.error);
    if (!isRepeat(body.repeat)) return fail(res, 400, "repeat must be daily or weekly");
    const count = parseInteger(body.count, "count", 2, MAX_OCCURRENCES);
    if (!count.ok) return fail(res, 400, count.error);
    const dryRun = body.dryRun === true;

    const current = now();
    const problem = checkBookingTimes(start.value, end.value, current);
    if (problem) return fail(res, 400, problem);
    const room = await repo.findRoom(body.roomId);
    if (!room) return fail(res, 404, "Room not found");
    if (!room.isActive) return fail(res, 409, `${room.name} is closed for booking`);
    if (attendees.value > room.capacity) return fail(res, 400, `${room.name} fits at most ${room.capacity} people`);

    const occurrences = expandOccurrences({ startAt: start.value, endAt: end.value }, body.repeat, count.value);
    const span = { startAt: occurrences[0].startAt, endAt: occurrences[occurrences.length - 1].endAt };
    const times = await roomTimesAround(repo, room.id, span);
    const taken: TimeRange[] = [...times.bookings];
    const seriesId = randomUUID();
    const report: {
      startAt: Date;
      endAt: Date;
      status: "booked" | "free" | "conflict" | "invalid";
      reason?: string;
      bookingId?: string;
    }[] = [];

    for (const [index, occurrence] of occurrences.entries()) {
      const invalid = checkBookingTimes(occurrence.startAt, occurrence.endAt, current);
      const blocked = findClash(occurrence, times.maintenance);
      const clash = findClash(occurrence, taken);
      if (invalid) {
        report.push({ ...occurrence, status: "invalid", reason: invalid });
      } else if (blocked) {
        report.push({ ...occurrence, status: "conflict", reason: `Closed for maintenance (${blocked.reason})` });
      } else if (clash) {
        report.push({ ...occurrence, status: "conflict", reason: `Already booked ${describeSlot(clash)}` });
      } else if (dryRun) {
        report.push({ ...occurrence, status: "free" });
      } else {
        const booking: Booking = await repo.createBooking({
          roomId: room.id,
          userId: user.id,
          title: title.value,
          attendees: attendees.value,
          startAt: occurrence.startAt,
          endAt: occurrence.endAt,
          notes: notes.value,
          seriesId,
        });
        taken.push(booking);
        await recordAudit(
          repo,
          booking,
          user.id,
          "created",
          `Booked ${room.name} for ${describeSlot(booking)} (${index + 1} of ${occurrences.length}, ${body.repeat})`,
        );
        report.push({ ...occurrence, status: "booked", bookingId: booking.id });
      }
    }

    const created = report.filter((item) => item.status === "booked").length;
    if (!dryRun && created === 0) {
      return fail(res, 409, "None of the dates could be booked", { occurrences: report });
    }
    res.status(dryRun ? 200 : 201).json({ seriesId: created > 0 ? seriesId : null, created, occurrences: report });
  });

  return router;
}
