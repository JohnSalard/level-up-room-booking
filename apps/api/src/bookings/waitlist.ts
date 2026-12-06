import { findClash } from "./availability.ts";
import { bookingFormLink, describeSlot } from "./describe.ts";
import { overlaps, type TimeRange } from "./overlap.ts";
import type { Repository } from "./repository.ts";
import { addDays } from "./rules.ts";
import type { WaitlistEntry } from "./types.ts";

/**
 * A slot in a room was freed (booking cancelled, released or moved). The first person on the waitlist
 * whose wanted slot overlaps it, and is now completely free, gets an in-app notification.
 * Returns the entry that was notified, if any.
 */
export async function offerFreedSlot(
  repo: Repository,
  roomId: string,
  freed: TimeRange,
  now: Date,
): Promise<WaitlistEntry | undefined> {
  if (freed.endAt <= now) return undefined;
  const waiting = (await repo.listWaitlist({ roomId, status: "waiting" })).filter(
    (entry) => entry.endAt > now && overlaps(entry, freed),
  );
  if (waiting.length === 0) return undefined;

  const from = addDays(new Date(Math.min(...waiting.map((entry) => entry.startAt.getTime()))), -1);
  const to = new Date(Math.max(...waiting.map((entry) => entry.endAt.getTime())) + 1);
  const [room, bookings, maintenance] = await Promise.all([
    repo.findRoom(roomId),
    repo.listBookings({ roomId, status: "confirmed", from, to }),
    repo.listMaintenance({ roomId, from, to }),
  ]);
  if (!room || !room.isActive) return undefined;

  for (const entry of waiting) {
    if (findClash(entry, bookings) || findClash(entry, maintenance)) continue;
    const notified = await repo.setWaitlistStatus(entry.id, "notified", now);
    await repo.createNotification({
      userId: entry.userId,
      kind: "waitlist_slot_free",
      title: `${room.name} is free`,
      body: `The slot you were waiting for, ${describeSlot(entry)}, just opened up. Book it before someone else does.`,
      link: bookingFormLink(room.id, entry),
    });
    return notified;
  }
  return undefined;
}
