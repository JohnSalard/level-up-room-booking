import Link from "next/link";
import { RoomCard } from "@/components/RoomCard";
import { getFavouriteRoomIds, getRooms, searchRooms } from "@/lib/api";
import { EQUIPMENT, pickEquipment } from "@/lib/equipment";
import { currentUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
const wholeNumber = (value: string) => (/^\d{1,3}$/.test(value) ? value : "");

export default async function RoomsPage({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const search = {
    q: one(params.q).slice(0, 60),
    building: one(params.building).slice(0, 60),
    floor: wholeNumber(one(params.floor)),
    capacity: wholeNumber(one(params.capacity)),
    equipment: pickEquipment(params.equipment),
  };
  const favouritesOnly = one(params.favourites) === "1";
  const userId = await currentUserId();

  const [allRooms, matching, favouriteIds] = await Promise.all([getRooms(), searchRooms(search), getFavouriteRoomIds(userId)]);
  const favourites = new Set(favouriteIds);
  const rooms = favouritesOnly ? matching.filter((room) => favourites.has(room.id)) : matching;
  const buildings = [...new Set(allRooms.map((room) => room.building))].sort();
  const floors = [...new Set(allRooms.map((room) => room.floor))].sort((a, b) => a - b);
  const filtered = Boolean(search.q || search.building || search.floor || search.capacity || search.equipment.length || favouritesOnly);

  return (
    <>
      <h1>Meeting rooms</h1>
      <p className="muted">Pick a room to see what is booked and reserve a slot.</p>

      <form className="card filters" role="search" aria-label="Filter rooms">
        <label className="field grow">
          Search by name
          <input type="search" name="q" defaultValue={search.q} placeholder="e.g. Phuket" />
        </label>
        <label className="field">
          Building
          <select name="building" defaultValue={search.building}>
            <option value="">Any building</option>
            {buildings.map((building) => (
              <option key={building}>{building}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Floor
          <select name="floor" defaultValue={search.floor}>
            <option value="">Any floor</option>
            {floors.map((floor) => (
              <option key={floor} value={floor}>
                Floor {floor}
              </option>
            ))}
          </select>
        </label>
        <label className="field narrow">
          Seats for
          <input type="number" name="capacity" min={1} max={200} defaultValue={search.capacity} placeholder="Any" />
        </label>
        <fieldset className="field checks">
          <legend>Equipment</legend>
          {EQUIPMENT.map((item) => (
            <label key={item.value} className="check">
              <input type="checkbox" name="equipment" value={item.value} defaultChecked={search.equipment.includes(item.value)} />
              {item.label}
            </label>
          ))}
          <label className="check">
            <input type="checkbox" name="favourites" value="1" defaultChecked={favouritesOnly} />
            Favourites only
          </label>
        </fieldset>
        <div className="filter-actions">
          <button type="submit" className="button">
            Apply filters
          </button>
          {filtered && (
            <Link href="/" className="button ghost">
              Clear
            </Link>
          )}
        </div>
      </form>

      <p className="muted result-count" aria-live="polite">
        {rooms.length === 1 ? "1 room" : `${rooms.length} rooms`}
        {filtered ? " match your filters" : ""}
      </p>

      {rooms.length === 0 ? (
        <div className="card empty">
          <p>No room matches these filters.</p>
          <Link href="/">Show every room</Link>
        </div>
      ) : (
        <ul className="room-grid">
          {rooms.map((room) => (
            <RoomCard key={room.id} room={room} favourite={favourites.has(room.id)} />
          ))}
        </ul>
      )}
    </>
  );
}
