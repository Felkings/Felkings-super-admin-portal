import { expect, type Page } from "@playwright/test";

// Tokens stay in memory, so every full page load asks for the login again.
export async function logIn(page: Page, email = "admin@felkings.test", path = "/admin") {
  await page.goto(path);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("sample-password");
  await page.getByRole("button", { name: "Log in" }).click();
}

export async function openUserMenu(page: Page) {
  await page.getByRole("button", { name: "Account menu" }).click();
}
