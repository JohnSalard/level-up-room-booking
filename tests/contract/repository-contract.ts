// One set of expectations for every Repository implementation.
// tests/unit/in-memory-repository-contract.test.ts runs it against InMemoryRepository,
// tests/pg/pg-repository.test.ts against PgRepository (needs TEST_DATABASE_URL).
import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEMO_ROOMS, DEMO_USERS } from "../../apps/api/src/bookings/in-memory-repository.ts";
import { DuplicateRoomNameError, type Repository } from "../../apps/api/src/bookings/repository.ts";
import type { NewBooking, NewRoom } from "../../apps/api/src/bookings/types.ts";

export interface RepositoryFactory {
  /** a repository holding only DEMO_USERS and DEMO_ROOMS */
  create(): Promise<Repository>;
  cleanup?(): Promise<void>;
}

const [ploy, ton, mali] = DEMO_USERS;
const [chiangMai, phuket, sukhothai] = DEMO_ROOMS;
const at = (time: string, day = "2030-01-15") => new Date(`${day}T${time}:00+07:00`);

const booking = (overrides: Partial<NewBooking> = {}): NewBooking => ({
  roomId: phuket.id,
  userId: ploy.id,
  title: "Planning",
  attendees: 4,
  startAt: at("10:00"),
  endAt: at("11:00"),
  ...overrides,
});

const newRoom = (overrides: Partial<NewRoom> = {}): NewRoom => ({
  name: "Hua Hin",
  capacity: 4,
  floor: 1,
  building: "Riverside",
  equipment: ["tv", "whiteboard"],
  description: "By the lobby",
  isActive: true,
  ...overrides,
});

