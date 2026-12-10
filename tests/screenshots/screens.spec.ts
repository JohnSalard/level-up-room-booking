// Screenshots for README.md (docs/screenshots). Run against a freshly migrated and seeded stack:
//   E2E_BASE_URL=http://localhost:3000 DATABASE_URL=postgres://… \
//     pnpm exec playwright test -c playwright.screens.config.ts --project screens
// With DATABASE_URL set, it first adds one booking for Ploy that starts within 15 minutes, so "Check in" shows.
import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { ROOMS, USERS, actAs } from "../e2e/helpers.ts";

const OUT = "docs/screenshots";
const KHAO_YAI = "aaaaaaaa-0000-4000-8000-000000000009";
const NAN = "aaaaaaaa-0000-4000-8000-000000000011";

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** the next Monday to Friday after today */
function nextWeekday(from = new Date(), skip = 1): Date {
  const date = new Date(from);
  let left = skip;
  while (left > 0) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0 && date.getDay() !== 6) left -= 1;
  }
  return date;
}

async function shot(page: Page, name: string, fullPage = true) {
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage, animations: "disabled" });
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  mkdirSync(OUT, { recursive: true });
  if (!process.env.DATABASE_URL) return;
  const { createPool } = await import("../../apps/api/src/db/pool.ts");
  const { PgRepository } = await import("../../apps/api/src/bookings/pg-repository.ts");
  const pool = createPool(process.env.DATABASE_URL, 1);
  const start = new Date(Math.ceil(Date.now() / (15 * 60000)) * 15 * 60000);
  await new PgRepository(pool).createBooking({
    roomId: NAN,
    userId: USERS.ploy,
    title: "Focus: release notes",
    attendees: 1,
    startAt: start,
    endAt: new Date(start.getTime() + 60 * 60000),
    notes: "Phone on silent",
  });
  await pool.end();
});

const day = dayKey(nextWeekday());

test.describe("desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });

  test("employee screens", async ({ page }) => {
    await actAs(page, USERS.ploy);
    await page.goto("/");
    await shot(page, "01-rooms");

    await page.goto(`/rooms/${ROOMS.phuket}?date=${day}`);
    await shot(page, "02-room-detail");

    await page.goto(`/find?date=${day}&start=16:00&duration=60&attendees=6&equipment=video`);
    await expect(page.getByRole("heading", { name: /free room|No room is free/ })).toBeVisible();
    await shot(page, "03-find-a-room");

    await page.goto(`/calendar?date=${day}`);
    await shot(page, "04-day-calendar");

    await page.goto(`/rooms/${ROOMS.phuket}/week?date=${day}`);
    await shot(page, "05-room-week");
  });

  test("recurring booking with a clash", async ({ page }) => {
    const first = nextWeekday(new Date(), 15);
    const second = new Date(first);
    second.setDate(second.getDate() + 7);

    await actAs(page, USERS.ton);
    await page.goto(`/rooms/${ROOMS.phuket}/book?date=${dayKey(second)}&start=11:00&duration=60`);
    await page.getByLabel("Title").fill("Platform demo");
    await page.getByRole("button", { name: "Book room" }).click();
    await expect(page.getByRole("status")).toContainText("Booked");

    await actAs(page, USERS.ploy);
    await page.goto(`/rooms/${ROOMS.phuket}/book?date=${dayKey(first)}&start=11:00&duration=60`);
    await page.getByLabel("Title").fill("Design crit");
    await page.getByLabel("Attendees").fill("6");
    await page.getByLabel("Notes").fill("Bring the prototype on the big screen");
    await page.getByLabel("Repeat").selectOption("weekly");
    await page.getByLabel("How many times").fill("4");
    await page.getByRole("button", { name: "Book room for 4 dates" }).click();
    await expect(page.getByRole("status")).toContainText("Booked 3 of 4 dates");
    await shot(page, "06-booking-form-recurring");
  });

  test("my bookings, edit, notifications, waitlist", async ({ page }) => {
    await actAs(page, USERS.ploy);
    await page.goto("/my-bookings");
    await shot(page, "07-my-bookings");

    await page.getByRole("link", { name: /^Edit / }).nth(1).click();
    await expect(page.getByRole("button", { name: "Save changes" })).toBeVisible();
    await shot(page, "08-edit-booking");

    await page.goto("/notifications");
    await shot(page, "09-notifications");

    await page.goto("/waitlist");
    await shot(page, "10-waitlist");
  });

  test("admin screens", async ({ page }) => {
    await actAs(page, USERS.mali);
    await page.goto("/admin/rooms");
    await shot(page, "11-admin-rooms");

    await page.goto(`/admin/rooms/${KHAO_YAI}`);
    await shot(page, "12-admin-room-maintenance");

    await page.goto("/admin/dashboard?days=7");
    await shot(page, "13-admin-dashboard");

    await page.goto("/admin/audit");
    await shot(page, "14-audit-log");
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  test("rooms and my bookings on a phone", async ({ page }) => {
    await actAs(page, USERS.ploy);
    await page.goto(`/rooms/${ROOMS.pai}?date=${day}`);
    await shot(page, "15-mobile-room-detail", false); // one screen: the tabs are fixed to its bottom
    await page.goto("/my-bookings");
    await shot(page, "16-mobile-my-bookings", false); // one screen: the tabs are fixed to its bottom
  });
});
