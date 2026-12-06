import { beforeEach, describe, expect, it } from "vitest";
import { DEMO_ROOMS, DEMO_USERS, InMemoryRepository } from "../../apps/api/src/bookings/in-memory-repository.ts";

const [ploy, ton] = DEMO_USERS;
const [chiangMai, phuket] = DEMO_ROOMS;

describe("InMemoryRepository", () => {
  let repo: InMemoryRepository;

  beforeEach(async () => {
    repo = new InMemoryRepository();
    await repo.createBooking({
      roomId: chiangMai.id,
      userId: ploy.id,
      title: "1:1",
      attendees: 2,
      startAt: new Date("2030-01-15T10:00:00+07:00"),
      endAt: new Date("2030-01-15T10:30:00+07:00"),
    });
    await repo.createBooking({
      roomId: phuket.id,
      userId: ton.id,
      title: "Design review",
      attendees: 6,
      startAt: new Date("2030-01-16T09:00:00+07:00"),
      endAt: new Date("2030-01-16T10:00:00+07:00"),
    });
  });

  it("lists rooms sorted by name", async () => {
    const rooms = await repo.listRooms();
    expect(rooms.map((room) => room.name)).toEqual(["Chiang Mai", "Phuket", "Sukhothai"]);
  });

  it("filters bookings by user and by room", async () => {
    expect(await repo.listBookings({ userId: ploy.id })).toHaveLength(1);
    expect(await repo.listBookings({ roomId: phuket.id })).toHaveLength(1);
    expect(await repo.listBookings({ roomId: phuket.id, userId: ploy.id })).toHaveLength(0);
  });

  it("filters bookings by a time window on startAt", async () => {
    const bookings = await repo.listBookings({
      from: new Date("2030-01-16T00:00:00+07:00"),
      to: new Date("2030-01-17T00:00:00+07:00"),
    });
    expect(bookings.map((b) => b.title)).toEqual(["Design review"]);
  });

  it("changes the status of a booking", async () => {
    const [booking] = await repo.listBookings({ userId: ploy.id });
    const cancelled = await repo.setBookingStatus(booking.id, "cancelled");
    expect(cancelled?.status).toBe("cancelled");
    expect(await repo.listBookings({ userId: ploy.id, status: "confirmed" })).toHaveLength(0);
  });
});
