import { randomUUID } from "node:crypto";
import { DuplicateRoomNameError, type Repository } from "./repository.ts";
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

// Same rows as db/migrations/004_seed_demo_data.sql, with the columns that 005, 006 and 013 add
export const DEMO_USERS: User[] = [
  { id: "11111111-1111-4111-8111-111111111111", name: "Ploy Srisuk", email: "ploy@acme.test", role: "employee", department: "Product" },
  { id: "22222222-2222-4222-8222-222222222222", name: "Ton Chaiyo", email: "ton@acme.test", role: "employee", department: "Engineering" },
  { id: "33333333-3333-4333-8333-333333333333", name: "Mali Wongsa", email: "mali@acme.test", role: "admin", department: "Facilities" },
];

export const DEMO_ROOMS: Room[] = [
  {
    id: "aaaaaaaa-0000-4000-8000-000000000001",
    name: "Chiang Mai",
    capacity: 4,
    floor: 3,
    hasProjector: false,
    building: "Tower A",
    equipment: ["whiteboard"],
    description: "Quiet corner room next to the pantry, good for 1:1s and small huddles.",
    isActive: true,
  },
  {
    id: "aaaaaaaa-0000-4000-8000-000000000002",
    name: "Phuket",
    capacity: 8,
    floor: 3,
    hasProjector: true,
    building: "Tower A",
    equipment: ["projector", "video", "whiteboard"],
    description: "Bright team room with a ceiling projector and a video bar for hybrid meetings.",
    isActive: true,
  },
  {
    id: "aaaaaaaa-0000-4000-8000-000000000003",
    name: "Sukhothai",
    capacity: 14,
    floor: 5,
    hasProjector: true,
    building: "Tower A",
    equipment: ["projector", "video", "whiteboard"],
    description: "Large meeting room for planning sessions and all-hands of one team.",
    isActive: true,
  },
];

interface Seed {
  users?: User[];
  rooms?: Room[];
  bookings?: Booking[];
}

interface Favourite {
  userId: string;
  roomId: string;
  createdAt: Date;
}

const copyRoom = (room: Room): Room => ({ ...room, equipment: [...room.equipment] });

/** drops keys whose value is undefined, so a patch never blanks a field */
function definedOnly<T extends object>(patch: T): Partial<T> {
  return Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)) as Partial<T>;
}

export class InMemoryRepository implements Repository {
  private users: User[];
  private rooms: Room[];
  private bookings: Booking[];
  private maintenance: MaintenanceBlock[] = [];
  private favourites: Favourite[] = [];
  private waitlist: WaitlistEntry[] = [];
  private notifications: Notification[] = [];
  private audit: AuditEntry[] = [];

  constructor(seed: Seed = {}) {
    this.users = [...(seed.users ?? DEMO_USERS)];
    this.rooms = (seed.rooms ?? DEMO_ROOMS).map(copyRoom);
    this.bookings = [...(seed.bookings ?? [])];
  }

  async listRooms(options: RoomListOptions = {}): Promise<Room[]> {
    return this.rooms
      .filter((room) => options.includeInactive || room.isActive)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(copyRoom);
  }

  async findRoom(id: string): Promise<Room | undefined> {
    const room = this.rooms.find((room) => room.id === id);
    return room && copyRoom(room);
  }

  async createRoom(input: NewRoom): Promise<Room> {
    this.assertNameFree(input.name);
    const room: Room = {
      ...input,
      id: randomUUID(),
      equipment: [...input.equipment],
      hasProjector: input.equipment.includes("projector"),
    };
    this.rooms.push(room);
    return copyRoom(room);
  }

  async updateRoom(id: string, patch: RoomPatch): Promise<Room | undefined> {
    const room = this.rooms.find((r) => r.id === id);
    if (!room) return undefined;
    if (patch.name !== undefined && patch.name.toLowerCase() !== room.name.toLowerCase()) {
      this.assertNameFree(patch.name);
    }
    Object.assign(room, definedOnly(patch));
    if (patch.equipment) {
      room.equipment = [...patch.equipment];
      room.hasProjector = patch.equipment.includes("projector");
    }
    return copyRoom(room);
  }

  private assertNameFree(name: string) {
    if (this.rooms.some((room) => room.name.toLowerCase() === name.toLowerCase())) {
      throw new DuplicateRoomNameError(name);
    }
  }

  async listUsers(): Promise<User[]> {
    return [...this.users].sort((a, b) => a.name.localeCompare(b.name)).map((user) => ({ ...user }));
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
    const booking: Booking = {
      ...input,
      id: randomUUID(),
      status: "confirmed",
      createdAt: new Date(),
      notes: input.notes ?? "",
      seriesId: input.seriesId ?? null,
      checkedInAt: null,
      releasedAt: null,
      updatedAt: null,
    };
    this.bookings.push(booking);
    return { ...booking };
  }

  async setBookingStatus(id: string, status: BookingStatus): Promise<Booking | undefined> {
    const booking = this.bookings.find((b) => b.id === id);
    if (!booking) return undefined;
    booking.status = status;
    return { ...booking };
  }

  async updateBooking(id: string, patch: BookingPatch, at: Date): Promise<Booking | undefined> {
    const booking = this.bookings.find((b) => b.id === id);
    if (!booking) return undefined;
    const moved =
      (patch.startAt !== undefined && patch.startAt.getTime() !== booking.startAt.getTime()) ||
      (patch.roomId !== undefined && patch.roomId !== booking.roomId);
    Object.assign(booking, definedOnly(patch), { updatedAt: at });
    if (moved) booking.checkedInAt = null;
    return { ...booking };
  }

