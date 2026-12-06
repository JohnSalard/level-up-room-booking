import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteMaintenanceAction } from "@/app/admin/actions";
import { ActionButton } from "@/components/ActionButton";
import { MaintenanceForm } from "@/components/admin/MaintenanceForm";
import { RoomForm } from "@/components/admin/RoomForm";
import { PageHeader } from "@/components/PageHeader";
import { RoomIllustration } from "@/components/RoomIllustration";
import { getAdminRooms, getMaintenance } from "@/lib/api";
import { dateKey, shiftDateKey } from "@/lib/calendar";
import { formatRange } from "@/lib/format";
import { adminUserId, isUserId } from "@/lib/session";

export const metadata: Metadata = { title: "Edit room · Room Booking" };

export default async function AdminRoomPage({ params, searchParams }: PageProps<"/admin/rooms/[id]">) {
  const { id } = await params;
  const { created } = await searchParams;
  if (!isUserId(id)) notFound();
  const userId = await adminUserId();
  if (!userId) return null;
  const [rooms, blocks] = await Promise.all([getAdminRooms(userId), getMaintenance(userId, id)]);
  const room = rooms.find((r) => r.id === id);
  if (!room) notFound();
  const buildings = [...new Set(rooms.map((r) => r.building))].sort();
  const tomorrow = shiftDateKey(dateKey(new Date()), 1);

  return (
    <>
      <PageHeader title={room.name} back={<Link href="/admin/rooms">← Manage rooms</Link>} intro={`${room.building}, floor ${room.floor}`} />
      {created === "1" && <p className="notice success-notice">The room was added.</p>}
      <div className="two-columns">
        <section className="card" aria-labelledby="room-details-heading">
          <h2 id="room-details-heading">Details</h2>
          <RoomForm room={room} buildings={buildings} />
        </section>
        <div className="stack">
          <RoomIllustration room={room} className="room-photo card" />
          <section className="card" aria-labelledby="maintenance-heading">
            <h2 id="maintenance-heading">Maintenance</h2>
            <p className="muted small">Nobody can book the room while it is blocked. A block cannot cover confirmed bookings.</p>
            {blocks.length === 0 ? (
              <p className="muted">Nothing planned.</p>
            ) : (
              <ul className="booking-list">
                {blocks.map((block) => (
                  <li key={block.id} className="schedule-row">
                    <span>
                      <strong>{formatRange(block.startAt, block.endAt)}</strong>
                      <span className="muted"> · {block.reason}</span>
                    </span>
                    <ActionButton
                      action={deleteMaintenanceAction.bind(null, block.id)}
                      className="button secondary small"
                      label={`Remove the block "${block.reason}"`}
                      confirm="Remove this maintenance block?"
                    >
                      Remove
                    </ActionButton>
                  </li>
                ))}
              </ul>
            )}
            <h3>Block a time</h3>
            <MaintenanceForm roomId={room.id} defaultStart={`${tomorrow}T08:00`} defaultEnd={`${tomorrow}T10:00`} />
          </section>
        </div>
      </div>
    </>
  );
}
