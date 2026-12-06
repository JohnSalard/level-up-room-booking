import type { Pool } from "pg";
import type { Repository } from "./repository.ts";
import type { Booking, BookingFilter, BookingStatus, NewBooking, Room, User } from "./types.ts";

interface RoomRow {
  id: string;
  name: string;
  capacity: number;
  floor: number;
  has_projector: boolean;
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
}

const ROOM_COLUMNS = "id, name, capacity, floor, has_projector";
const BOOKING_COLUMNS = "id, room_id, user_id, title, attendees, start_at, end_at, status, created_at";

function toRoom(row: RoomRow): Room {
  return { id: row.id, name: row.name, capacity: row.capacity, floor: row.floor, hasProjector: row.has_projector };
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
  };
}

export class PgRepository implements Repository {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async listRooms(): Promise<Room[]> {
    const { rows } = await this.pool.query<RoomRow>(`SELECT ${ROOM_COLUMNS} FROM rooms ORDER BY name`);
    return rows.map(toRoom);
  }

  async findRoom(id: string): Promise<Room | undefined> {
    const { rows } = await this.pool.query<RoomRow>(`SELECT ${ROOM_COLUMNS} FROM rooms WHERE id = $1`, [id]);
    return rows[0] && toRoom(rows[0]);
  }

  async findUser(id: string): Promise<User | undefined> {
    const { rows } = await this.pool.query<User>("SELECT id, name, email FROM users WHERE id = $1", [id]);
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
      `INSERT INTO bookings (room_id, user_id, title, attendees, start_at, end_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${BOOKING_COLUMNS}`,
      [input.roomId, input.userId, input.title, input.attendees, input.startAt, input.endAt],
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
}
