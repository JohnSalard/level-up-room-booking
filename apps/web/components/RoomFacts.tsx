import type { Room } from "@/lib/types";
import { Icon } from "./Icon";

/** where the room is and how many it seats, one icon each */
export function RoomFacts({ room }: { room: Room }) {
  return (
    <ul className="facts">
      <li>
        <Icon name="people" size={17} />
        up to {room.capacity}
      </li>
      <li>
        <Icon name="building" size={17} />
        {room.building}
      </li>
      <li>
        <Icon name="floor" size={17} />
        Floor {room.floor}
      </li>
    </ul>
  );
}
