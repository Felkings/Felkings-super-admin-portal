import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { logIn } from "./helpers";

const number = (text: string) => Math.round(Number(text.replace(/[^\d.]/g, "")) * 100);
const total = async (page: Page, label: string) =>
  number(await page.locator("dl > div", { hasText: label }).locator("dd").innerText());

test("revenue rows add up to the total, by day, company and route", async ({ page }) => {
  await logIn(page, undefined, "/admin/reports");
  for (const by of ["By day", "By company", "By route"]) {
    await page.getByLabel("Group").selectOption({ label: by });
    await expect(page.getByRole("columnheader").first()).toHaveText(
      { "By day": "Day", "By company": "Company", "By route": "Route" }[by] ?? "",
    );
    await expect(async () => {
      const cells = await page.locator("tbody td:nth-child(2)").allInnerTexts();
      expect(cells.length).toBeGreaterThan(1);
      expect(cells.map(number).reduce((sum, value) => sum + value, 0)).toBe(
        await total(page, "Revenue"),
      );
    }).toPass({ timeout: 8000 });
  }
});

test("every report opens and downloads", async ({ page }) => {
  await logIn(page, undefined, "/admin/reports");
  for (const [name, value] of [
    ["Commission", "Commission"],
    ["Top routes", "Bookings"],
    ["Full buses", "Seats filled"],
    ["New users", "All users"],
  ] as const) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.locator("dt", { hasText: value })).toBeVisible();
    await expect(page.locator("tbody tr").first()).toBeVisible();
  }
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /download/i }).click();
  await page.getByRole("menuitem", { name: /CSV/ }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^user-growth-.*\.csv$/);
  expect(await readFile(await file.path(), "utf8")).toContain("newUsers");
});
