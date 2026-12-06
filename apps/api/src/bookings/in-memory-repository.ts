import { randomUUID } from "node:crypto";
import type { Repository } from "./repository.ts";
import type { Booking, BookingFilter, BookingStatus, NewBooking, Room, User } from "./types.ts";

// Same rows as db/migrations/004_seed_demo_data.sql
export const DEMO_USERS: User[] = [
  { id: "11111111-1111-4111-8111-111111111111", name: "Ploy Srisuk", email: "ploy@acme.test" },
  { id: "22222222-2222-4222-8222-222222222222", name: "Ton Chaiyo", email: "ton@acme.test" },
];

export const DEMO_ROOMS: Room[] = [
  { id: "aaaaaaaa-0000-4000-8000-000000000001", name: "Chiang Mai", capacity: 4, floor: 3, hasProjector: false },
  { id: "aaaaaaaa-0000-4000-8000-000000000002", name: "Phuket", capacity: 8, floor: 3, hasProjector: true },
  { id: "aaaaaaaa-0000-4000-8000-000000000003", name: "Sukhothai", capacity: 14, floor: 5, hasProjector: true },
];

interface Seed {
  users?: User[];
  rooms?: Room[];
  bookings?: Booking[];
}

export class InMemoryRepository implements Repository {
  private users: User[];
  private rooms: Room[];
  private bookings: Booking[];

  constructor(seed: Seed = {}) {
    this.users = [...(seed.users ?? DEMO_USERS)];
    this.rooms = [...(seed.rooms ?? DEMO_ROOMS)];
    this.bookings = [...(seed.bookings ?? [])];
  }

  async listRooms(): Promise<Room[]> {
    return [...this.rooms].sort((a, b) => a.name.localeCompare(b.name));
  }

  async findRoom(id: string): Promise<Room | undefined> {
    return this.rooms.find((room) => room.id === id);
  }

  async findUser(id: string): Promise<User | undefined> {
    return this.users.find((user) => user.id === id);
  }

  async listBookings(filter: BookingFilter = {}): Promise<Booking[]> {
    return this.bookings
      .filter((b) => !filter.userId || b.userId === filter.userId)
      .filter((b) => !filter.roomId || b.roomId === filter.roomId)
      .filter((b) => !filter.status || b.status === filter.status)
      .filter((b) => !filter.from || b.startAt >= filter.from)
      .filter((b) => !filter.to || b.startAt < filter.to)
      .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())
      .map((b) => ({ ...b }));
  }

  async findBooking(id: string): Promise<Booking | undefined> {
    const booking = this.bookings.find((b) => b.id === id);
    return booking && { ...booking };
  }

  async createBooking(input: NewBooking): Promise<Booking> {
    const booking: Booking = { ...input, id: randomUUID(), status: "confirmed", createdAt: new Date() };
    this.bookings.push(booking);
    return { ...booking };
  }

  async setBookingStatus(id: string, status: BookingStatus): Promise<Booking | undefined> {
    const booking = this.bookings.find((b) => b.id === id);
    if (!booking) return undefined;
    booking.status = status;
    return { ...booking };
  }
}
