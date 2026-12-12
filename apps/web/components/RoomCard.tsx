import Link from "next/link";
import { roomStatus, type BusySlot } from "@/lib/room-status";
import type { Room } from "@/lib/types";
import { DayStrip } from "./DayStrip";
import { EquipmentList } from "./EquipmentList";
import { FavouriteButton } from "./FavouriteButton";
import { RoomFacts } from "./RoomFacts";
import { RoomIllustration } from "./RoomIllustration";

interface RoomCardProps {
  room: Room;
  favourite: boolean;
  /** what is on in the room today; left out when the schedule could not be loaded */
  today?: { day: string; now: Date; slots: BusySlot[] };
}

export function RoomCard({ room, favourite, today }: RoomCardProps) {
  const status = today && roomStatus(today.slots, today.now);
  return (
    <li className="card room-card">
      <div className="room-card-top">
        <RoomIllustration room={room} className="room-photo" headroom={24} />
        {status && <span className={`status ${status.kind}`}>{status.label}</span>}
        <FavouriteButton roomId={room.id} roomName={room.name} favourite={favourite} />
      </div>
      <div className="room-card-body">
        <h2>
          <Link href={`/rooms/${room.id}`} className="plain-link">
            {room.name}
          </Link>
        </h2>
        <RoomFacts room={room} />
        <EquipmentList items={room.equipment} />
        {today && (
          <div className="today" aria-hidden="true">
            <span className="today-label">Today</span>
            <DayStrip {...today} />
            <span className="today-hours">
              <span>08:00</span>
              <span>18:00</span>
            </span>
          </div>
        )}
        <div className="card-actions">
          <Link href={`/rooms/${room.id}/book`} className="button" aria-label={`Book ${room.name}`}>
            Book
          </Link>
          <Link href={`/rooms/${room.id}`} className="button ghost" aria-label={`Details of ${room.name}`}>
            Details
          </Link>
        </div>
      </div>
    </li>
  );
}
