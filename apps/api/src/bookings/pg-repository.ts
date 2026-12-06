import type { Pool } from "pg";
import { DuplicateRoomNameError, type Repository } from "./repository.ts";
import type {
  AuditAction,
  AuditEntry,
  AuditFilter,
  Booking,
  BookingFilter,
  BookingPatch,
  BookingStatus,
  Equipment,
  MaintenanceBlock,
  MaintenanceFilter,
  NewAuditEntry,
  NewBooking,
  NewMaintenanceBlock,
  NewNotification,
  NewRoom,
  NewWaitlistEntry,
  Notification,
  NotificationKind,
  Role,
  Room,
  RoomListOptions,
  RoomPatch,
  User,
  WaitlistEntry,
  WaitlistFilter,
  WaitlistStatus,
} from "./types.ts";

interface RoomRow {
  id: string;
  name: string;
  capacity: number;
  floor: number;
  has_projector: boolean;
  building: string;
  equipment: Equipment[];
  description: string;
  is_active: boolean;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  department: string;
}

interface BookingRow {
  id: string;
  room_id: string;
  user_id: string;
  title: string;
  attendees: number;
  start_at: Date;
  end_at: Date;
  status: BookingStatus;
  created_at: Date;
  notes: string;
  series_id: string | null;
  checked_in_at: Date | null;
  released_at: Date | null;
  updated_at: Date | null;
}

interface MaintenanceRow {
  id: string;
  room_id: string;
  start_at: Date;
  end_at: Date;
  reason: string;
  created_by: string;
  created_at: Date;
}

interface WaitlistRow {
  id: string;
  room_id: string;
  user_id: string;
  start_at: Date;
  end_at: Date;
  status: WaitlistStatus;
  created_at: Date;
  notified_at: Date | null;
}

interface NotificationRow {
  id: string;
  user_id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string | null;
  created_at: Date;
  read_at: Date | null;
}

interface AuditRow {
  id: string;
  booking_id: string;
  room_id: string;
  booking_title: string;
  actor_id: string | null;
  action: AuditAction;
  summary: string;
  created_at: Date;
}

const ROOM_COLUMNS = "id, name, capacity, floor, has_projector, building, equipment, description, is_active";
const USER_COLUMNS = "id, name, email, role, department";
const BOOKING_COLUMNS =
  "id, room_id, user_id, title, attendees, start_at, end_at, status, created_at, notes, series_id, checked_in_at, released_at, updated_at";
const MAINTENANCE_COLUMNS = "id, room_id, start_at, end_at, reason, created_by, created_at";
const WAITLIST_COLUMNS = "id, room_id, user_id, start_at, end_at, status, created_at, notified_at";
const NOTIFICATION_COLUMNS = "id, user_id, kind, title, body, link, created_at, read_at";
const AUDIT_COLUMNS = "id, booking_id, room_id, booking_title, actor_id, action, summary, created_at";

function toRoom(row: RoomRow): Room {
  return {
    id: row.id,
    name: row.name,
    capacity: row.capacity,
    floor: row.floor,
    hasProjector: row.has_projector,
    building: row.building,
    equipment: row.equipment,
    description: row.description,
    isActive: row.is_active,
  };
}

function toBooking(row: BookingRow): Booking {
  return {
    id: row.id,
    roomId: row.room_id,
    userId: row.user_id,
    title: row.title,
    attendees: row.attendees,
    startAt: row.start_at,
    endAt: row.end_at,
    status: row.status,
    createdAt: row.created_at,
    notes: row.notes,
    seriesId: row.series_id,
    checkedInAt: row.checked_in_at,
    releasedAt: row.released_at,
    updatedAt: row.updated_at,
  };
}

