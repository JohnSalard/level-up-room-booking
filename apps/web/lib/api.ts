import type {
  AuditEntry,
  Availability,
  Booking,
  DaySchedule,
  MaintenanceBlock,
  NotificationList,
  Room,
  RoomSchedule,
  RoomWeek,
  UsageStats,
  User,
  WaitlistEntry,
} from "./types";

export const API_URL = process.env.API_URL ?? "http://localhost:4000";

// There is no login yet: the web acts as a demo user, Ploy unless the switcher in the header picked another
// one (see lib/session.ts). The API trusts the x-user-id header.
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

export function getMyBookings(userId: string = DEMO_USER_ID): Promise<Booking[]> {
  return get<Booking[]>(`/bookings?userId=${userId}`);
}

export function getRoomBookings(roomId: string, date: string): Promise<Booking[]> {
  return get<Booking[]>(`/bookings?roomId=${roomId}&date=${date}`);
}

// ---- calls added with the catalogue, calendar, waitlist and admin features ----

type Query = Record<string, string | number | boolean | readonly string[] | undefined>;

function withQuery(path: string, query: Query = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length > 0) params.set(key, value.join(","));
    } else {
      params.set(key, String(value));
    }
  }
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}

function segment(value: string): string {
  return encodeURIComponent(value);
}

export interface ApiResult<T = unknown> {
  ok: boolean;
  status: number;
  body: T;
  headers: Headers;
}

/** Calls the API as `userId` (sent as x-user-id). Never throws for HTTP errors. */
export async function callApi<T = unknown>(
  method: string,
  path: string,
  options: { userId?: string; body?: unknown } = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {};
  if (options.userId) headers["x-user-id"] = options.userId;
  if (options.body !== undefined) headers["content-type"] = "application/json";
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    cache: "no-store",
  });
  const text = await res.text();
  let body: unknown = text;
  if ((res.headers.get("content-type") ?? "").includes("json") && text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  return { ok: res.ok, status: res.status, body: body as T, headers: res.headers };
}

/** the error text of a failed call, whatever shape the endpoint uses */
export function errorMessage(result: ApiResult): string {
  const body = result.body as { error?: string; message?: string } | string | null;
  if (body && typeof body === "object") return body.error ?? body.message ?? `Request failed (${result.status})`;
  if (typeof body === "string" && body) return body;
  return `Request failed (${result.status})`;
}

async function read<T>(path: string, userId?: string): Promise<T> {
  const result = await callApi<T>("GET", path, { userId });
  if (!result.ok) throw new Error(`GET ${path} failed with ${result.status}: ${errorMessage(result)}`);
  return result.body;
}

async function readOrNull<T>(path: string, userId?: string): Promise<T | null> {
  const result = await callApi<T>("GET", path, { userId });
  if (result.status === 404 || result.status === 403) return null;
  if (!result.ok) throw new Error(`GET ${path} failed with ${result.status}: ${errorMessage(result)}`);
  return result.body;
}

export interface RoomSearch {
  q?: string;
  building?: string;
  floor?: string;
  capacity?: string;
  equipment?: readonly string[];
}

export function searchRooms(search: RoomSearch): Promise<Room[]> {
  return read<Room[]>(withQuery("/rooms", { ...search }));
}

/** every room, disabled ones too (to show names of old bookings) */
export function getAllRooms(): Promise<Room[]> {
  return read<Room[]>(withQuery("/rooms", { includeInactive: true }));
}

export function getUsers(): Promise<User[]> {
  return read<User[]>("/users");
}

export function getMe(userId: string): Promise<User | null> {
  return readOrNull<User>("/me", userId).catch(() => null);
}

export function getRoomSchedule(roomId: string, date?: string): Promise<RoomSchedule | null> {
  return readOrNull<RoomSchedule>(withQuery(`/rooms/${segment(roomId)}/schedule`, { date }));
}

export function getRoomWeek(roomId: string, start?: string): Promise<RoomWeek | null> {
  return readOrNull<RoomWeek>(withQuery(`/rooms/${segment(roomId)}/week`, { start }));
}

export function getDaySchedule(date?: string): Promise<DaySchedule> {
  return read<DaySchedule>(withQuery("/schedule/day", { date }));
}

export function findAvailability(query: {
  startAt: string;
  endAt: string;
  attendees: number;
  equipment: readonly string[];
}): Promise<ApiResult<Availability>> {
  return callApi<Availability>("GET", withQuery("/availability", query));
}

/** all my bookings, whatever their status */
export function getMyBookingHistory(userId: string): Promise<Booking[]> {
  return read<Booking[]>("/me/bookings", userId);
}

export function getBooking(id: string, userId: string): Promise<Booking | null> {
  return readOrNull<Booking>(`/bookings/${segment(id)}`, userId);
}

export async function getFavouriteRoomIds(userId: string): Promise<string[]> {
  return (await read<{ roomIds: string[] }>("/me/favourites", userId)).roomIds;
}

export function getMyWaitlist(userId: string): Promise<WaitlistEntry[]> {
  return read<WaitlistEntry[]>("/me/waitlist", userId);
}

export function getNotifications(userId: string, limit = 20): Promise<NotificationList> {
  return read<NotificationList>(withQuery("/me/notifications", { limit }), userId);
}

export function getAdminRooms(userId: string): Promise<Room[]> {
  return read<Room[]>("/admin/rooms", userId);
}

export function getMaintenance(userId: string, roomId?: string): Promise<MaintenanceBlock[]> {
  return read<MaintenanceBlock[]>(withQuery("/admin/maintenance", { roomId }), userId);
}

export function getUsageStats(userId: string, days: number): Promise<UsageStats> {
  return read<UsageStats>(withQuery("/admin/stats", { days }), userId);
}

export function getAuditLog(userId: string, limit = 100): Promise<AuditEntry[]> {
  return read<AuditEntry[]>(withQuery("/admin/audit", { limit }), userId);
}
