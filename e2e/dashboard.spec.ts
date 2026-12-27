import { expect, test } from "@playwright/test";
import { logIn } from "./helpers";

test("period and figure live in the address, and the numbers add up", async ({ page }) => {
  await logIn(page);
  await page.getByRole("combobox", { name: "Period" }).selectOption("7d");
  await page.getByRole("button", { name: /^Bookings/ }).click();
  await expect(page).toHaveURL(/range=7d/);
  await page.reload();
  await page.getByRole("button", { name: "Super admin", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Bookings by day" })).toBeVisible();

  await page.getByRole("button", { name: "Show numbers" }).click();
  const cells = page
    .getByRole("table", { name: "Bookings by day" })
    .locator("tbody tr td:nth-child(2)");
  await expect(cells).toHaveCount(7);
  const sum = (await cells.allTextContents())
    .map((text) => Number(text.replaceAll(",", "")))
    .reduce((total, value) => total + value, 0);
  await expect(page.getByRole("button", { name: /^Bookings/ })).toContainText(
    sum.toLocaleString("en-GH"),
  );
});

test("what needs attention leads to the right list", async ({ page }) => {
  await logIn(page);
  await page.getByRole("link", { name: /1 bus with expired papers/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Buses" })).toBeVisible();
  await expect(page.getByText("Roadworthy expired")).toHaveCount(1);
  await expect(page.getByText("1 in total")).toBeVisible();
});

test("a bus on the road opens its trip", async ({ page }) => {
  await logIn(page);
  const road = page.getByRole("region", { name: "On the road now" });
  await road.getByRole("link", { name: /^Kumasi.*Tamale/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Kumasi to Tamale" })).toBeVisible();
});

test("fits a phone without scrolling sideways", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await logIn(page);
  await expect(page.getByText("ACC-KUM-7Q4K")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