function toMaintenance(row: MaintenanceRow): MaintenanceBlock {
  return {
    id: row.id,
    roomId: row.room_id,
    startAt: row.start_at,
    endAt: row.end_at,
    reason: row.reason,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

function toWaitlist(row: WaitlistRow): WaitlistEntry {
  return {
    id: row.id,
    roomId: row.room_id,
    userId: row.user_id,
    startAt: row.start_at,
    endAt: row.end_at,
    status: row.status,
    createdAt: row.created_at,
    notifiedAt: row.notified_at,
  };
}

function toNotification(row: NotificationRow): Notification {
  return {
    id: row.id,
    userId: row.user_id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    link: row.link,
    createdAt: row.created_at,
    readAt: row.read_at,
  };
}

function toAudit(row: AuditRow): AuditEntry {
  return {
    id: row.id,
    bookingId: row.booking_id,
    roomId: row.room_id,
    bookingTitle: row.booking_title,
    actorId: row.actor_id,
    action: row.action,
    summary: row.summary,
    createdAt: row.created_at,
  };
}

function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "23505";
}

export class PgRepository implements Repository {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async listRooms(options: RoomListOptions = {}): Promise<Room[]> {
    const { rows } = await this.pool.query<RoomRow>(
      `SELECT ${ROOM_COLUMNS} FROM rooms WHERE is_active OR $1 ORDER BY name`,
      [options.includeInactive === true],
    );
    return rows.map(toRoom);
  }

  async findRoom(id: string): Promise<Room | undefined> {
    const { rows } = await this.pool.query<RoomRow>(`SELECT ${ROOM_COLUMNS} FROM rooms WHERE id = $1`, [id]);
    return rows[0] && toRoom(rows[0]);
  }

  async createRoom(input: NewRoom): Promise<Room> {
    try {
      const { rows } = await this.pool.query<RoomRow>(
        `INSERT INTO rooms (name, capacity, floor, has_projector, building, equipment, description, is_active)
         VALUES ($1, $2, $3, 'projector' = ANY($5::text[]), $4, $5, $6, $7)
         RETURNING ${ROOM_COLUMNS}`,
        [input.name, input.capacity, input.floor, input.building, input.equipment, input.description, input.isActive],
      );
      return toRoom(rows[0]);
    } catch (err) {
      if (isUniqueViolation(err)) throw new DuplicateRoomNameError(input.name);
      throw err;
    }
  }

  async updateRoom(id: string, patch: RoomPatch): Promise<Room | undefined> {
    try {
      const { rows } = await this.pool.query<RoomRow>(
        `UPDATE rooms SET
           name = COALESCE($2::text, name),
           capacity = COALESCE($3::int, capacity),
           floor = COALESCE($4::int, floor),
           building = COALESCE($5::text, building),
           equipment = COALESCE($6::text[], equipment),
           has_projector = COALESCE('projector' = ANY($6::text[]), has_projector),
           description = COALESCE($7::text, description),
           is_active = COALESCE($8::boolean, is_active)
         WHERE id = $1
         RETURNING ${ROOM_COLUMNS}`,
        [
          id,
          patch.name ?? null,
          patch.capacity ?? null,
          patch.floor ?? null,
          patch.building ?? null,
          patch.equipment ?? null,
          patch.description ?? null,
          patch.isActive ?? null,
        ],
      );
      return rows[0] && toRoom(rows[0]);
    } catch (err) {
      if (isUniqueViolation(err)) throw new DuplicateRoomNameError(patch.name ?? "");
      throw err;
    }
  }

  async listUsers(): Promise<User[]> {
    const { rows } = await this.pool.query<UserRow>(`SELECT ${USER_COLUMNS} FROM users ORDER BY name`);
    return rows;
  }

  async findUser(id: string): Promise<User | undefined> {
    const { rows } = await this.pool.query<User>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
    return rows[0];
  }

  async listBookings(filter: BookingFilter = {}): Promise<Booking[]> {
    const where: string[] = [];
    const params: unknown[] = [];
    const add = (sql: string, value: unknown) => {
      params.push(value);
      where.push(sql.replace("?", `$${params.length}`));
    };
    if (filter.userId) add("user_id = ?", filter.userId);
    if (filter.roomId) add("room_id = ?", filter.roomId);
    if (filter.status) add("status = ?", filter.status);
    if (filter.from) add("start_at >= ?", filter.from);
    if (filter.to) add("start_at < ?", filter.to);

    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    const { rows } = await this.pool.query<BookingRow>(
      `SELECT ${BOOKING_COLUMNS} FROM bookings ${whereSql} ORDER BY start_at`,
      params,
    );
    return rows.map(toBooking);
  }

  async findBooking(id: string): Promise<Booking | undefined> {
    const { rows } = await this.pool.query<BookingRow>(`SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = $1`, [id]);
    return rows[0] && toBooking(rows[0]);
  }

  async createBooking(input: NewBooking): Promise<Booking> {
    const { rows } = await this.pool.query<BookingRow>(
      `INSERT INTO bookings (room_id, user_id, title, attendees, start_at, end_at, notes, series_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING ${BOOKING_COLUMNS}`,
      [
        input.roomId,
        input.userId,
        input.title,
        input.attendees,
        input.startAt,
        input.endAt,
        input.notes ?? "",
        input.seriesId ?? null,
      ],
    );
    return toBooking(rows[0]);
  }

  async setBookingStatus(id: string, status: BookingStatus): Promise<Booking | undefined> {
    const { rows } = await this.pool.query<BookingRow>(
      `UPDATE bookings SET status = $2 WHERE id = $1 RETURNING ${BOOKING_COLUMNS}`,
      [id, status],
    );
    return rows[0] && toBooking(rows[0]);
  }

  async updateBooking(id: string, patch: BookingPatch, at: Date): Promise<Booking | undefined> {
    // a booking that moves to another room or start time needs a new check-in
    const { rows } = await this.pool.query<BookingRow>(
      `UPDATE bookings SET
         room_id = COALESCE($2::uuid, room_id),
         title = COALESCE($3::text, title),
         attendees = COALESCE($4::int, attendees),
         notes = COALESCE($5::text, notes),
         start_at = COALESCE($6::timestamptz, start_at),
         end_at = COALESCE($7::timestamptz, end_at),
         checked_in_at = CASE
           WHEN COALESCE($2::uuid, room_id) <> room_id OR COALESCE($6::timestamptz, start_at) <> start_at THEN NULL
           ELSE checked_in_at
         END,
         updated_at = $8
       WHERE id = $1
       RETURNING ${BOOKING_COLUMNS}`,
      [
        id,
        patch.roomId ?? null,
        patch.title ?? null,
        patch.attendees ?? null,
        patch.notes ?? null,
        patch.startAt ?? null,
        patch.endAt ?? null,
        at,
      ],
    );
    return rows[0] && toBooking(rows[0]);
  }

  async checkInBooking(id: string, at: Date): Promise<Booking | undefined> {
    const { rows } = await this.pool.query<BookingRow>(
      `UPDATE bookings SET checked_in_at = $2
       WHERE id = $1 AND status = 'confirmed' AND checked_in_at IS NULL
       RETURNING ${BOOKING_COLUMNS}`,
      [id, at],
    );
    return rows[0] && toBooking(rows[0]);
  }

  async releaseNoShows(startedBefore: Date, at: Date): Promise<Booking[]> {
    const { rows } = await this.pool.query<BookingRow>(
      `UPDATE bookings SET status = 'released', released_at = $2
       WHERE status = 'confirmed' AND checked_in_at IS NULL AND start_at < $1
       RETURNING ${BOOKING_COLUMNS}`,
      [startedBefore, at],
    );
    return rows.map(toBooking).sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  }

  async listMaintenance(filter: MaintenanceFilter = {}): Promise<MaintenanceBlock[]> {
    const { rows } = await this.pool.query<MaintenanceRow>(
      `SELECT ${MAINTENANCE_COLUMNS} FROM maintenance_blocks
       WHERE ($1::uuid IS NULL OR room_id = $1)
         AND ($2::timestamptz IS NULL OR end_at > $2)
         AND ($3::timestamptz IS NULL OR start_at < $3)
       ORDER BY start_at`,
      [filter.roomId ?? null, filter.from ?? null, filter.to ?? null],
    );
    return rows.map(toMaintenance);
  }

  async createMaintenance(input: NewMaintenanceBlock): Promise<MaintenanceBlock> {
    const { rows } = await this.pool.query<MaintenanceRow>(
      `INSERT INTO maintenance_blocks (room_id, start_at, end_at, reason, created_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${MAINTENANCE_COLUMNS}`,
      [input.roomId, input.startAt, input.endAt, input.reason, input.createdBy],
    );
    return toMaintenance(rows[0]);
  }

  async deleteMaintenance(id: string): Promise<boolean> {
    const { rowCount } = await this.pool.query("DELETE FROM maintenance_blocks WHERE id = $1", [id]);
    return (rowCount ?? 0) > 0;
  }

  async listFavouriteRoomIds(userId: string): Promise<string[]> {
    const { rows } = await this.pool.query<{ room_id: string }>(
      "SELECT room_id FROM favourite_rooms WHERE user_id = $1 ORDER BY created_at",
      [userId],
    );
    return rows.map((row) => row.room_id);
  }

  async addFavourite(userId: string, roomId: string): Promise<void> {
    await this.pool.query(
      "INSERT INTO favourite_rooms (user_id, room_id) VALUES ($1, $2) ON CONFLICT (user_id, room_id) DO NOTHING",
      [userId, roomId],
    );
  }

  async removeFavourite(userId: string, roomId: string): Promise<void> {
    await this.pool.query("DELETE FROM favourite_rooms WHERE user_id = $1 AND room_id = $2", [userId, roomId]);
  }

  async listWaitlist(filter: WaitlistFilter = {}): Promise<WaitlistEntry[]> {
    const { rows } = await this.pool.query<WaitlistRow>(
      `SELECT ${WAITLIST_COLUMNS} FROM waitlist_entries
       WHERE ($1::uuid IS NULL OR user_id = $1)
         AND ($2::uuid IS NULL OR room_id = $2)
         AND ($3::text IS NULL OR status = $3)
       ORDER BY created_at`,
      [filter.userId ?? null, filter.roomId ?? null, filter.status ?? null],
    );
    return rows.map(toWaitlist);
  }

  async findWaitlistEntry(id: string): Promise<WaitlistEntry | undefined> {
    const { rows } = await this.pool.query<WaitlistRow>(
      `SELECT ${WAITLIST_COLUMNS} FROM waitlist_entries WHERE id = $1`,
      [id],
    );
    return rows[0] && toWaitlist(rows[0]);
  }

  async createWaitlistEntry(input: NewWaitlistEntry): Promise<WaitlistEntry> {
    const { rows } = await this.pool.query<WaitlistRow>(
      `INSERT INTO waitlist_entries (room_id, user_id, start_at, end_at)
       VALUES ($1, $2, $3, $4)
       RETURNING ${WAITLIST_COLUMNS}`,
      [input.roomId, input.userId, input.startAt, input.endAt],
    );
    return toWaitlist(rows[0]);
  }

  async setWaitlistStatus(id: string, status: WaitlistStatus, at: Date): Promise<WaitlistEntry | undefined> {
    const { rows } = await this.pool.query<WaitlistRow>(
      `UPDATE waitlist_entries
       SET status = $2, notified_at = CASE WHEN $2 = 'notified' THEN $3 ELSE notified_at END
       WHERE id = $1
       RETURNING ${WAITLIST_COLUMNS}`,
      [id, status, at],
    );
    return rows[0] && toWaitlist(rows[0]);
  }

  async listNotifications(userId: string, limit: number): Promise<Notification[]> {
    const { rows } = await this.pool.query<NotificationRow>(
      `SELECT ${NOTIFICATION_COLUMNS} FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [userId, limit],
    );
    return rows.map(toNotification);
  }

  async countUnreadNotifications(userId: string): Promise<number> {
    const { rows } = await this.pool.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM notifications WHERE user_id = $1 AND read_at IS NULL",
      [userId],
    );
    return rows[0]?.count ?? 0;
  }

  async createNotification(input: NewNotification): Promise<Notification> {
    const { rows } = await this.pool.query<NotificationRow>(
      `INSERT INTO notifications (user_id, kind, title, body, link)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${NOTIFICATION_COLUMNS}`,
      [input.userId, input.kind, input.title, input.body, input.link],
    );
    return toNotification(rows[0]);
  }

  async markNotificationRead(userId: string, id: string, at: Date): Promise<Notification | undefined> {
    const { rows } = await this.pool.query<NotificationRow>(
      `UPDATE notifications SET read_at = COALESCE(read_at, $3)
       WHERE id = $1 AND user_id = $2
       RETURNING ${NOTIFICATION_COLUMNS}`,
      [id, userId, at],
    );
    return rows[0] && toNotification(rows[0]);
  }

  async markAllNotificationsRead(userId: string, at: Date): Promise<number> {
    const { rowCount } = await this.pool.query(
      "UPDATE notifications SET read_at = $2 WHERE user_id = $1 AND read_at IS NULL",
      [userId, at],
    );
    return rowCount ?? 0;
  }

  async addAudit(entry: NewAuditEntry): Promise<AuditEntry> {
    const { rows } = await this.pool.query<AuditRow>(
      `INSERT INTO booking_audit_log (booking_id, room_id, booking_title, actor_id, action, summary)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${AUDIT_COLUMNS}`,
      [entry.bookingId, entry.roomId, entry.bookingTitle, entry.actorId, entry.action, entry.summary],
    );
    return toAudit(rows[0]);
  }

  async listAudit(filter: AuditFilter): Promise<AuditEntry[]> {
    const { rows } = await this.pool.query<AuditRow>(
      `SELECT ${AUDIT_COLUMNS} FROM booking_audit_log
       WHERE ($1::uuid IS NULL OR booking_id = $1)
       ORDER BY created_at DESC
       LIMIT $2`,
      [filter.bookingId ?? null, filter.limit],
    );
    return rows.map(toAudit);
  }
}
