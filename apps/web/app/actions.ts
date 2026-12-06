"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL, callApi, errorMessage, getUsers } from "@/lib/api";
import { USER_COOKIE, currentUserId, isUserId } from "@/lib/session";
import type { SeriesOccurrence, WaitlistEntry } from "@/lib/types";

export interface ActionResult {
  ok: boolean;
  message?: string;
}

export interface BookingFormResult extends ActionResult {
  /** the slot that was taken, so the form can offer the waitlist */
  conflict?: { roomId: string; startAt: string; endAt: string };
  /** per-date report of a recurring booking */
  occurrences?: SeriesOccurrence[];
}

async function readError(res: Response): Promise<string> {
  const body = await res.json().catch(() => null);
  return body?.error ?? body?.message ?? `Request failed (${res.status})`;
}

export async function createBookingAction(_prev: BookingFormResult, formData: FormData): Promise<BookingFormResult> {
  const date = String(formData.get("date"));
  const start = String(formData.get("start"));
  const duration = Number(formData.get("duration"));

  // "2026-12-07" + "09:30" in office time
  const startAt = new Date(`${date}T${start}:00`);
  const endAt = new Date(startAt.getTime() + duration * 60 * 1000);
  const userId = await currentUserId();
  const repeat = String(formData.get("repeat") ?? "none");

  if (repeat === "daily" || repeat === "weekly") {
    const series = await callApi<{ error?: string; created?: number; occurrences?: SeriesOccurrence[] }>(
      "POST",
      "/bookings/series",
      {
        userId,
        body: {
          roomId: formData.get("roomId"),
          title: formData.get("title"),
          attendees: Number(formData.get("attendees")),
          notes: formData.get("notes") ?? "",
          startAt: startAt.toISOString(),
          endAt: endAt.toISOString(),
          repeat,
          count: Number(formData.get("count")),
        },
      },
    );
    const occurrences = series.body.occurrences;
    if (!occurrences) return { ok: false, message: errorMessage(series) };
    revalidatePath("/", "layout");
    return {
      ok: series.ok,
      message: series.ok
        ? `Booked ${series.body.created} of ${occurrences.length} dates. You can find them under My bookings.`
        : errorMessage(series),
      occurrences,
    };
  }

  const res = await fetch(`${API_URL}/bookings`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-user-id": userId },
    body: JSON.stringify({
      roomId: formData.get("roomId"),
      title: formData.get("title"),
      attendees: Number(formData.get("attendees")),
      notes: formData.get("notes") ?? "",
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
    }),
  });
  if (!res.ok) {
    const body = await res.clone().json().catch(() => null);
    const conflict =
      body?.code === "BOOKING_CONFLICT"
        ? { roomId: String(formData.get("roomId")), startAt: startAt.toISOString(), endAt: endAt.toISOString() }
        : undefined;
    return { ok: false, message: await readError(res), conflict };
  }

  revalidatePath("/my-bookings");
  revalidatePath("/", "layout");
  return { ok: true, message: "Booked! You can find it under My bookings." };
}

export async function cancelBookingAction(bookingId: string): Promise<ActionResult> {
  const res = await fetch(`${API_URL}/bookings/${bookingId}/cancel`, {
    method: "POST",
    headers: { "x-user-id": await currentUserId() },
  });
  if (!res.ok) {
    return { ok: false, message: await readError(res) };
  }

  revalidatePath("/my-bookings");
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---- edit, check-in, waitlist, favourites, notifications, demo user ----

/** Saves the edit form. On success it goes back to My bookings. */
export async function updateBookingAction(bookingId: string, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const date = String(formData.get("date"));
  const start = String(formData.get("start"));
  const duration = Number(formData.get("duration"));
  const startAt = new Date(`${date}T${start}:00`);
  if (Number.isNaN(startAt.getTime()) || !Number.isFinite(duration)) {
    return { ok: false, message: "Pick a valid date, start and duration" };
  }
  const endAt = new Date(startAt.getTime() + duration * 60 * 1000);

  const result = await callApi("PATCH", `/bookings/${encodeURIComponent(bookingId)}`, {
    userId: await currentUserId(),
    body: {
      roomId: formData.get("roomId"),
      title: formData.get("title"),
      attendees: Number(formData.get("attendees")),
      notes: formData.get("notes") ?? "",
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
    },
  });
  if (!result.ok) return { ok: false, message: errorMessage(result) };
  revalidatePath("/", "layout");
  redirect("/my-bookings?updated=1");
}

export async function checkInAction(bookingId: string): Promise<ActionResult> {
  const result = await callApi("POST", `/bookings/${encodeURIComponent(bookingId)}/check-in`, {
    userId: await currentUserId(),
  });
  if (!result.ok) return { ok: false, message: errorMessage(result) };
  revalidatePath("/", "layout");
  return { ok: true, message: "Checked in" };
}

export async function joinWaitlistAction(roomId: string, startAt: string, endAt: string): Promise<ActionResult> {
  const result = await callApi<WaitlistEntry & { position: number }>("POST", "/me/waitlist", {
    userId: await currentUserId(),
    body: { roomId, startAt, endAt },
  });
  if (!result.ok) return { ok: false, message: errorMessage(result) };
  revalidatePath("/", "layout");
  const position = result.body.position;
  return {
    ok: true,
    message: `You are number ${position} on the waitlist. We will tell you here if the slot opens up.`,
  };
}

export async function leaveWaitlistAction(entryId: string): Promise<ActionResult> {
  const result = await callApi("DELETE", `/me/waitlist/${encodeURIComponent(entryId)}`, { userId: await currentUserId() });
  if (!result.ok) return { ok: false, message: errorMessage(result) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setFavouriteAction(roomId: string, favourite: boolean): Promise<ActionResult> {
  const result = await callApi(favourite ? "PUT" : "DELETE", `/me/favourites/${encodeURIComponent(roomId)}`, {
    userId: await currentUserId(),
  });
  if (!result.ok) return { ok: false, message: errorMessage(result) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function markNotificationReadAction(notificationId: string): Promise<ActionResult> {
  const result = await callApi("POST", `/me/notifications/${encodeURIComponent(notificationId)}/read`, {
    userId: await currentUserId(),
  });
  if (!result.ok) return { ok: false, message: errorMessage(result) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  const result = await callApi("POST", "/me/notifications/read-all", { userId: await currentUserId() });
  if (!result.ok) return { ok: false, message: errorMessage(result) };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** "/rooms?x=1" stays, anything that could leave the site becomes "/" */
function safeReturnPath(value: FormDataEntryValue | null): string {
  const path = typeof value === "string" ? value : "/";
  return path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\") ? path : "/";
}

/** Demo user switcher: remembers who the web acts as. There is no login, so no password either. */
export async function switchUserAction(formData: FormData): Promise<void> {
  const userId = formData.get("userId");
  const users = await getUsers();
  if (isUserId(userId) && users.some((user) => user.id === userId)) {
    (await cookies()).set(USER_COOKIE, userId, { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30 });
  }
  revalidatePath("/", "layout");
  redirect(safeReturnPath(formData.get("returnTo")));
}
