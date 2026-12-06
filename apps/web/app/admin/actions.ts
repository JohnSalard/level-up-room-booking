"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/app/actions";
import { callApi, errorMessage } from "@/lib/api";
import { pickEquipment } from "@/lib/equipment";
import { currentUserId } from "@/lib/session";
import type { Room } from "@/lib/types";

function text(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

/** Creates a room (roomId null) or saves the edit form of one. The API checks that the user is an admin. */
export async function saveRoomAction(roomId: string | null, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const body: Record<string, unknown> = {
    name: text(formData, "name"),
    building: text(formData, "building"),
    floor: Number(text(formData, "floor")),
    capacity: Number(text(formData, "capacity")),
    equipment: pickEquipment(formData.getAll("equipment")),
    description: text(formData, "description"),
  };
  if (roomId) body.isActive = formData.get("isActive") === "on";

  const userId = await currentUserId();
  const result = roomId
    ? await callApi<Room>("PATCH", `/admin/rooms/${encodeURIComponent(roomId)}`, { userId, body })
    : await callApi<Room>("POST", "/admin/rooms", { userId, body });
  if (!result.ok) return { ok: false, message: errorMessage(result) };

  revalidatePath("/", "layout");
  if (!roomId) redirect(`/admin/rooms/${result.body.id}?created=1`);
  return { ok: true, message: "Saved" };
}

export async function setRoomActiveAction(roomId: string, isActive: boolean): Promise<ActionResult> {
  const result = await callApi("PATCH", `/admin/rooms/${encodeURIComponent(roomId)}`, {
    userId: await currentUserId(),
    body: { isActive },
  });
  if (!result.ok) return { ok: false, message: errorMessage(result) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addMaintenanceAction(roomId: string, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const startAt = new Date(text(formData, "startAt"));
  const endAt = new Date(text(formData, "endAt"));
  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
    return { ok: false, message: "Pick a start and an end" };
  }
  const result = await callApi("POST", "/admin/maintenance", {
    userId: await currentUserId(),
    body: { roomId, startAt: startAt.toISOString(), endAt: endAt.toISOString(), reason: text(formData, "reason") },
  });
  if (!result.ok) return { ok: false, message: errorMessage(result) };
  revalidatePath("/", "layout");
  return { ok: true, message: "The room is blocked for that time" };
}

export async function deleteMaintenanceAction(blockId: string): Promise<ActionResult> {
  const result = await callApi("DELETE", `/admin/maintenance/${encodeURIComponent(blockId)}`, {
    userId: await currentUserId(),
  });
  if (!result.ok) return { ok: false, message: errorMessage(result) };
  revalidatePath("/", "layout");
  return { ok: true };
}
