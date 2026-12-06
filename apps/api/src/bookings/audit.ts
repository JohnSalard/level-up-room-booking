import type { Repository } from "./repository.ts";
import type { AuditAction, AuditEntry, Booking } from "./types.ts";

/** Writes one line to the booking audit log. `actorId` is null when the system did it. */
export function recordAudit(
  repo: Repository,
  booking: Booking,
  actorId: string | null,
  action: AuditAction,
  summary: string,
): Promise<AuditEntry> {
  return repo.addAudit({
    bookingId: booking.id,
    roomId: booking.roomId,
    bookingTitle: booking.title,
    actorId,
    action,
    summary,
  });
}
