/// <reference lib="dom" />
// Walkthrough video for README.md (docs/video/room-booking-tour.webm). Needs a freshly migrated, seeded stack:
//   E2E_BASE_URL=http://localhost:3000 DATABASE_URL=postgres://… \
//     pnpm exec playwright test -c playwright.screens.config.ts --project tour
// Headless video has no mouse pointer, so the page draws one, and a caption names each step.
import { mkdirSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { ROOMS, USERS } from "../e2e/helpers.ts";

const OUT = "docs/video";
const NAN = "aaaaaaaa-0000-4000-8000-000000000011";

const POINTER = `(() => {
  const ID = "__tour_pointer";
  const install = () => {
    if (document.getElementById(ID)) return;
    const el = document.createElement("div");
    el.id = ID;
    el.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M5 2.5l13 8.6-5.7 1.4-3.1 5.9z" fill="#111827" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    Object.assign(el.style, { position: "fixed", left: "-40px", top: "-40px", zIndex: "2147483647", pointerEvents: "none" });
    const saved = JSON.parse(sessionStorage.getItem(ID) || "null");
    const place = (x, y) => { el.style.left = (x - 5) + "px"; el.style.top = (y - 3) + "px"; };
    if (saved) place(saved.x, saved.y);
    document.documentElement.appendChild(el);
    addEventListener("mousemove", (e) => { place(e.clientX, e.clientY); sessionStorage.setItem(ID, JSON.stringify({ x: e.clientX, y: e.clientY })); }, true);
    addEventListener("mousedown", (e) => {
      const ring = document.createElement("div");
      Object.assign(ring.style, { position: "fixed", left: (e.clientX - 14) + "px", top: (e.clientY - 14) + "px", width: "28px", height: "28px",
        borderRadius: "50%", border: "3px solid #f2a900", zIndex: "2147483646", pointerEvents: "none", transition: "transform .4s, opacity .4s" });
      document.documentElement.appendChild(ring);
      requestAnimationFrame(() => { ring.style.transform = "scale(1.8)"; ring.style.opacity = "0"; });
      setTimeout(() => ring.remove(), 450);
    }, true);
  };
  addEventListener("load", () => setTimeout(install, 300));
})();`;

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function nextWeekday(skip = 1): Date {
  const date = new Date();
  let left = skip;
  while (left > 0) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0 && date.getDay() !== 6) left -= 1;
  }
  return date;
}

const pause = (page: Page, ms = 1100) => page.waitForTimeout(ms);

/** a caption bar at the bottom of the screen; drawn again after every page load */
async function caption(page: Page, text: string) {
  await page.evaluate((value) => {
    let bar = document.getElementById("__tour_caption");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "__tour_caption";
      Object.assign(bar.style, {
        position: "fixed", left: "50%", bottom: "22px", transform: "translateX(-50%)", zIndex: "2147483645",
        background: "rgba(17,24,39,.88)", color: "#fff", padding: "10px 18px", borderRadius: "10px",
        font: "600 17px system-ui, sans-serif", pointerEvents: "none", maxWidth: "80vw", textAlign: "center",
      });
      document.documentElement.appendChild(bar);
    }
    bar.textContent = value;
  }, text);
}

async function pointAt(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 22 });
  await page.waitForTimeout(250);
}

async function click(page: Page, target: Locator, wait = 1100) {
  await pointAt(page, target);
  await target.click();
  await page.waitForLoadState("networkidle");
  await pause(page, wait);
}

async function type(page: Page, target: Locator, text: string) {
  await pointAt(page, target);
  await target.click();
  await target.press("ControlOrMeta+A");
  await target.pressSequentially(text, { delay: 55 });
  await pause(page, 300);
}

async function choose(page: Page, target: Locator, value: string) {
  await pointAt(page, target);
  await target.selectOption(value);
  await pause(page, 500);
}

async function scrollTo(page: Page, target: Locator, wait = 900) {
  await target.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
  await pause(page, wait);
}

async function actAs(page: Page, userId: string, label: string) {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await caption(page, `Switching to ${label}`);
  await pause(page, 500);
  await choose(page, page.getByLabel("Acting as"), userId);
  await click(page, page.getByRole("button", { name: "Switch" }), 600);
  await caption(page, `Acting as ${label} (demo user switcher, no login)`);
  await pause(page, 1200);
}

test.describe.configure({ mode: "serial" });

const first = nextWeekday(15);
const second = new Date(first);
second.setDate(second.getDate() + 7);
const workshopDay = dayKey(nextWeekday(16));
const tomorrow = dayKey(nextWeekday(1));

