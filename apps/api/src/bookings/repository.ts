import type {
  AuditEntry,
  AuditFilter,
  Booking,
  BookingFilter,
  BookingPatch,
  BookingStatus,
  MaintenanceBlock,
  MaintenanceFilter,
  NewAuditEntry,
  NewBooking,
  NewMaintenanceBlock,
  NewNotification,
  NewRoom,
  NewWaitlistEntry,
  Notification,
  Room,
  RoomListOptions,
  RoomPatch,
  User,
  WaitlistEntry,
  WaitlistFilter,
  WaitlistStatus,
} from "./types.ts";

/**
 * Storage for rooms, users and bookings.
 * `PgRepository` is used by the running API, `InMemoryRepository` by the tests.
 */
export interface Repository {
  listRooms(options?: RoomListOptions): Promise<Room[]>;
  findRoom(id: string): Promise<Room | undefined>;
  /** throws `DuplicateRoomNameError` when the name is taken */
  createRoom(input: NewRoom): Promise<Room>;
  /** throws `DuplicateRoomNameError` when the new name is taken */
  updateRoom(id: string, patch: RoomPatch): Promise<Room | undefined>;

  listUsers(): Promise<User[]>;
  findUser(id: string): Promise<User | undefined>;

  listBookings(filter?: BookingFilter): Promise<Booking[]>;
  findBooking(id: string): Promise<Booking | undefined>;
  createBooking(input: NewBooking): Promise<Booking>;
  setBookingStatus(id: string, status: BookingStatus): Promise<Booking | undefined>;
  updateBooking(id: string, patch: BookingPatch, at: Date): Promise<Booking | undefined>;
  /** Only a confirmed booking that is not checked in yet changes; otherwise undefined. */
  checkInBooking(id: string, at: Date): Promise<Booking | undefined>;
  /** Releases every confirmed booking that started before `startedBefore` and has no check-in. */
  releaseNoShows(startedBefore: Date, at: Date): Promise<Booking[]>;

  listMaintenance(filter?: MaintenanceFilter): Promise<MaintenanceBlock[]>;
  createMaintenance(input: NewMaintenanceBlock): Promise<MaintenanceBlock>;
  deleteMaintenance(id: string): Promise<boolean>;

  listFavouriteRoomIds(userId: string): Promise<string[]>;
  addFavourite(userId: string, roomId: string): Promise<void>;
  removeFavourite(userId: string, roomId: string): Promise<void>;

  /** oldest first */
  listWaitlist(filter?: WaitlistFilter): Promise<WaitlistEntry[]>;
  findWaitlistEntry(id: string): Promise<WaitlistEntry | undefined>;
  createWaitlistEntry(input: NewWaitlistEntry): Promise<WaitlistEntry>;
  setWaitlistStatus(id: string, status: WaitlistStatus, at: Date): Promise<WaitlistEntry | undefined>;

  /** newest first */
  listNotifications(userId: string, limit: number): Promise<Notification[]>;
  countUnreadNotifications(userId: string): Promise<number>;
  createNotification(input: NewNotification): Promise<Notification>;
  /** marks one notification of this user; undefined when it does not exist or belongs to someone else */
  markNotificationRead(userId: string, id: string, at: Date): Promise<Notification | undefined>;
  markAllNotificationsRead(userId: string, at: Date): Promise<number>;

  addAudit(entry: NewAuditEntry): Promise<AuditEntry>;
  /** newest first */
  listAudit(filter: AuditFilter): Promise<AuditEntry[]>;
}

export class DuplicateRoomNameError extends Error {
  constructor(name: string) {
    super(`A room called ${name} already exists`);
    this.name = "DuplicateRoomNameError";
  }
}
