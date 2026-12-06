"use client";

import { useActionState } from "react";
import type { ActionResult } from "@/app/actions";
import { saveRoomAction } from "@/app/admin/actions";
import { EQUIPMENT } from "@/lib/equipment";
import type { Room } from "@/lib/types";

/** Create a room (no `room`) or edit one. */
export function RoomForm({ room, buildings }: { room?: Room; buildings: string[] }) {
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(saveRoomAction.bind(null, room?.id ?? null), {
    ok: false,
  });
  const prefix = room ? `room-${room.id}` : "new-room";

  return (
    <form action={formAction} className="form">
      <div className="row">
        <label className="grow">
          Name
          <input name="name" required maxLength={60} defaultValue={room?.name} />
        </label>
        <label className="grow">
          Building
          <input name="building" required maxLength={60} defaultValue={room?.building} list={`${prefix}-buildings`} />
          <datalist id={`${prefix}-buildings`}>
            {buildings.map((building) => (
              <option key={building} value={building} />
            ))}
          </datalist>
        </label>
      </div>
      <div className="row">
        <label>
          Floor
          <input name="floor" type="number" required min={-5} max={200} defaultValue={room?.floor ?? 1} />
        </label>
        <label>
          Seats
          <input name="capacity" type="number" required min={1} max={500} defaultValue={room?.capacity ?? 4} />
        </label>
      </div>
      <fieldset className="checks">
        <legend>Equipment</legend>
        {EQUIPMENT.map((item) => (
          <label key={item.value} className="check">
            <input type="checkbox" name="equipment" value={item.value} defaultChecked={room?.equipment.includes(item.value)} />
            {item.label}
          </label>
        ))}
      </fieldset>
      <label>
        Description
        <textarea name="description" rows={2} maxLength={500} defaultValue={room?.description} />
      </label>
      {room && (
        <label className="check">
          <input type="checkbox" name="isActive" defaultChecked={room.isActive} />
          Open for booking
        </label>
      )}
      {state.message && (
        <p role="status" className={state.ok ? "success" : "error"}>
          {state.message}
        </p>
      )}
      <div>
        <button type="submit" className="button" disabled={pending}>
          {pending ? "Saving…" : room ? "Save room" : "Add room"}
        </button>
      </div>
    </form>
  );
}