test.beforeAll(async ({ browser }, testInfo) => {
  mkdirSync(OUT, { recursive: true });
  if (process.env.DATABASE_URL) {
    // a booking of Ploy's that starts within 15 minutes, so "Check in" is open during the tour
    const { createPool } = await import("../../apps/api/src/db/pool.ts");
    const { PgRepository } = await import("../../apps/api/src/bookings/pg-repository.ts");
    const pool = createPool(process.env.DATABASE_URL, 1);
    const start = new Date(Math.ceil(Date.now() / (15 * 60000)) * 15 * 60000);
    await new PgRepository(pool).createBooking({
      roomId: NAN,
      userId: USERS.ploy,
      title: "Focus: quarterly plan",
      attendees: 1,
      startAt: start,
      endAt: new Date(start.getTime() + 60 * 60000),
    });
    await pool.end();
  }
  // Ton holds two slots the tour runs into (not recorded)
  const baseURL = testInfo.project.use.baseURL as string;
  const context = await browser.newContext({ baseURL });
  await context.addCookies([{ name: "demo_user_id", value: USERS.ton, url: baseURL }]);
  const page = await context.newPage();
  for (const [room, day, start, title] of [
    [ROOMS.phuket, dayKey(second), "15:00", "Platform review"],
    [ROOMS.sukhothai, workshopDay, "14:00", "Customer workshop"],
  ]) {
    await page.goto(`/rooms/${room}/book?date=${day}&start=${start}&duration=60`);
    await page.getByLabel("Title").fill(title);
    await page.getByRole("button", { name: "Book room" }).click();
    await expect(page.getByRole("status")).toContainText("Booked");
  }
  await context.close();
});

