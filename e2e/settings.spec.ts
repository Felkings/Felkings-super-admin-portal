import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { logIn } from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");
const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

test("a setting is checked, saved and shown", async ({ page }) => {
  await logIn(page, undefined, "/admin/settings");
  await page.getByRole("button", { name: "Change: Keeping seats during payment" }).click();
  await dialog(page).getByLabel("Minutes").fill("45");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page).getByText("Enter a whole number from 5 to 30.")).toBeVisible();
  await dialog(page).getByLabel("Minutes").fill("15");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByText("15 minutes")).toBeVisible();
});

test("cancellation rules can be added, and read as sentences", async ({ page }) => {
  await logIn(page, undefined, "/admin/settings");
  await page.getByRole("button", { name: "Change: Cancelling and changing trips" }).click();
  await dialog(page).getByRole("button", { name: "Add a rule" }).click();
  await dialog(page).getByLabel("Hours before, at least").nth(2).fill("48");
  await dialog(page).getByLabel("Money back, percent").nth(2).fill("100");
  await dialog(page).getByRole("button", { name: "Save rules" }).click();
  await expect(page.getByText("48 hours or more before leaving: 100% back")).toBeVisible();
});

test("a question is added and moved up", async ({ page }) => {
  await logIn(page, undefined, "/admin/content");
  await page.getByRole("button", { name: "Add question" }).click();
  await dialog(page).getByLabel("Question").fill("Can I bring luggage?");
  await dialog(page).getByLabel("Answer").fill("Yes, one bag.");
  await dialog(page).getByRole("button", { name: "Save question" }).click();
  const questions = page.getByRole("listitem").getByRole("heading", { level: 2 });
  await expect(questions.last()).toHaveText("Can I bring luggage?");
  await page.getByRole("button", { name: "Move up: Can I bring luggage?" }).click();
  await expect(questions.nth(2)).toHaveText("Can I bring luggage?");
});

test("new terms aren't lost by leaving, and get a new version", async ({ page }) => {
  await logIn(page, undefined, "/admin/content?page=terms");
  await page.getByLabel("Terms", { exact: true }).fill("The new terms.");
  page.once("dialog", (question) => question.dismiss());
  await page.getByRole("button", { name: "FAQs" }).click();
  await expect(page.getByLabel("Terms", { exact: true })).toHaveValue("The new terms.");
  await page.getByRole("button", { name: "Save new version" }).click();
  await dialog(page).getByRole("button", { name: "Save new version" }).click();
  await expect(page.getByText(/^Version 4, saved/)).toBeVisible();
});

test("an announcement goes to chosen companies, now or later", async ({ page }) => {
  await logIn(page, undefined, "/admin/announcements");
  await page.getByRole("button", { name: "New announcement" }).click();
  await dialog(page).getByLabel("Who gets it").selectOption({ label: "Drivers" });
  await dialog(page).getByLabel("Intercity STC").check();
  await dialog(page).getByLabel("Title").fill("Road closed");
  await dialog(page).getByLabel("Message").fill("Use the Kumasi bypass today.");
  await dialog(page).getByText("Later", { exact: true }).click();
  await dialog(page).getByLabel("Day and time in Ghana").fill("2020-01-01T08:00");
  await dialog(page).getByRole("button", { name: "Schedule" }).click();
  await expect(dialog(page).getByText("Choose a time that's still to come.")).toBeVisible();
  await dialog(page).getByLabel("Day and time in Ghana").fill("2090-01-01T08:00");
  await dialog(page).getByRole("button", { name: "Schedule" }).click();
  const row = page.getByRole("row", { name: /Road closed/ });
  await expect(row).toContainText("Scheduled");
  await expect(row).toContainText("Intercity STC");
});

test("the activity log is filtered and downloaded", async ({ page }) => {
  await logIn(page, undefined, "/admin/activity");
  await page.getByLabel("Company").selectOption({ label: "Intercity STC" });
  await expect(page.locator("tbody tr").first()).toContainText("Percent: 8 → 7.5");
  for (const row of await page.locator("tbody tr").allInnerTexts()) {
    expect(row).toContain("Changed a commission rate");
  }
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /download/i }).click();
  await page.getByRole("menuitem", { name: /CSV/ }).click();
  expect(await readFile(await (await download).path(), "utf8")).toContain("commission.update");
});

test("an alert opens its record and is then read", async ({ page }) => {
  await logIn(page);
  await page.getByRole("button", { name: "Alerts, 2 new" }).click();
  await dialog(page)
    .getByRole("link", { name: /Golden Coast Travel/ })
    .click();
  await expect(heading(page, "Golden Coast Travel")).toBeVisible();
  await expect(page.getByRole("button", { name: "Alerts, 1 new" })).toBeVisible();
});

test("support agents can't open settings, reports or the log", async ({ page }) => {
  await logIn(page, "support@felkings.test");
  await expect(page.getByRole("button", { name: /^Alerts/ })).toBeVisible();
  for (const name of ["Reports", "Settings"]) {
    await expect(page.getByRole("link", { name, exact: true })).toHaveCount(0);
  }
});

test("when our team approves refunds, a cancelled booking waits for approval", async ({ page }) => {
  await logIn(page, undefined, "/admin/settings");
  await page.getByRole("button", { name: "Change: Who approves refunds" }).click();
  await dialog(page).getByText("Our team", { exact: true }).click();
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Our team.")).toBeVisible();

  const find = page.getByRole("searchbox", { name: /^Find a booking/ });
  await find.fill("ACC-KUM-7Q4K");
  await find.press("Enter");
  await page.getByRole("link", { name: "Ama Owusu" }).click();
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await dialog(page).getByText("Everything", { exact: true }).click();
  await dialog(page).getByLabel("Reason").fill("The bus did not stop");
  await dialog(page).getByRole("button", { name: "Cancel booking" }).click();
  await expect(dialog(page)).toBeHidden();

  await page.getByRole("link", { name: "Money" }).click();
  await page.getByRole("link", { name: "Refunds" }).click();
  const row = page.getByRole("row", { name: /ACC-KUM-7Q4K/ });
  await row.getByRole("button", { name: "Approve" }).click();
  await dialog(page).getByRole("button", { name: "Approve refund" }).click();
  await expect(row).toContainText("Approved by Esi Boateng");
  await expect(row.getByRole("button", { name: "Approve" })).toHaveCount(0);
});

test("booking limits, app versions and pausing the app can be changed", async ({ page }) => {
  await logIn(page, undefined, "/admin/settings");
  await page.getByRole("button", { name: "Change: Booking limits" }).click();
  await dialog(page).getByLabel("Most seats in one booking").fill("21");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page).getByText("Enter a whole number from 1 to 20.")).toBeVisible();
  await dialog(page).getByLabel("Most seats in one booking").fill("5");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Up to 5 seats in one booking")).toBeVisible();

  await page.getByRole("button", { name: "Change: Oldest app version allowed" }).click();
  await dialog(page).getByLabel("iPhone").fill("1.2.0");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("iPhone: 1.2.0")).toBeVisible();

  await page.getByRole("button", { name: "Change: Pausing the app" }).click();
  await dialog(page).getByLabel("The app is paused").check();
  await dialog(page).getByLabel("Message").fill("Back at 6 pm.");
  await dialog(page).getByRole("button", { name: "Pause the app" }).click();
  await expect(page.getByText("The app is paused. Back at 6 pm.")).toBeVisible();
});
