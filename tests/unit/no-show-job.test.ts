import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_ROOMS, DEMO_USERS, InMemoryRepository } from "../../apps/api/src/bookings/in-memory-repository.ts";
import { releaseNoShows, startNoShowJob } from "../../apps/api/src/bookings/no-show.ts";

const at = (time: string) => new Date(`2030-01-15T${time}:00+07:00`);
const [ploy] = DEMO_USERS;
const [, phuket] = DEMO_ROOMS;

async function repoWithBooking() {
  const repo = new InMemoryRepository();
  const booking = await repo.createBooking({ roomId: phuket.id, userId: ploy.id, title: "Retro", attendees: 4, startAt: at("10:00"), endAt: at("11:00") });
  return { repo, booking };
}

describe("releaseNoShows", () => {
  it("releases after 15 minutes without check-in and tells the owner", async () => {
    const { repo, booking } = await repoWithBooking();
    expect(await releaseNoShows(repo, at("10:15"))).toEqual([]);
    const [released] = await releaseNoShows(repo, at("10:16"));
    expect(released).toMatchObject({ id: booking.id, status: "released", releasedAt: at("10:16") });

    const [note] = await repo.listNotifications(ploy.id, 5);
    expect(note).toMatchObject({ kind: "booking_released", title: "Retro was released" });
    expect(note.body).toContain("Nobody checked in to Phuket within 15 minutes (");
    const [entry] = await repo.listAudit({ limit: 1 });
    expect(entry).toMatchObject({ action: "released", actorId: null, bookingId: booking.id });
  });
});

describe("startNoShowJob", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("runs straight away, then on every interval, until stopped", async () => {
    vi.useFakeTimers();
    const { repo } = await repoWithBooking();
    const spy = vi.spyOn(repo, "releaseNoShows");
    const stop = startNoShowJob(repo, { intervalMs: 1000, now: () => at("09:00") });
    await vi.advanceTimersByTimeAsync(0);
    expect(spy).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2000);
    expect(spy).toHaveBeenCalledTimes(3);
    stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(spy).toHaveBeenCalledTimes(3);
  });

  it("reports errors instead of crashing", async () => {
    vi.useFakeTimers();
    const repo = new InMemoryRepository();
    vi.spyOn(repo, "releaseNoShows").mockRejectedValue(new Error("db down"));
    const onError = vi.fn();
    const stop = startNoShowJob(repo, { intervalMs: 1000, onError });
    await vi.advanceTimersByTimeAsync(0);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: "db down" }));
    stop();
  });
});
