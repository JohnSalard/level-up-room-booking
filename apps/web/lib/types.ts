// Shapes returned by the API. Dates arrive as ISO strings.
export type Equipment = "projector" | "video" | "whiteboard" | "tv";

export interface Room {
  id: string;
  name: string;
  capacity: number;
  floor: number;
  hasProjector: boolean;
  building: string;
  equipment: Equipment[];
  description: string;
  isActive: boolean;
}

export type BookingStatus = "confirmed" | "cancelled" | "released";

export interface Booking {
  id: string;
  roomId: string;
  userId: string;
  title: string;
  attendees: number;
  startAt: string;
  endAt: string;
  status: BookingStatus;
  createdAt: string;
  notes: string;
  seriesId: string | null;
  checkedInAt: string | null;
  releasedAt: string | null;
  updatedAt: string | null;
}

/** a booking with the name of the person who made it */
export interface NamedBooking extends Booking {
  userName: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: "employee" | "admin";
  department: string;
}

export interface TimeSlot {
  startAt: string;
  endAt: string;
}

export interface MaintenanceBlock extends TimeSlot {
  id: string;
  roomId: string;
  reason: string;
  createdBy: string;
  createdAt: string;
}

export interface RoomSchedule {
  room: Room;
  date: string;
  bookings: NamedBooking[];
  maintenance: MaintenanceBlock[];
  nextFree: TimeSlot | null;
}

export interface RoomWeek {
  room: Room;
  start: string;
  days: { date: string; bookings: NamedBooking[]; maintenance: MaintenanceBlock[] }[];
}

export interface DaySchedule {
  date: string;
  rooms: Room[];
  bookings: NamedBooking[];
  maintenance: MaintenanceBlock[];
}

export interface BusyRoom {
  room: Room;
  free: false;
  reason: "booked" | "maintenance";
  busy: TimeSlot;
  nextFree: TimeSlot | null;
}

export interface Availability {
  startAt: string;
  endAt: string;
  attendees: number;
  equipment: Equipment[];
  available: Room[];
  busy: BusyRoom[];
}

export interface WaitlistEntry extends TimeSlot {
  id: string;
  roomId: string;
  userId: string;
  status: "waiting" | "notified" | "left";
  createdAt: string;
  notifiedAt: string | null;
}

export interface AppNotification {
  id: string;
  userId: string;
  kind: "waitlist_slot_free" | "booking_released";
  title: string;
  body: string;
  link: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface NotificationList {
  unread: number;
  items: AppNotification[];
}

export interface SeriesOccurrence extends TimeSlot {
  status: "booked" | "free" | "conflict" | "invalid";
  reason?: string;
  bookingId?: string;
}

export interface UsageStats {
  days: number;
  from: string;
  to: string;
  workingDays: number;
  totals: {
    bookings: number;
    bookedMinutes: number;
    cancelled: number;
    checkedIn: number;
    noShows: number;
    noShowRate: number | null;
    utilisation: number;
  };
  rooms: { roomId: string; name: string; building: string; bookings: number; bookedMinutes: number; utilisation: number }[];
  hours: { hour: number; bookedMinutes: number; occupancy: number }[];
}

export interface AuditEntry {
  id: string;
  bookingId: string;
  roomId: string;
  bookingTitle: string;
  actorId: string | null;
  action: "created" | "updated" | "cancelled" | "checked_in" | "released";
  summary: string;
  createdAt: string;
  actorName: string;
  roomName: string;
}
