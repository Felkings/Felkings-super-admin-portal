import { expect, test } from "@playwright/test";
import { logIn } from "./helpers";

test("staff are invited, edited and deactivated, but not yourself", async ({ page }) => {
  await logIn(page, undefined, "/admin/staff");
  await expect(page.getByRole("row", { name: /Esi Boateng \(you\)/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Actions for Esi Boateng" })).toHaveCount(0);

  await page.getByRole("button", { name: "Add staff user" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Naa Lamptey");
  await dialog.getByLabel("Email").fill("support@felkings.test");
  await dialog.getByRole("button", { name: "Send invitation" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Someone already uses that email address.");
  await dialog.getByLabel("Email").fill("naa@felkings.test");
  await dialog.getByRole("button", { name: "Send invitation" }).click();
  await expect(
    page.getByRole("row", { name: /Naa Lamptey.*Support agent.*Invited/ }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Actions for Kofi Mensah" }).click();
  await page.getByRole("menuitem", { name: "Deactivate" }).click();
  await dialog.getByRole("button", { name: "Deactivate user" }).click();
  await expect(page.getByRole("row", { name: /Kofi Mensah.*Inactive/ })).toBeVisible();
});

test("stations are checked, added, and can't be hidden while in use", async ({ page }) => {
  await logIn(page, undefined, "/admin/stations");
  await page.getByRole("button", { name: "Add station" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("City").fill("Koforidua");
  await dialog.getByLabel("Station", { exact: true }).fill("Main station");
  await dialog.getByLabel("Map position").fill("-0.2591, 6.0941");
  await dialog.getByRole("button", { name: "Add station" }).click();
  await expect(dialog.getByText(/That place isn't in Ghana/)).toBeVisible();
  await dialog.getByLabel("Map position").fill("6.0941, -0.2591");
  await dialog.getByRole("button", { name: "Add station" }).click();
  await expect(page.getByRole("row", { name: /Koforidua.*In search/ })).toBeVisible();

  await page.getByRole("button", { name: "Actions for Accra, Circle" }).click();
  await page.getByRole("menuitem", { name: "Hide" }).click();
  await dialog.getByRole("button", { name: "Hide station" }).click();
  await expect(dialog.getByRole("alert")).toContainText("14 active routes use this station");
});
