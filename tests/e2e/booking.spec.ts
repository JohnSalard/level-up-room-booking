import { expect, test } from "@playwright/test";

// A random date a few months out, so reruns rarely hit an existing booking.
function futureDate(): string {
  const daysAhead = 60 + Math.floor(Math.random() * 300);
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

test("books a room from the rooms list", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Meeting rooms" })).toBeVisible();

  await page.getByRole("link", { name: "Book Phuket" }).click();
  await expect(page.getByRole("heading", { name: "Book Phuket" })).toBeVisible();

  await page.getByLabel("Title").fill(`Smoke test ${Date.now()}`);
  await page.getByLabel("Date").fill(futureDate());
  await page.getByLabel("Start").selectOption("10:00");
  await page.getByLabel("Duration").selectOption("60");
  await page.getByRole("button", { name: "Book room" }).click();

  await expect(page.getByRole("status")).toContainText("Booked");
});

// TODO: needs its own seeded booking. Fails when the test above has not run first against the same DB.
test.skip("cancels a booking from My bookings", async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/my-bookings");
  const first = page.getByRole("listitem").first();
  await first.getByRole("button", { name: "Cancel" }).click();
  await expect(first).toBeHidden();
});
