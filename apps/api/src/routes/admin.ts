import { Router, type Response } from "express";
import { findClash } from "../bookings/availability.ts";
import { DuplicateRoomNameError, type Repository } from "../bookings/repository.ts";
import { addDays, startOfLocalDay } from "../bookings/rules.ts";
import { computeUsage } from "../bookings/stats.ts";
import type { NewRoom, RoomPatch } from "../bookings/types.ts";
import {
  type Clock,
  currentUser,
  fail,
  idParam,
  isUuid,
  parseDateTime,
  parseEquipment,
  parseInteger,
  parseText,
  queryValue,
  requireAdmin,
  requireUser,
} from "../http.ts";

const MAX_BLOCK_DAYS = 31;
const STATS_PERIODS = [7, 30, 90];

/** Reads the room fields present in `body`; `partial` allows any of them to be missing. */
function parseRoomFields(body: Record<string, unknown>, partial: boolean): { ok: true; value: RoomPatch } | { ok: false; error: string } {
  const value: RoomPatch = {};
  const has = (key: string) => key in body && body[key] !== undefined;
  const need = (key: string) => !partial || has(key);

  if (need("name")) {
    const name = parseText(body.name, "name", 60, { required: true });
    if (!name.ok) return name;
    value.name = name.value;
  }
  if (need("building")) {
    const building = parseText(body.building, "building", 60, { required: true });
    if (!building.ok) return building;
    value.building = building.value;
  }
  if (need("floor")) {
    const floor = parseInteger(body.floor, "floor", -5, 200);
    if (!floor.ok) return floor;
    value.floor = floor.value;
  }
  if (need("capacity")) {
    const capacity = parseInteger(body.capacity, "capacity", 1, 500);
    if (!capacity.ok) return capacity;
    value.capacity = capacity.value;
  }
  if (has("equipment") || !partial) {
    const equipment = parseEquipment(body.equipment ?? []);
    if (!equipment.ok) return equipment;
    value.equipment = equipment.value;
  }
  if (has("description") || !partial) {
    const description = parseText(body.description, "description", 500);
    if (!description.ok) return description;
    value.description = description.value;
  }
  if (has("isActive")) {
    if (typeof body.isActive !== "boolean") return { ok: false, error: "isActive must be true or false" };
    value.isActive = body.isActive;
  } else if (!partial) {
    value.isActive = true;
  }
  return { ok: true, value };
}

function duplicateName(res: Response, err: unknown): boolean {
  if (err instanceof DuplicateRoomNameError) {
    fail(res, 409, err.message);
    return true;
  }
  return false;
}

