import Link from "next/link";
import type { Room } from "@/lib/types";
import { EquipmentList } from "./EquipmentList";
import { FavouriteButton } from "./FavouriteButton";
import { RoomIllustration } from "./RoomIllustration";

export function RoomCard({ room, favourite }: { room: Room; favourite: boolean }) {
  return (
    <li className="card room-card">
      <RoomIllustration room={room} className="room-photo" />
      <div className="room-card-body">
        <div className="row">
          <h2>
            <Link href={`/rooms/${room.id}`} className="plain-link">
              {room.name}
            </Link>
          </h2>
          <FavouriteButton roomId={room.id} roomName={room.name} favourite={favourite} />
        </div>
        <p className="muted">
          {room.building} · Floor {room.floor} · up to {room.capacity} people
          {room.hasProjector ? " · projector" : ""}
        </p>
        <EquipmentList items={room.equipment} />
        <div className="card-actions">
          <Link href={`/rooms/${room.id}`} className="button ghost" aria-label={`Details of ${room.name}`}>
            Details
          </Link>
          <Link href={`/rooms/${room.id}/book`} className="button" aria-label={`Book ${room.name}`}>
            Book
          </Link>
        </div>
      </div>
    </li>
  );
}
