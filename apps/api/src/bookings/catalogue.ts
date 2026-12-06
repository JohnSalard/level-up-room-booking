import type { Equipment, Room } from "./types.ts";

export interface RoomSearch {
  /** part of the room name, any case */
  q?: string;
  building?: string;
  floor?: number;
  /** rooms that fit at least this many people */
  minCapacity?: number;
  /** rooms that have every item */
  equipment?: readonly Equipment[];
}

export function filterRooms(rooms: readonly Room[], search: RoomSearch): Room[] {
  const q = search.q?.trim().toLocaleLowerCase();
  return rooms.filter(
    (room) =>
      (!q || room.name.toLocaleLowerCase().includes(q)) &&
      (!search.building || room.building === search.building) &&
      (search.floor === undefined || room.floor === search.floor) &&
      (search.minCapacity === undefined || room.capacity >= search.minCapacity) &&
      (search.equipment ?? []).every((item) => room.equipment.includes(item)),
  );
}
