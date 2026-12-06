import { expect, test } from "@playwright/test";
import { ROOMS, USERS, actAs, farWeekday } from "./helpers.ts";

test.beforeEach(async ({ page }) => {
  await actAs(page, USERS.ploy);
});

test("filters the rooms catalogue by seats and equipment", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("checkbox", { name: "Video call" }).check();
  await page.getByLabel("Seats for").fill("10");
  await page.getByRole("button", { name: "Apply filters" }).click();

  await expect(page).toHaveURL(/capacity=10/);
  await expect(page.getByRole("heading", { name: "Sukhothai" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Chiang Mai" })).toHaveCount(0);
  await expect(page.getByText(/rooms? match your filters/)).toBeVisible();
});

test("shows a room with its day timeline and the next free slot", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Details of Phuket" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Phuket" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Schedule" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Next free slot" })).toBeVisible();

  await page.getByRole("link", { name: /^Book from / }).click();
  await expect(page.getByRole("heading", { name: "Book Phuket" })).toBeVisible();
});

test("finds free rooms for a time and books one", async ({ page }) => {
  const day = farWeekday();
  await page.goto("/find");
  await page.getByLabel("Day").fill(day);
  await page.getByLabel("From").selectOption("10:00");
  await page.getByLabel("Length").selectOption("60");
  await page.getByLabel("People").fill("6");
  await page.getByRole("button", { name: "Find rooms" }).click();

  await expect(page.getByRole("heading", { name: /free rooms?/ })).toBeVisible();
  await page.getByRole("link", { name: /^Book .* at 10:00$/ }).first().click();
  await expect(page.getByRole("heading", { name: /^Book / })).toBeVisible();
  await expect(page.getByLabel("Start")).toHaveValue("10:00");
  await expect(page.getByLabel("Date")).toHaveValue(day);
});

test("shows every room on the day calendar and one room by week", async ({ page }) => {
  await page.goto("/calendar");
  await expect(page.getByRole("heading", { name: "Calendar" })).toBeVisible();
  await expect(page.getByRole("rowheader", { name: /Phuket/ })).toBeVisible();
  await page.getByRole("link", { name: "Next day" }).click();
  await expect(page).toHaveURL(/date=\d{4}-\d{2}-\d{2}/);

  await page.goto(`/rooms/${ROOMS.sukhothai}/week`);
  await expect(page.getByRole("heading", { level: 1, name: /Sukhothai: week of/ })).toBeVisible();
  await expect(page.getByRole("region")).toHaveCount(7);
});