export function adminRouter(repo: Repository, now: Clock = () => new Date()): Router {
  const router = Router();
  router.use(requireUser(repo), requireAdmin);

  router.get("/rooms", async (_req, res) => {
    res.json(await repo.listRooms({ includeInactive: true }));
  });

  router.post("/rooms", async (req, res) => {
    const fields = parseRoomFields((req.body ?? {}) as Record<string, unknown>, false);
    if (!fields.ok) return fail(res, 400, fields.error);
    try {
      res.status(201).json(await repo.createRoom(fields.value as NewRoom));
    } catch (err) {
      if (!duplicateName(res, err)) throw err;
    }
  });

  router.patch("/rooms/:id", async (req, res) => {
    const id = idParam(req, res, "id", "Room");
    if (!id) return;
    const fields = parseRoomFields((req.body ?? {}) as Record<string, unknown>, true);
    if (!fields.ok) return fail(res, 400, fields.error);
    try {
      const room = await repo.updateRoom(id, fields.value);
      if (!room) return fail(res, 404, "Room not found");
      res.json(room);
    } catch (err) {
      if (!duplicateName(res, err)) throw err;
    }
  });

  // GET /admin/maintenance?roomId= → blocks that have not ended yet (and the last day)
  router.get("/maintenance", async (req, res) => {
    const roomId = queryValue(req.query.roomId);
    if (roomId !== undefined && !isUuid(roomId)) return fail(res, 404, "Room not found");
    res.json(await repo.listMaintenance({ roomId, from: addDays(now(), -1) }));
  });

  // POST /admin/maintenance { roomId, startAt, endAt, reason }: the room cannot be booked in that time
  router.post("/maintenance", async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if (!isUuid(body.roomId)) return fail(res, 400, "roomId is required");
    const start = parseDateTime(body.startAt, "startAt");
    if (!start.ok) return fail(res, 400, start.error);
    const end = parseDateTime(body.endAt, "endAt");
    if (!end.ok) return fail(res, 400, end.error);
    const reason = parseText(body.reason, "reason", 200, { required: true });
    if (!reason.ok) return fail(res, 400, reason.error);
    if (end.value <= start.value) return fail(res, 400, "endAt must be after startAt");
    if (end.value <= now()) return fail(res, 400, "The block must end in the future");
    if (end.value.getTime() - start.value.getTime() > MAX_BLOCK_DAYS * 24 * 60 * 60 * 1000) {
      return fail(res, 400, `A block can be at most ${MAX_BLOCK_DAYS} days long`);
    }
    const room = await repo.findRoom(body.roomId);
    if (!room) return fail(res, 404, "Room not found");

    const block = { startAt: start.value, endAt: end.value };
    const bookings = await repo.listBookings({
      roomId: room.id,
      status: "confirmed",
      from: addDays(block.startAt, -1),
      to: new Date(block.endAt.getTime() + 1),
    });
    const clashes = bookings.filter((booking) => findClash(block, [booking]));
    if (clashes.length > 0) {
      return fail(res, 409, `${clashes.length} confirmed booking(s) use ${room.name} in that time. Ask the owners to move them first.`, {
        code: "BOOKINGS_IN_THE_WAY",
        bookingIds: clashes.map((booking) => booking.id),
      });
    }
    res.status(201).json(
      await repo.createMaintenance({ roomId: room.id, ...block, reason: reason.value, createdBy: currentUser(res).id }),
    );
  });

  router.delete("/maintenance/:id", async (req, res) => {
    const id = idParam(req, res, "id", "Maintenance block");
    if (!id) return;
    if (!(await repo.deleteMaintenance(id))) return fail(res, 404, "Maintenance block not found");
    res.status(204).end();
  });

  // GET /admin/stats?days=7 → usage of every room over the last N days (today included)
  router.get("/stats", async (req, res) => {
    const days = Number(queryValue(req.query.days) ?? 7);
    if (!STATS_PERIODS.includes(days)) return fail(res, 400, `days must be one of ${STATS_PERIODS.join(", ")}`);
    const current = now();
    const to = addDays(startOfLocalDay(current), 1);
    const from = addDays(to, -days);
    const [rooms, bookings] = await Promise.all([
      repo.listRooms({ includeInactive: true }),
      repo.listBookings({ from, to }),
    ]);
    res.json({ days, ...computeUsage(rooms, bookings, from, to, current) });
  });

  // GET /admin/audit?limit=50&bookingId= → newest first, with names
  router.get("/audit", async (req, res) => {
    const limit = parseInteger(queryValue(req.query.limit) ?? "50", "limit", 1, 200);
    if (!limit.ok) return fail(res, 400, limit.error);
    const bookingId = queryValue(req.query.bookingId);
    if (bookingId !== undefined && !isUuid(bookingId)) return fail(res, 404, "Booking not found");
    const [entries, users, rooms] = await Promise.all([
      repo.listAudit({ limit: limit.value, bookingId }),
      repo.listUsers(),
      repo.listRooms({ includeInactive: true }),
    ]);
    const userNames = new Map(users.map((user) => [user.id, user.name]));
    const roomNames = new Map(rooms.map((room) => [room.id, room.name]));
    res.json(
      entries.map((entry) => ({
        ...entry,
        actorName: entry.actorId ? (userNames.get(entry.actorId) ?? "Unknown") : "System",
        roomName: roomNames.get(entry.roomId) ?? "Unknown room",
      })),
    );
  });

  return router;
}
