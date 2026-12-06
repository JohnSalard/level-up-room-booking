export type BookingStatus = "confirmed" | "cancelled" | "released";

export type Role = "employee" | "admin";

export const EQUIPMENT = ["projector", "video", "whiteboard", "tv"] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  department: string;
}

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

export type NewRoom = Omit<Room, "id" | "hasProjector">;
export type RoomPatch = Partial<NewRoom>;

export interface RoomListOptions {
  /** disabled rooms are left out unless this is true */
  includeInactive?: boolean;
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
  notes: string;
  /** shared by every occurrence of a recurring booking */
  seriesId: string | null;
  checkedInAt: Date | null;
  releasedAt: Date | null;
  updatedAt: Date | null;
}

export type NewBooking = Pick<Booking, "roomId" | "userId" | "title" | "attendees" | "startAt" | "endAt"> & {
  notes?: string;
  seriesId?: string | null;
};

export type BookingPatch = Partial<Pick<Booking, "roomId" | "title" | "attendees" | "notes" | "startAt" | "endAt">>;

export interface BookingFilter {
  userId?: string;
  roomId?: string;
  /** inclusive, compared with startAt */
  from?: Date;
  /** exclusive, compared with startAt */
  to?: Date;
  status?: BookingStatus;
}

export interface MaintenanceBlock {
  id: string;
  roomId: string;
  startAt: Date;
  endAt: Date;
  reason: string;
  createdBy: string;
  createdAt: Date;
}

export type NewMaintenanceBlock = Omit<MaintenanceBlock, "id" | "createdAt">;

export interface MaintenanceFilter {
  roomId?: string;
  /** blocks that end after this moment */
  from?: Date;
  /** blocks that start before this moment */
  to?: Date;
}

export type WaitlistStatus = "waiting" | "notified" | "left";

export interface WaitlistEntry {
  id: string;
  roomId: string;
  userId: string;
  startAt: Date;
  endAt: Date;
  status: WaitlistStatus;
  createdAt: Date;
  notifiedAt: Date | null;
}

export type NewWaitlistEntry = Pick<WaitlistEntry, "roomId" | "userId" | "startAt" | "endAt">;

export interface WaitlistFilter {
  userId?: string;
  roomId?: string;
  status?: WaitlistStatus;
}

export type NotificationKind = "waitlist_slot_free" | "booking_released";

export interface Notification {
  id: string;
  userId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  /** path in the web app, e.g. /rooms/<id>/book?date=… */
  link: string | null;
  createdAt: Date;
  readAt: Date | null;
}

export type NewNotification = Pick<Notification, "userId" | "kind" | "title" | "body" | "link">;

export type AuditAction = "created" | "updated" | "cancelled" | "checked_in" | "released";

export interface AuditEntry {
  id: string;
  bookingId: string;
  roomId: string;
  bookingTitle: string;
  /** null when the system did it (auto-release) */
  actorId: string | null;
  action: AuditAction;
  summary: string;
  createdAt: Date;
}

export type NewAuditEntry = Omit<AuditEntry, "id" | "createdAt">;

export interface AuditFilter {
  bookingId?: string;
  limit: number;
}
