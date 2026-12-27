import { expect, test } from "@playwright/test";
import { logIn, openUserMenu } from "./helpers";

test("moves between pages from the menu", async ({ page }) => {
  await logIn(page);
  await expect(page.getByRole("heading", { level: 1, name: /^Good / })).toBeVisible();
  await page.getByRole("link", { name: "Money" }).click();
  await expect(page).toHaveURL("/admin/transactions");
  await page.getByRole("link", { name: "Payouts" }).click();
  await expect(page).toHaveURL("/admin/payouts");
  await expect(page).toHaveTitle("Payouts · Felkings Super Admin");
  await expect(page.getByRole("link", { name: "Payouts" })).toHaveAttribute("aria-current", "page");
});

test("shows a not-found page inside the portal", async ({ page }) => {
  await logIn(page, undefined, "/admin/unknown");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
});

test("remembers dark mode after a reload", async ({ page }) => {
  await logIn(page);
  await openUserMenu(page);
  await page.getByRole("menuitem", { name: "Use dark mode" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("the search bar stays on Bookings and filters the list", async ({ page }) => {
  await logIn(page);
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Bookings" })
    .click();
  const find = page.getByRole("searchbox", { name: /^Find a booking/ });
  await expect(find).toHaveCount(1);
  await page.getByRole("combobox", { name: "Status" }).selectOption("confirmed");
  await find.fill("ACC-KUM-7Q4K");
  await expect(page).toHaveURL(/status=confirmed.*search=ACC|search=ACC.*status=confirmed/);
  await expect(page.getByRole("row")).toHaveCount(2);
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(find).toHaveValue("");
});

test("the menu shrinks to icons and stays that way", async ({ page }) => {
  await logIn(page);
  const menu = page.getByRole("navigation", { name: "Main" });
  await page.getByRole("button", { name: "Shrink menu" }).click();
  await expect.poll(async () => (await menu.boundingBox())?.width).toBe(76);
  await menu.getByRole("link", { name: "Bookings" }).hover();
  await expect(page.getByRole("tooltip")).toHaveText("Bookings");
  await menu.getByRole("link", { name: "Bookings" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Bookings" })).toBeVisible();

  await logIn(page);
  await page.getByRole("button", { name: "Widen menu" }).click();
  await expect.poll(async () => (await menu.boundingBox())?.width).toBe(240);
});

test("small screens get the menu as a drawer that closes after a choice", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await logIn(page);
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Bookings" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Bookings" })).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
});
