import { DEMO_ROOMS, DEMO_USERS } from "../../apps/api/src/bookings/in-memory-repository.ts";
import { PgRepository } from "../../apps/api/src/bookings/pg-repository.ts";
import { createPool } from "../../apps/api/src/db/pool.ts";

// Child tables first. The schema comes from `pnpm db:migrate` against the same database.
const TABLES = [
  "booking_audit_log",
  "notifications",
  "waitlist_entries",
  "favourite_rooms",
  "maintenance_blocks",
  "bookings",
  "rooms",
  "users",
];

export interface PgTestRepository {
  repo: PgRepository;
  end(): Promise<void>;
}

/**
 * A PgRepository on a database that was just emptied and given the same users and rooms
 * as a new InMemoryRepository, so the same tests can run against both.
 */
export async function resetPgRepository(connectionString: string): Promise<PgTestRepository> {
  const pool = createPool(connectionString, 4);
  await pool.query(`TRUNCATE ${TABLES.join(", ")} CASCADE`);
  for (const user of DEMO_USERS) {
    await pool.query("INSERT INTO users (id, name, email, role, department) VALUES ($1, $2, $3, $4, $5)", [
      user.id,
      user.name,
      user.email,
      user.role,
      user.department,
    ]);
  }
  for (const room of DEMO_ROOMS) {
    await pool.query(
      `INSERT INTO rooms (id, name, capacity, floor, has_projector, building, equipment, description, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [room.id, room.name, room.capacity, room.floor, room.hasProjector, room.building, room.equipment, room.description, room.isActive],
    );
  }
  return { repo: new PgRepository(pool), end: () => pool.end() };
}
