"use server";

import { revalidatePath } from "next/cache";
import { API_URL, DEMO_USER_ID } from "@/lib/api";

export interface ActionResult {
  ok: boolean;
  message?: string;
}

async function readError(res: Response): Promise<string> {
  const body = await res.json().catch(() => null);
  return body?.error ?? body?.message ?? `Request failed (${res.status})`;
}

export async function createBookingAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const date = String(formData.get("date"));
  const start = String(formData.get("start"));
  const duration = Number(formData.get("duration"));

  // "2026-12-07" + "09:30" in office time
  const startAt = new Date(`${date}T${start}:00`);
  const endAt = new Date(startAt.getTime() + duration * 60 * 1000);

  const res = await fetch(`${API_URL}/bookings`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-user-id": DEMO_USER_ID },
    body: JSON.stringify({
      roomId: formData.get("roomId"),
      title: formData.get("title"),
      attendees: Number(formData.get("attendees")),
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
    }),
  });
  if (!res.ok) {
    return { ok: false, message: await readError(res) };
  }

  revalidatePath("/my-bookings");
  return { ok: true, message: "Booked! You can find it under My bookings." };
}

export async function cancelBookingAction(bookingId: string): Promise<ActionResult> {
  const res = await fetch(`${API_URL}/bookings/${bookingId}/cancel`, {
    method: "POST",
    headers: { "x-user-id": DEMO_USER_ID },
  });
  if (!res.ok) {
    return { ok: false, message: await readError(res) };
  }

  revalidatePath("/my-bookings");
  return { ok: true };
}
