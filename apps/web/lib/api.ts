import type { Booking, Room } from "./types";

export const API_URL = process.env.API_URL ?? "http://localhost:4000";

// There is no login yet: every request acts as the demo user (Ploy).
export const DEMO_USER_ID = process.env.DEMO_USER_ID ?? "11111111-1111-4111-8111-111111111111";

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`GET ${path} failed with ${res.status}`);
  }
  return (await res.json()) as T;
}

export function getRooms(): Promise<Room[]> {
  return get<Room[]>("/rooms");
}

export async function getRoom(id: string): Promise<Room | null> {
  const res = await fetch(`${API_URL}/rooms/${id}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /rooms/${id} failed with ${res.status}`);
  return (await res.json()) as Room;
}

export function getMyBookings(): Promise<Booking[]> {
  return get<Booking[]>(`/bookings?userId=${DEMO_USER_ID}`);
}

export function getRoomBookings(roomId: string, date: string): Promise<Booking[]> {
  return get<Booking[]>(`/bookings?roomId=${roomId}&date=${date}`);
}
