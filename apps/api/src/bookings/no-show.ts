import { recordAudit } from "./audit.ts";
import { describeSlot } from "./describe.ts";
import type { Repository } from "./repository.ts";
import { CHECK_IN_MINUTES } from "./rules.ts";
import type { Booking } from "./types.ts";
import { offerFreedSlot } from "./waitlist.ts";

/**
 * Releases every confirmed booking whose start was more than CHECK_IN_MINUTES ago and nobody checked in
 * (check-in stays open until exactly CHECK_IN_MINUTES after the start).
 * Each release is written to the audit log, the owner is told, and the waitlist gets the slot.
 */
export async function releaseNoShows(repo: Repository, now: Date): Promise<Booking[]> {
  const startedBefore = new Date(now.getTime() - CHECK_IN_MINUTES * 60 * 1000);
  const released = await repo.releaseNoShows(startedBefore, now);
  if (released.length === 0) return released;

  const rooms = new Map((await repo.listRooms({ includeInactive: true })).map((room) => [room.id, room]));
  for (const booking of released) {
    const roomName = rooms.get(booking.roomId)?.name ?? "the room";
    await recordAudit(
      repo,
      booking,
      null,
      "released",
      `Released: nobody checked in within ${CHECK_IN_MINUTES} minutes of the start`,
    );
    await repo.createNotification({
      userId: booking.userId,
      kind: "booking_released",
      title: `${booking.title} was released`,
      body: `Nobody checked in to ${roomName} within ${CHECK_IN_MINUTES} minutes (${describeSlot(booking)}), so the room is free for others now.`,
      link: "/my-bookings",
    });
    await offerFreedSlot(repo, booking.roomId, booking, now);
  }
  return released;
}

export interface NoShowJobOptions {
  intervalMs?: number;
  now?: () => Date;
  onError?: (err: unknown) => void;
}

/** Runs `releaseNoShows` now and then every `intervalMs` in this process. Returns a stop function. */
export function startNoShowJob(repo: Repository, options: NoShowJobOptions = {}): () => void {
  const { intervalMs = 60_000, now = () => new Date(), onError = (err) => console.error("no-show job failed", err) } = options;
  let running = false;

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const released = await releaseNoShows(repo, now());
      if (released.length > 0) console.log(`no-show job released ${released.length} booking(s)`);
    } catch (err) {
      onError(err);
    } finally {
      running = false;
    }
  };

  void tick();
  const timer = setInterval(() => void tick(), intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
