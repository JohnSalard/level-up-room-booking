import Link from "next/link";
import { getRooms } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function RoomsPage() {
  const rooms = await getRooms();

  return (
    <>
      <h1>Meeting rooms</h1>
      <p className="muted">Pick a room to see what is booked and reserve a slot.</p>
      <ul className="room-grid">
        {rooms.map((room) => (
          <li key={room.id} className="card">
            <h2>{room.name}</h2>
            <p className="muted">
              Floor {room.floor} · up to {room.capacity} people
              {room.hasProjector ? " · projector" : ""}
            </p>
            <Link href={`/rooms/${room.id}/book`} className="button" aria-label={`Book ${room.name}`}>
              Book
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
