import { expect, test } from "@playwright/test";
import { USERS, actAs, farWeekday, uniqueTitle } from "./helpers.ts";

test("an employee does not get the admin area", async ({ page }) => {
  await actAs(page, USERS.ploy);
  await page.goto("/admin/rooms");
  await expect(page.getByRole("heading", { name: "Admins only" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Admin", exact: true })).toHaveCount(0);
});

test("switches to an admin, adds a room, blocks it and reads the dashboard and the audit log", async ({ page }) => {
  await actAs(page, USERS.ploy);
  await page.goto("/");
  await page.getByLabel("Acting as").selectOption(USERS.mali);
  await page.getByRole("button", { name: "Switch" }).click();
  await page.getByRole("link", { name: "Admin", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Usage dashboard" })).toBeVisible();
  await expect(page.getByText("No-show rate")).toBeVisible();

  await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Rooms" }).click();
  const name = uniqueTitle("Lab");
  const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Add room" }) });
  await form.getByLabel("Name").fill(name);
  await form.getByLabel("Building").fill("Riverside");
  await form.getByLabel("Floor").fill("4");
  await form.getByLabel("Seats").fill("6");
  await form.getByRole("checkbox", { name: "Whiteboard" }).check();
  await form.getByRole("button", { name: "Add room" }).click();
  await expect(page.getByText("The room was added.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

  const day = farWeekday();
  await page.getByLabel("From").fill(`${day}T09:00`);
  await page.getByLabel("Until").fill(`${day}T11:00`);
  await page.getByLabel("Reason").fill("New carpet");
  await page.getByRole("button", { name: "Block the room" }).click();
  await expect(page.getByText("The room is blocked for that time")).toBeVisible();
  await expect(page.getByText("New carpet")).toBeVisible();

  await page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Audit log" }).click();
  await expect(page.getByRole("heading", { name: "Audit log" })).toBeVisible();
  await expect(page.getByRole("table").getByRole("row").nth(1)).toBeVisible();
});
