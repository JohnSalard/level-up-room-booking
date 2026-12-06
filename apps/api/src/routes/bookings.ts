import { Router } from "express";
import type { Repository } from "../bookings/repository.ts";
import { overlaps } from "../bookings/overlap.ts";

export function bookingsRouter(repo: Repository): Router {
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

    const booking = await repo.createBooking({ roomId, userId, title, attendees, startAt: start, endAt: end });
    console.log("booking created " + booking.id + " room=" + room.name + " user=" + user.email);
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
    res.json(updated);
  });

  return router;
}
