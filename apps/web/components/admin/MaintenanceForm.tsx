"use client";

import { useActionState } from "react";
import type { ActionResult } from "@/app/actions";
import { addMaintenanceAction } from "@/app/admin/actions";

export function MaintenanceForm({ roomId, defaultStart, defaultEnd }: { roomId: string; defaultStart: string; defaultEnd: string }) {
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(addMaintenanceAction.bind(null, roomId), {
    ok: false,
  });
  return (
    <form action={formAction} className="form">
      <div className="row">
        <label>
          From
          <input type="datetime-local" name="startAt" required step={900} defaultValue={defaultStart} />
        </label>
        <label>
          Until
          <input type="datetime-local" name="endAt" required step={900} defaultValue={defaultEnd} />
        </label>
      </div>
      <label>
        Reason
        <input name="reason" required maxLength={200} placeholder="Projector replacement" />
      </label>
      {state.message && (
        <p role="status" className={state.ok ? "success" : "error"}>
          {state.message}
        </p>
      )}
      <div>
        <button type="submit" className="button" disabled={pending}>
          {pending ? "Blocking…" : "Block the room"}
        </button>
      </div>
    </form>
  );
}
