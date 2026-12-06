import type { Metadata } from "next";
import Link from "next/link";
import { setRoomActiveAction } from "@/app/admin/actions";
import { ActionButton } from "@/components/ActionButton";
import { RoomForm } from "@/components/admin/RoomForm";
import { EquipmentList } from "@/components/EquipmentList";
import { PageHeader } from "@/components/PageHeader";
import { getAdminRooms, getMaintenance } from "@/lib/api";
import { formatRange } from "@/lib/format";
import { adminUserId } from "@/lib/session";

export const metadata: Metadata = { title: "Manage rooms · Room Booking" };

export default async function AdminRoomsPage() {
  const userId = await adminUserId();
  if (!userId) return null;
  const [rooms, blocks] = await Promise.all([getAdminRooms(userId), getMaintenance(userId)]);
  const buildings = [...new Set(rooms.map((room) => room.building))].sort();
  const now = new Date();
  const nextBlock = (roomId: string) => blocks.find((block) => block.roomId === roomId && new Date(block.endAt) > now);

  return (
    <>
      <PageHeader title="Manage rooms" intro={`${rooms.length} rooms in ${buildings.length} buildings. Closed rooms stay in the list but nobody can book them.`} />
      <div className="card table-card">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Room</th>
              <th scope="col">Where</th>
              <th scope="col">Seats</th>
              <th scope="col">Equipment</th>
              <th scope="col">Maintenance</th>
              <th scope="col">Status</th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rooms.map((room) => {
              const block = nextBlock(room.id);
              return (
                <tr key={room.id} className={room.isActive ? undefined : "inactive"}>
                  <th scope="row">
                    <Link href={`/admin/rooms/${room.id}`}>{room.name}</Link>
                  </th>
                  <td>
                    {room.building}, floor {room.floor}
                  </td>
                  <td className="num">{room.capacity}</td>
                  <td>
                    <EquipmentList items={room.equipment} />
                  </td>
                  <td className="small">
                    {block ? (
                      <>
                        {formatRange(block.startAt, block.endAt)}
                        <span className="muted"> · {block.reason}</span>
                      </>
                    ) : (
                      <span className="muted">None planned</span>
                    )}
                  </td>
                  <td>
                    {room.isActive ? <span className="badge success">Open</span> : <span className="badge warning">Closed</span>}
                  </td>
                  <td className="table-actions">
                    <Link href={`/admin/rooms/${room.id}`} className="button ghost small" aria-label={`Edit ${room.name}`}>
                      Edit
                    </Link>
                    <ActionButton
                      action={setRoomActiveAction.bind(null, room.id, !room.isActive)}
                      className="button ghost small"
                      label={room.isActive ? `Close ${room.name}` : `Open ${room.name}`}
                      confirm={room.isActive ? `Close ${room.name} for booking?` : undefined}
                    >
                      {room.isActive ? "Close" : "Open"}
                    </ActionButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <section className="card" aria-labelledby="add-room-heading">
        <h2 id="add-room-heading">Add a room</h2>
        <RoomForm buildings={buildings} />
      </section>
    </>
  );
}
