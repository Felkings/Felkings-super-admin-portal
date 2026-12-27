import { expect, test } from "@playwright/test";
import { logIn, openUserMenu } from "./helpers";

test("login returns to the page that was asked for", async ({ page }) => {
  await logIn(page, undefined, "/admin/reviews");
  await expect(page).toHaveURL("/admin/reviews");
});

test("a wrong password is explained and lets you try again", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@felkings.test");
  await page.getByLabel("Password", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert")).toHaveText("The email or password is wrong.");
  await expect(page.getByRole("button", { name: "Log in" })).toBeEnabled();
});

test("two-factor accounts need the code", async ({ page }) => {
  await logIn(page, "secure@felkings.test");
  await expect(page.getByRole("heading", { name: "Check it's you" })).toBeVisible();
  await page.getByLabel("Code").pressSequentially("000000");
  await expect(page.getByRole("alert")).toBeVisible();
  // Empty and ready again, and the sixth digit sends it.
  await expect(page.getByLabel("Code")).toHaveValue("");
  await page.getByLabel("Code").pressSequentially("123456");
  await expect(page.getByRole("heading", { level: 1, name: /^Good / })).toBeVisible();
});

test("a support agent after a super admin sees no money", async ({ page }) => {
  await logIn(page);
  await expect(page.getByRole("button", { name: /^Revenue/ })).toBeVisible();
  await openUserMenu(page);
  await page.getByRole("menuitem", { name: "Log out" }).click();

  // Same browser tab, so anything left in memory would still be here.
  await page.getByRole("button", { name: "Support agent" }).click();
  await expect(page.getByRole("button", { name: /^Bookings/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Revenue/ })).toHaveCount(0);
  await expect(page.getByText("GH₵")).toHaveCount(0);

  const menu = page.getByRole("navigation", { name: "Main" });
  await expect(menu.getByRole("link", { name: "Customers" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Payouts" })).toHaveCount(0);

  await logIn(page, "support@felkings.test", "/admin/payouts");
  await expect(page.getByRole("heading", { name: "You can't open this page" })).toBeVisible();
});

test("two-factor can be turned on, and the recovery codes stay until saved", async ({ page }) => {
  await logIn(page, undefined, "/admin/account");
  await page.getByRole("button", { name: "Turn on" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Can't scan?")).toBeVisible();
  await dialog.getByLabel("Code").fill("123456");
  await dialog.getByRole("button", { name: "Turn on" }).click();
  await expect(dialog.getByRole("listitem")).toHaveCount(6);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "I've saved them" }).click();
  await expect(page.getByRole("button", { name: "Turn off" })).toBeVisible();
});

test("a new password must be long enough and match", async ({ page }) => {
  await page.goto("/set-password?token=sample");
  await page.getByLabel("New password").fill("short");
  await page.getByLabel("Repeat password").fill("different");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText("Use at least 10 characters.")).toBeVisible();
  await page.getByLabel("New password").fill("long-enough-password");
  await expect(page.getByText("The two passwords don't match.")).toBeVisible();
  await page.getByLabel("Repeat password").fill("long-enough-password");
  await expect(page.getByText("Both passwords match (done)")).toBeVisible();
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByRole("heading", { name: "Password saved" })).toBeVisible();
});