  async checkInBooking(id: string, at: Date): Promise<Booking | undefined> {
    const booking = this.bookings.find((b) => b.id === id);
    if (!booking || booking.status !== "confirmed" || booking.checkedInAt) return undefined;
    booking.checkedInAt = at;
    return { ...booking };
  }

  async releaseNoShows(startedBefore: Date, at: Date): Promise<Booking[]> {
    const released: Booking[] = [];
    for (const booking of this.bookings) {
      if (booking.status === "confirmed" && !booking.checkedInAt && booking.startAt < startedBefore) {
        booking.status = "released";
        booking.releasedAt = at;
        released.push({ ...booking });
      }
    }
    return released.sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  }

  async listMaintenance(filter: MaintenanceFilter = {}): Promise<MaintenanceBlock[]> {
    return this.maintenance
      .filter((m) => !filter.roomId || m.roomId === filter.roomId)
      .filter((m) => !filter.from || m.endAt > filter.from)
      .filter((m) => !filter.to || m.startAt < filter.to)
      .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())
      .map((m) => ({ ...m }));
  }

  async createMaintenance(input: NewMaintenanceBlock): Promise<MaintenanceBlock> {
    const block: MaintenanceBlock = { ...input, id: randomUUID(), createdAt: new Date() };
    this.maintenance.push(block);
    return { ...block };
  }

  async deleteMaintenance(id: string): Promise<boolean> {
    const before = this.maintenance.length;
    this.maintenance = this.maintenance.filter((m) => m.id !== id);
    return this.maintenance.length < before;
  }

  async listFavouriteRoomIds(userId: string): Promise<string[]> {
    return this.favourites
      .filter((f) => f.userId === userId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((f) => f.roomId);
  }

  async addFavourite(userId: string, roomId: string): Promise<void> {
    if (this.favourites.some((f) => f.userId === userId && f.roomId === roomId)) return;
    this.favourites.push({ userId, roomId, createdAt: new Date() });
  }

  async removeFavourite(userId: string, roomId: string): Promise<void> {
    this.favourites = this.favourites.filter((f) => !(f.userId === userId && f.roomId === roomId));
  }

  async listWaitlist(filter: WaitlistFilter = {}): Promise<WaitlistEntry[]> {
    return this.waitlist
      .filter((w) => !filter.userId || w.userId === filter.userId)
      .filter((w) => !filter.roomId || w.roomId === filter.roomId)
      .filter((w) => !filter.status || w.status === filter.status)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((w) => ({ ...w }));
  }

  async findWaitlistEntry(id: string): Promise<WaitlistEntry | undefined> {
    const entry = this.waitlist.find((w) => w.id === id);
    return entry && { ...entry };
  }

  async createWaitlistEntry(input: NewWaitlistEntry): Promise<WaitlistEntry> {
    // createdAt decides the queue order, so two entries never share a timestamp here
    const last = this.waitlist.at(-1)?.createdAt.getTime() ?? 0;
    const entry: WaitlistEntry = {
      ...input,
      id: randomUUID(),
      status: "waiting",
      createdAt: new Date(Math.max(Date.now(), last + 1)),
      notifiedAt: null,
    };
    this.waitlist.push(entry);
    return { ...entry };
  }

  async setWaitlistStatus(id: string, status: WaitlistStatus, at: Date): Promise<WaitlistEntry | undefined> {
    const entry = this.waitlist.find((w) => w.id === id);
    if (!entry) return undefined;
    entry.status = status;
    if (status === "notified") entry.notifiedAt = at;
    return { ...entry };
  }

  async listNotifications(userId: string, limit: number): Promise<Notification[]> {
    return this.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit)
      .map((n) => ({ ...n }));
  }

  async countUnreadNotifications(userId: string): Promise<number> {
    return this.notifications.filter((n) => n.userId === userId && !n.readAt).length;
  }

  async createNotification(input: NewNotification): Promise<Notification> {
    const last = this.notifications.at(-1)?.createdAt.getTime() ?? 0;
    const notification: Notification = {
      ...input,
      id: randomUUID(),
      createdAt: new Date(Math.max(Date.now(), last + 1)),
      readAt: null,
    };
    this.notifications.push(notification);
    return { ...notification };
  }

  async markNotificationRead(userId: string, id: string, at: Date): Promise<Notification | undefined> {
    const notification = this.notifications.find((n) => n.id === id && n.userId === userId);
    if (!notification) return undefined;
    notification.readAt ??= at;
    return { ...notification };
  }

  async markAllNotificationsRead(userId: string, at: Date): Promise<number> {
    let count = 0;
    for (const notification of this.notifications) {
      if (notification.userId === userId && !notification.readAt) {
        notification.readAt = at;
        count += 1;
      }
    }
    return count;
  }

  async addAudit(input: NewAuditEntry): Promise<AuditEntry> {
    const last = this.audit.at(-1)?.createdAt.getTime() ?? 0;
    const entry: AuditEntry = { ...input, id: randomUUID(), createdAt: new Date(Math.max(Date.now(), last + 1)) };
    this.audit.push(entry);
    return { ...entry };
  }

  async listAudit(filter: AuditFilter): Promise<AuditEntry[]> {
    return this.audit
      .filter((a) => !filter.bookingId || a.bookingId === filter.bookingId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, filter.limit)
      .map((a) => ({ ...a }));
  }
}
