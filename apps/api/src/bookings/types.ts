export type BookingStatus = "confirmed" | "cancelled";

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Room {
  id: string;
  name: string;
  capacity: number;
  floor: number;
  hasProjector: boolean;
}

export interface Booking {
  id: string;
  roomId: string;
  userId: string;
  title: string;
  attendees: number;
  startAt: Date;
  endAt: Date;
  status: BookingStatus;
  createdAt: Date;
}

export type NewBooking = Omit<Booking, "id" | "status" | "createdAt">;

export interface BookingFilter {
  userId?: string;
  roomId?: string;
  /** inclusive, compared with startAt */
  from?: Date;
  /** exclusive, compared with startAt */
  to?: Date;
  status?: BookingStatus;
}
