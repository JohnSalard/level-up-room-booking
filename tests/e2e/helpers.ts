import type { Page } from "@playwright/test";

// Seeded by db/migrations/004 and 013
export const USERS = {
  ploy: "11111111-1111-4111-8111-111111111111",
  ton: "22222222-2222-4222-8222-222222222222",
  mali: "33333333-3333-4333-8333-333333333333",
} as const;

export const ROOMS = {
  phuket: "aaaaaaaa-0000-4000-8000-000000000002",
  sukhothai: "aaaaaaaa-0000-4000-8000-000000000003",
  pai: "aaaaaaaa-0000-4000-8000-000000000008",
  samui: "aaaaaaaa-0000-4000-8000-000000000010",
} as const;

/** Acts as a seeded user, the same way the "Acting as" switcher does (a cookie, there is no login). */
export async function actAs(page: Page, userId: string) {
  const baseURL = currentOrigin(page);
  await page.context().addCookies([{ name: "demo_user_id", value: userId, url: baseURL }]);
}

function currentOrigin(page: Page): string {
  const url = page.url();
  return url.startsWith("http") ? new URL(url).origin : (process.env.E2E_BASE_URL ?? "http://localhost:3000");
}

/** A random weekday 100 to 400 days out, so reruns rarely meet their own bookings. */
export function farWeekday(): string {
  const date = new Date(Date.now() + (100 + Math.floor(Math.random() * 300)) * 24 * 60 * 60 * 1000);
  while (date.getDay() === 0 || date.getDay() === 6) date.setDate(date.getDate() + 1);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mm}-${dd}`;
}

export const uniqueTitle = (prefix: string) => `${prefix} ${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