test("walkthrough video", async ({ browser }, testInfo) => {
  test.setTimeout(8 * 60_000);
  const baseURL = testInfo.project.use.baseURL as string;
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 1440, height: 900 },
    locale: "en-GB",
    timezoneId: "Asia/Bangkok",
    recordVideo: { dir: testInfo.outputPath("video"), size: { width: 1440, height: 900 } },
  });
  await context.addInitScript(POINTER);
  await context.addCookies([{ name: "demo_user_id", value: USERS.ploy, url: baseURL }]);
  const page = await context.newPage();
  page.on("dialog", (dialog) => dialog.accept());
  await page.mouse.move(720, 450);

  // 1. rooms catalogue
  await page.goto("/");
  await caption(page, "Rooms catalogue: 12 rooms in two buildings, with seats, floor and equipment");
  await pause(page, 1800);
  await scrollTo(page, page.getByRole("heading", { name: "Samui" }), 1000);
  await scrollTo(page, page.getByRole("heading", { name: "Meeting rooms" }), 600);
  await caption(page, "Filter by seats and equipment, or search by name");
  await type(page, page.getByLabel("Seats for"), "8");
  await click(page, page.getByRole("checkbox", { name: "Video call" }), 300);
  await click(page, page.getByRole("button", { name: "Apply filters" }), 1500);
  await click(page, page.getByRole("button", { name: "Add Sukhothai to favourites" }), 900);
  await caption(page, "Star a room to keep it in your favourites");
  await pause(page, 1200);
  await click(page, page.getByRole("link", { name: "Clear" }), 900);

  // 2. room page
  await click(page, page.getByRole("link", { name: "Details of Phuket" }), 600);
  await caption(page, "Room page: the day's timeline and the next free half hour");
  await pause(page, 1400);
  await click(page, page.getByRole("link", { name: "Next day" }), 900);
  await pointAt(page, page.locator(".track").first());
  await pause(page, 1200);
  await click(page, page.getByRole("link", { name: "Week view" }), 600);
  await caption(page, "Week view of one room: click a free hour to book it");
  await pause(page, 2000);

  // 3. day calendar
  await click(page, page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Calendar" }), 400);
  await caption(page, "Calendar: every room by hour for one day");
  await click(page, page.getByRole("link", { name: "Next day" }), 1800);

  // 4. availability finder
  await click(page, page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Find a room" }), 400);
  await caption(page, "Find a room: when, how long, how many people, what you need");
  await page.getByLabel("Day").fill(tomorrow);
  await choose(page, page.getByLabel("From"), "16:00");
  await choose(page, page.getByLabel("Length"), "60");
  await type(page, page.getByLabel("People"), "6");
  await click(page, page.getByRole("checkbox", { name: "Video call" }), 300);
  await click(page, page.getByRole("button", { name: "Find rooms" }), 900);
  await caption(page, "Free rooms that fit, and busy ones with the reason");
  await scrollTo(page, page.getByRole("heading", { name: "Fits, but busy then" }), 1800);

  // 5. recurring booking with a clash
  await page.goto(`/rooms/${ROOMS.phuket}/book?date=${dayKey(first)}&start=15:00&duration=60`);
  await caption(page, "Book a room with notes, repeating every week");
  await pause(page, 900);
  await type(page, page.getByLabel("Title"), "Design crit");
  await type(page, page.getByLabel("Attendees"), "6");
  await type(page, page.getByLabel("Notes"), "Prototype on the big screen");
  await choose(page, page.getByLabel("Repeat"), "weekly");
  await type(page, page.getByLabel("How many times"), "4");
  await click(page, page.getByRole("button", { name: "Book room for 4 dates" }), 600);
  await expect(page.getByRole("status")).toContainText("Booked 3 of 4 dates");
  await caption(page, "Each date is booked if it is free; the clash is reported with the reason");
  await scrollTo(page, page.getByRole("heading", { name: "Dates" }), 2600);

  // 6. my bookings: check in, edit, exports
  await click(page, page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "My bookings" }), 400);
  await caption(page, "My bookings: check in from 15 minutes before the start");
  const focus = page.getByRole("listitem").filter({ hasText: "Focus: quarterly plan" }).first();
  await click(page, focus.getByRole("button", { name: "Check in" }), 1500);
  await caption(page, "Without a check-in the room is released 15 minutes after the start");
  await pause(page, 1200);
  const csv = page.waitForEvent("download");
  await click(page, page.getByRole("link", { name: "Export CSV" }), 300);
  await caption(page, `Exported ${(await csv).suggestedFilename()}`);
  await pause(page, 1200);
  const crit = page.getByRole("listitem").filter({ hasText: "Design crit" }).first();
  await scrollTo(page, crit, 600);
  const ics = page.waitForEvent("download");
  await click(page, crit.getByRole("link", { name: /to your calendar/ }), 300);
  await caption(page, `Added to your calendar: ${(await ics).suggestedFilename()}`);
  await pause(page, 1200);
  await click(page, crit.getByRole("link", { name: /^Edit / }), 600);
  await caption(page, "Edit or move a booking: the same rules apply again");
  await type(page, page.getByLabel("Title"), "Design crit (moved)");
  await choose(page, page.getByLabel("Start"), "16:00");
  await click(page, page.getByRole("button", { name: "Save changes" }), 1600);

  // 7. waitlist on a taken slot
  await page.goto(`/rooms/${ROOMS.sukhothai}/book?date=${workshopDay}&start=14:00&duration=60`);
  await caption(page, "Sukhothai is taken at 14:00 by Ton");
  await type(page, page.getByLabel("Title"), "Team offsite prep");
  await click(page, page.getByRole("button", { name: "Book room" }), 800);
  await caption(page, "Join the waitlist for the taken slot");
  await click(page, page.getByRole("button", { name: "Join the waitlist" }), 1800);
  await click(page, page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Waitlist" }), 400);
  await caption(page, "Your waitlist");
  await pause(page, 1600);

  // 8. Ton cancels, Ploy gets a notification
  await actAs(page, USERS.ton, "Ton");
  await click(page, page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "My bookings" }), 400);
  const workshop = page.getByRole("listitem").filter({ hasText: "Customer workshop" });
  await scrollTo(page, workshop, 800);
  await caption(page, "Ton cancels the workshop");
  await click(page, workshop.getByRole("button", { name: "Cancel" }), 1200);
  await actAs(page, USERS.ploy, "Ploy");
  await caption(page, "The bell shows Ploy's unread notifications");
  await click(page, page.getByRole("link", { name: /^Notifications,/ }), 400);
  await caption(page, "The first person on the waitlist is told the slot is free");
  await pause(page, 1600);
  const free = page.getByRole("listitem").filter({ hasText: "Sukhothai is free" }).first();
  await click(page, free.getByRole("link", { name: "Book it" }), 400);
  await caption(page, "The link opens the form with the slot filled in");
  await type(page, page.getByLabel("Title"), "Team offsite prep");
  await click(page, page.getByRole("button", { name: "Book room" }), 1600);

  // 9. admin
  await actAs(page, USERS.mali, "Mali, an admin");
  await click(page, page.getByRole("link", { name: "Admin", exact: true }), 400);
  await caption(page, "Usage dashboard: bookings, utilisation per room, busiest hours, no-show rate");
  await pause(page, 2200);
  await click(page, page.getByRole("link", { name: "30 days" }), 1400);
  await click(page, page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Rooms" }), 400);
  await caption(page, "Manage rooms: add, edit, close and reopen");
  await pause(page, 1600);
  await click(page, page.getByRole("link", { name: "Edit Khao Yai" }), 400);
  await caption(page, "Block a room for maintenance");
  await page.getByLabel("From").fill(`${tomorrow}T12:15`);
  await page.getByLabel("Until").fill(`${tomorrow}T13:15`);
  await type(page, page.getByLabel("Reason"), "Air-con service");
  await click(page, page.getByRole("button", { name: "Block the room" }), 1600);
  await click(page, page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Audit log" }), 400);
  await caption(page, "Audit log: every booking change, who made it and when");
  await pause(page, 2600);

  const video = page.video();
  await context.close();
  await video?.saveAs(`${OUT}/room-booking-tour.webm`);
});
