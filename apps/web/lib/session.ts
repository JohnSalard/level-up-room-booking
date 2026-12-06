import { cookies } from "next/headers";
import { DEMO_USER_ID, getMe } from "./api";
import type { User } from "./types";

/** cookie set by the user switcher in the header (demo only, there is no login) */
export const USER_COOKIE = "demo_user_id";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUserId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** the demo user this request acts as */
export async function currentUserId(): Promise<string> {
  const value = (await cookies()).get(USER_COOKIE)?.value;
  return isUserId(value) ? value : DEMO_USER_ID;
}

export async function currentUser(): Promise<User | null> {
  return getMe(await currentUserId());
}

/**
 * The current user's id when they are an admin, otherwise null. Admin pages render nothing then:
 * app/admin/layout.tsx shows the "Admins only" message, and the API checks the role again anyway.
 */
export async function adminUserId(): Promise<string | null> {
  const user = await currentUser();
  return user?.role === "admin" ? user.id : null;
}
