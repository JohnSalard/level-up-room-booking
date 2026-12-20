import { expect, test } from "@playwright/test";
import { ROOMS, USERS, actAs, farWeekday, uniqueTitle } from "./helpers.ts";

test("books a weekly meeting and reports every date", async ({ page }) => {
  await actAs(page, USERS.ploy);
  const title = uniqueTitle("Guild");
  await page.goto(`/rooms/${ROOMS.sukhothai}/book`);
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Date").fill(farWeekday());
  await page.getByLabel("Start").selectOption("08:00");
  await page.getByLabel("Duration").selectOption("60");
  await page.getByLabel("Repeat").selectOption("weekly");
  await page.getByLabel("How many times").fill("3");
  await page.getByRole("button", { name: "Book room for 3 dates" }).click();

  await expect(page.getByRole("status")).toContainText("Booked 3 of 3 dates");
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(4);
});

test("edits a booking from My bookings", async ({ page }) => {
  await actAs(page, USERS.ploy);
  const title = uniqueTitle("Draft");
  await page.goto(`/rooms/${ROOMS.phuket}/book`);
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Date").fill(farWeekday());
  await page.getByLabel("Start").selectOption("16:00");
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByRole("status")).toContainText("Booked");

  await page.goto("/my-bookings");
  await page.getByRole("link", { name: `Edit ${title}` }).click();
  await page.getByLabel("Title").fill(`${title} (final)`);
  await page.getByLabel("Notes").fill("Bring the roadmap");
  await page.getByRole("button", { name: "Save changes" }).click();

  await expect(page.getByText("Your booking was updated.")).toBeVisible();
  const row = page.getByRole("listitem").filter({ hasText: `${title} (final)` });
  await expect(row).toContainText("Bring the roadmap");
  await expect(row.getByRole("link", { name: /to your calendar/ })).toHaveAttribute("href", /\/ics$/);
});

test("moves a booking to a free time, but not onto another booking", async ({ page }) => {
  const day = farWeekday();
  const title = uniqueTitle("Movable");
  const book = async (name: string, start: string) => {
    await page.goto(`/rooms/${ROOMS.samui}/book?date=${day}&start=${start}&duration=60`);
    await page.getByLabel("Title").fill(name);
    await page.getByRole("button", { name: "Book room" }).click();
    await expect(page.getByRole("status")).toContainText("Booked");
  };

  await actAs(page, USERS.ton);
  await book(uniqueTitle("In the way"), "15:00");
  await actAs(page, USERS.ploy);
  await book(title, "09:00");

  await page.goto("/my-bookings");
  const row = page.getByRole("listitem").filter({ hasText: title });
  await row.getByRole("link", { name: `Edit ${title}` }).click();
  await page.getByLabel("Start").selectOption("11:00");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Your booking was updated.")).toBeVisible();
  await expect(row).toContainText("11:00");

  await row.getByRole("link", { name: `Edit ${title}` }).click();
  await page.getByLabel("Start").selectOption("15:00");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toContainText("Samui is already booked at that time");
  await expect(page).toHaveURL(/\/bookings\/[^/]+\/edit$/);

  await page.goto("/my-bookings");
  await expect(row).toContainText("11:00");
});

test("joins the waitlist and is told when the slot opens up", async ({ page }) => {
  const day = farWeekday();
  const title = uniqueTitle("Squad sync");

  await actAs(page, USERS.ton);
  await page.goto(`/rooms/${ROOMS.pai}/book?date=${day}&start=14:00&duration=60`);
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByRole("status")).toContainText("Booked");

  await actAs(page, USERS.ploy);
  await page.goto(`/rooms/${ROOMS.pai}/book?date=${day}&start=14:00&duration=60`);
  await page.getByLabel("Title").fill("I need Pai too");
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByRole("status")).toContainText("already booked");
  await page.getByRole("button", { name: "Join the waitlist" }).click();
  await expect(page.getByText(/You are number 1 on the waitlist/)).toBeVisible();

  await actAs(page, USERS.ton);
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/my-bookings");
  const row = page.getByRole("listitem").filter({ hasText: title });
  await row.getByRole("button", { name: "Cancel" }).click();
  await expect(row).toBeHidden();

  await actAs(page, USERS.ploy);
  await page.goto("/notifications");
  await expect(page.getByRole("link", { name: /Notifications, \d+ unread/ })).toBeVisible();
  const note = page.getByRole("listitem").filter({ hasText: "Pai is free" }).first();
  await expect(note).toBeVisible();
  await note.getByRole("button", { name: "Mark as read" }).click();
  await expect(note.getByRole("button", { name: "Mark as read" })).toHaveCount(0);
});

test("stars a room and filters by favourites", async ({ page }) => {
  await actAs(page, USERS.ploy);
  await page.goto("/");
  const star = page.getByRole("button", { name: "Add Samui to favourites" });
  await star.click();
  await expect(page.getByRole("button", { name: "Remove Samui from favourites" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("checkbox", { name: "Favourites only" }).check();
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByRole("heading", { name: "Samui" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sukhothai" })).toHaveCount(0);

  await page.getByRole("button", { name: "Remove Samui from favourites" }).click();
  await expect(page.getByRole("heading", { name: "Samui" })).toHaveCount(0);
});

test("exports my bookings as CSV", async ({ page }) => {
  await actAs(page, USERS.ploy);
  await page.goto("/my-bookings");
  const csv = await page.request.get("/my-bookings/export");
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect((await csv.text()).split("\r\n")[0]).toBe("Title,Room,Building,Floor,Date,Start,End,Attendees,Status,Checked in,Notes");
});
