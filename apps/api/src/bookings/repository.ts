import type { Booking, BookingFilter, BookingStatus, NewBooking, Room, User } from "./types.ts";

/**
 * Storage for rooms, users and bookings.
 * `PgRepository` is used by the running API, `InMemoryRepository` by the tests.
 */
export interface Repository {
  listRooms(): Promise<Room[]>;
  findRoom(id: string): Promise<Room | undefined>;
  findUser(id: string): Promise<User | undefined>;
  listBookings(filter?: BookingFilter): Promise<Booking[]>;
  findBooking(id: string): Promise<Booking | undefined>;
  createBooking(input: NewBooking): Promise<Booking>;
  setBookingStatus(id: string, status: BookingStatus): Promise<Booking | undefined>;
}