export function repositoryContract(name: string, factory: RepositoryFactory) {
  describe(`${name} (repository contract)`, () => {
    let repo: Repository;

    beforeEach(async () => {
      repo = await factory.create();
    });

    afterEach(async () => {
      await factory.cleanup?.();
    });

    describe("rooms", () => {
      it("lists active rooms by name with their catalogue fields", async () => {
        const rooms = await repo.listRooms();
        expect(rooms.map((room) => room.name)).toEqual(["Chiang Mai", "Phuket", "Sukhothai"]);
        expect(rooms[1]).toEqual(phuket);
      });

      it("creates a room and keeps hasProjector in line with the equipment", async () => {
        const room = await repo.createRoom(newRoom({ equipment: ["projector", "video"] }));
        expect(room).toMatchObject({ name: "Hua Hin", hasProjector: true, equipment: ["projector", "video"] });
        expect(await repo.findRoom(room.id)).toEqual(room);
      });

      it("refuses a second room with the same name in any case", async () => {
        await expect(repo.createRoom(newRoom({ name: "phuket" }))).rejects.toBeInstanceOf(DuplicateRoomNameError);
        await expect(repo.updateRoom(chiangMai.id, { name: "PHUKET" })).rejects.toBeInstanceOf(DuplicateRoomNameError);
      });

      it("updates only the given fields and hides disabled rooms unless asked", async () => {
        const updated = await repo.updateRoom(sukhothai.id, { capacity: 16, isActive: false, equipment: ["tv"] });
        expect(updated).toMatchObject({ name: "Sukhothai", capacity: 16, floor: 5, isActive: false, hasProjector: false, equipment: ["tv"] });
        expect((await repo.listRooms()).map((room) => room.name)).toEqual(["Chiang Mai", "Phuket"]);
        expect(await repo.listRooms({ includeInactive: true })).toHaveLength(3);
        expect(await repo.updateRoom(randomUUID(), { capacity: 2 })).toBeUndefined();
      });
    });

    describe("users", () => {
      it("lists users by name with role and department", async () => {
        const users = await repo.listUsers();
        expect(users.map((user) => user.name)).toEqual(["Mali Wongsa", "Ploy Srisuk", "Ton Chaiyo"]);
        expect(await repo.findUser(mali.id)).toEqual(mali);
        expect(await repo.findUser(randomUUID())).toBeUndefined();
      });
    });

    describe("bookings", () => {
      it("creates a confirmed booking with empty extras", async () => {
        const created = await repo.createBooking(booking());
        expect(created).toMatchObject({
          status: "confirmed",
          notes: "",
          seriesId: null,
          checkedInAt: null,
          releasedAt: null,
          updatedAt: null,
        });
        expect(await repo.findBooking(created.id)).toEqual(created);
      });

      it("keeps notes and the series id", async () => {
        const seriesId = randomUUID();
        const created = await repo.createBooking(booking({ notes: "Bring snacks", seriesId }));
        expect(await repo.findBooking(created.id)).toMatchObject({ notes: "Bring snacks", seriesId });
      });

      it("filters by user, room, status and a window on startAt", async () => {
        await repo.createBooking(booking());
        const other = await repo.createBooking(booking({ userId: ton.id, roomId: chiangMai.id, startAt: at("13:00"), endAt: at("14:00") }));
        await repo.setBookingStatus(other.id, "cancelled");
        expect(await repo.listBookings({ userId: ploy.id })).toHaveLength(1);
        expect(await repo.listBookings({ roomId: chiangMai.id, status: "confirmed" })).toHaveLength(0);
        expect(await repo.listBookings({ from: at("12:00"), to: at("15:00") })).toHaveLength(1);
      });

      it("updates the given fields and stamps updatedAt", async () => {
        const created = await repo.createBooking(booking());
        const when = at("08:00", "2030-01-14");
        const updated = await repo.updateBooking(created.id, { title: "Retro", attendees: 6 }, when);
        expect(updated).toMatchObject({ title: "Retro", attendees: 6, roomId: phuket.id, notes: "", updatedAt: when });
        expect(updated?.startAt).toEqual(created.startAt);
        expect(await repo.updateBooking(randomUUID(), { title: "x" }, when)).toBeUndefined();
      });

      it("checks in once, and moving the booking clears the check-in", async () => {
        const created = await repo.createBooking(booking());
        const checkedIn = await repo.checkInBooking(created.id, at("09:50"));
        expect(checkedIn?.checkedInAt).toEqual(at("09:50"));
        expect(await repo.checkInBooking(created.id, at("09:55"))).toBeUndefined();

        const kept = await repo.updateBooking(created.id, { notes: "agenda" }, at("09:56"));
        expect(kept?.checkedInAt).toEqual(at("09:50"));
        const moved = await repo.updateBooking(created.id, { startAt: at("11:00"), endAt: at("12:00") }, at("09:57"));
        expect(moved?.checkedInAt).toBeNull();
      });

      it("keeps the check-in when only the end changes and clears it when the room changes", async () => {
        const created = await repo.createBooking(booking());
        await repo.checkInBooking(created.id, at("09:50"));

        // the edit form sends the room and start again even when they stay the same
        const extended = await repo.updateBooking(created.id, { roomId: phuket.id, startAt: at("10:00"), endAt: at("11:30") }, at("09:55"));
        expect(extended).toMatchObject({ endAt: at("11:30"), checkedInAt: at("09:50") });
        const moved = await repo.updateBooking(created.id, { roomId: sukhothai.id }, at("09:56"));
        expect(moved).toMatchObject({ roomId: sukhothai.id, startAt: at("10:00"), checkedInAt: null });
      });

      it("does not check in a cancelled booking", async () => {
        const created = await repo.createBooking(booking());
        await repo.setBookingStatus(created.id, "cancelled");
        expect(await repo.checkInBooking(created.id, at("09:50"))).toBeUndefined();
      });

      it("releases only started, confirmed bookings without a check-in", async () => {
        const noShow = await repo.createBooking(booking({ startAt: at("09:00"), endAt: at("10:00") }));
        const present = await repo.createBooking(booking({ roomId: chiangMai.id, startAt: at("09:00"), endAt: at("10:00") }));
        await repo.checkInBooking(present.id, at("09:01"));
        const cancelled = await repo.createBooking(booking({ roomId: sukhothai.id, startAt: at("09:00"), endAt: at("10:00") }));
        await repo.setBookingStatus(cancelled.id, "cancelled");
        await repo.createBooking(booking({ startAt: at("13:00"), endAt: at("14:00") }));

        const released = await repo.releaseNoShows(at("09:15"), at("09:16"));
        expect(released.map((b) => b.id)).toEqual([noShow.id]);
        expect(await repo.findBooking(noShow.id)).toMatchObject({ status: "released", releasedAt: at("09:16") });
        expect(await repo.releaseNoShows(at("09:15"), at("09:17"))).toEqual([]);
      });
    });

    describe("maintenance", () => {
      it("lists blocks by room and by the time they touch, and deletes them", async () => {
        const block = await repo.createMaintenance({
          roomId: phuket.id,
          startAt: at("13:00"),
          endAt: at("15:00"),
          reason: "Projector repair",
          createdBy: mali.id,
        });
        await repo.createMaintenance({ roomId: chiangMai.id, startAt: at("08:00"), endAt: at("09:00"), reason: "Cleaning", createdBy: mali.id });

        expect(await repo.listMaintenance({ roomId: phuket.id })).toEqual([block]);
        expect(await repo.listMaintenance({ from: at("14:00"), to: at("16:00") })).toEqual([block]);
        expect(await repo.listMaintenance({ from: at("15:00") })).toEqual([]);
        expect(await repo.listMaintenance()).toHaveLength(2);
        expect(await repo.deleteMaintenance(block.id)).toBe(true);
        expect(await repo.deleteMaintenance(block.id)).toBe(false);
      });
    });

    describe("favourites", () => {
      it("adds once, lists in the order added and removes", async () => {
        await repo.addFavourite(ploy.id, sukhothai.id);
        await repo.addFavourite(ploy.id, chiangMai.id);
        await repo.addFavourite(ploy.id, sukhothai.id);
        await repo.addFavourite(ton.id, phuket.id);
        expect(await repo.listFavouriteRoomIds(ploy.id)).toEqual([sukhothai.id, chiangMai.id]);
        await repo.removeFavourite(ploy.id, sukhothai.id);
        expect(await repo.listFavouriteRoomIds(ploy.id)).toEqual([chiangMai.id]);
      });
    });

    describe("waitlist", () => {
      it("keeps entries in arrival order and tracks their status", async () => {
        const slot = { roomId: phuket.id, startAt: at("10:00"), endAt: at("11:00") };
        const first = await repo.createWaitlistEntry({ ...slot, userId: ton.id });
        const second = await repo.createWaitlistEntry({ ...slot, userId: mali.id });
        expect(first).toMatchObject({ status: "waiting", notifiedAt: null });

        expect((await repo.listWaitlist({ roomId: phuket.id })).map((e) => e.id)).toEqual([first.id, second.id]);
        const notified = await repo.setWaitlistStatus(first.id, "notified", at("09:00"));
        expect(notified).toMatchObject({ status: "notified", notifiedAt: at("09:00") });
        expect((await repo.listWaitlist({ status: "waiting" })).map((e) => e.id)).toEqual([second.id]);
        expect(await repo.listWaitlist({ userId: mali.id })).toHaveLength(1);
        expect(await repo.findWaitlistEntry(second.id)).toMatchObject({ userId: mali.id });
        expect(await repo.setWaitlistStatus(randomUUID(), "left", at("09:00"))).toBeUndefined();
      });
    });

    describe("notifications", () => {
      it("lists newest first, counts and marks unread ones", async () => {
        const make = (title: string, userId = ploy.id) =>
          repo.createNotification({ userId, kind: "waitlist_slot_free", title, body: "body", link: "/my-bookings" });
        const older = await make("first");
        const newer = await make("second");
        await make("for Ton", ton.id);

        expect((await repo.listNotifications(ploy.id, 10)).map((n) => n.title)).toEqual(["second", "first"]);
        expect(await repo.listNotifications(ploy.id, 1)).toHaveLength(1);
        expect(await repo.countUnreadNotifications(ploy.id)).toBe(2);

        expect(await repo.markNotificationRead(ton.id, older.id, at("09:00"))).toBeUndefined();
        expect(await repo.markNotificationRead(ploy.id, older.id, at("09:00"))).toMatchObject({ readAt: at("09:00") });
        expect(await repo.countUnreadNotifications(ploy.id)).toBe(1);
        expect(await repo.markAllNotificationsRead(ploy.id, at("09:05"))).toBe(1);
        expect(await repo.countUnreadNotifications(ploy.id)).toBe(0);
        const [latest] = await repo.listNotifications(ploy.id, 1);
        expect(latest).toMatchObject({ id: newer.id, readAt: at("09:05") });
        expect(await repo.countUnreadNotifications(ton.id)).toBe(1);
      });
    });

    describe("audit log", () => {
      it("lists newest first, by booking and with a limit", async () => {
        const one = await repo.createBooking(booking());
        const two = await repo.createBooking(booking({ roomId: chiangMai.id }));
        await repo.addAudit({ bookingId: one.id, roomId: one.roomId, bookingTitle: one.title, actorId: ploy.id, action: "created", summary: "a" });
        await repo.addAudit({ bookingId: two.id, roomId: two.roomId, bookingTitle: two.title, actorId: ploy.id, action: "created", summary: "b" });
        await repo.addAudit({ bookingId: one.id, roomId: one.roomId, bookingTitle: one.title, actorId: null, action: "released", summary: "c" });

        expect((await repo.listAudit({ limit: 10 })).map((e) => e.summary)).toEqual(["c", "b", "a"]);
        expect((await repo.listAudit({ limit: 10, bookingId: one.id })).map((e) => e.summary)).toEqual(["c", "a"]);
        expect(await repo.listAudit({ limit: 1 })).toHaveLength(1);
        expect((await repo.listAudit({ limit: 1 }))[0]).toMatchObject({ actorId: null, action: "released", bookingTitle: "Planning" });
      });
    });
  });
}
