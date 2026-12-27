import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { logIn } from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");
const pesewas = (text: string) => Math.round(Number(text.replace(/[^\d.]/g, "")) * 100);

test("a payout is prepared, adds up, and is marked as paid once", async ({ page }) => {
  await logIn(page, undefined, "/admin/payouts");
  await page.getByRole("button", { name: "Prepare payout for Intercity STC" }).click();
  await dialog(page).getByRole("button", { name: "Prepare payout" }).click();
  await expect(dialog(page)).toBeHidden();
  await page.getByRole("link", { name: "Ready to send for Intercity STC" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Intercity STC" })).toBeVisible();

  const value = async (label: string) =>
    pesewas(await page.locator("dl > div", { hasText: label }).locator("dd").first().innerText());
  const column = async (index: number) =>
    (await page.locator(`tbody td:nth-child(${index})`).allInnerTexts())
      .map(pesewas)
      .reduce((total, amount) => total + amount, 0);
  expect(await column(2)).toBe(await value("Tickets sold"));
  expect(await column(3)).toBe(await value("Our share"));
  expect(await value("Company gets")).toBe(
    (await value("Tickets sold")) - (await value("Refunds")) - (await value("Our share")),
  );

  await page.getByRole("button", { name: "Mark as paid" }).click();
  await dialog(page).getByRole("button", { name: "Mark as paid" }).click();
  await expect(dialog(page).getByText("Enter the reference from the bank.")).toBeVisible();
  await dialog(page).getByLabel("Bank reference").fill("TRF-998877");
  await dialog(page).getByRole("button", { name: "Mark as paid" }).click();
  await expect(page.getByText("TRF-998877")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark as paid" })).toHaveCount(0);
});

test("a retry after a lost reply can't prepare a second payout", async ({ page }) => {
  await logIn(page, undefined, "/admin/payouts");
  await page.getByRole("button", { name: "Prepare payout for 2M Express" }).click();
  await page.evaluate(() => {
    const real = window.fetch;
    const keys: (string | null)[] = [];
    Object.assign(window, { keys });
    window.fetch = async (input, init) => {
      if (init?.method !== "POST") return real(input, init);
      keys.push(new Headers(init.headers).get("Idempotency-Key"));
      const reply = await real(input, init);
      if (keys.length === 1) throw new TypeError("Failed to fetch");
      return reply;
    };
  });
  const send = dialog(page).getByRole("button", { name: "Prepare payout" });
  await send.click();
  await expect(dialog(page).getByRole("alert")).toBeVisible();
  await send.click();
  await expect(dialog(page)).toBeHidden();
  const keys = await page.evaluate(() => (window as unknown as { keys: string[] }).keys);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
  await page.getByRole("combobox", { name: "Status" }).selectOption("scheduled");
  // VIP's sample payout, and only one for 2M Express.
  await expect(page.getByText("2 in total")).toBeVisible();
});

test("a company gets its own commission rate and goes back", async ({ page }) => {
  await logIn(page, undefined, "/admin/commission");
  await page.getByRole("button", { name: "Actions for 2M Express" }).click();
  await page.getByRole("menuitem", { name: "Change rate" }).click();
  await dialog(page).getByLabel("Our share, in percent").fill("120");
  await dialog(page).getByRole("button", { name: "Save rate" }).click();
  await expect(dialog(page).getByText(/^Enter a number from 0 to 100/)).toBeVisible();
  await dialog(page).getByLabel("Our share, in percent").fill("6.5");
  await dialog(page).getByRole("button", { name: "Save rate" }).click();
  const row = page.getByRole("row", { name: /2M Express/ });
  await expect(row).toContainText("6.5%");
  await expect(row).toContainText("Its own rate");

  await page.getByRole("button", { name: "Actions for 2M Express" }).click();
  await page.getByRole("menuitem", { name: "Use everyone's rate" }).click();
  await dialog(page).getByRole("button", { name: "Use everyone's rate" }).click();
  await expect(row).toContainText("Same as everyone");
});

test("a difference is explained", async ({ page }) => {
  await logIn(page, undefined, "/admin/reconciliation");
  await expect(page.getByText("2 differences need an explanation.")).toBeVisible();
  await page.getByRole("button", { name: "Explain pay_77c1" }).click();
  await dialog(page).getByLabel("Your answer").fill("Refunded in Paystack");
  await dialog(page).getByRole("button", { name: "Save answer" }).click();
  await expect(page.getByText("1 difference needs an explanation.")).toBeVisible();
  await expect(page.getByText("Refunded in Paystack")).toBeVisible();
});

test("a stuck refund is sent again", async ({ page }) => {
  await logIn(page, undefined, "/admin/refunds");
  await page.getByRole("button", { name: "Send again" }).first().click();
  await dialog(page).getByRole("button", { name: "Send again" }).click();
  await expect(page.getByText("Sent again", { exact: true })).toBeVisible();
});

test("payments download with the filters on screen", async ({ page }) => {
  await logIn(page, undefined, "/admin/transactions");
  await page.getByRole("combobox", { name: "Status" }).selectOption("failed");
  await expect(page.getByText("5 in total")).toBeVisible();
  await page.getByRole("button", { name: "Download" }).click();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("menuitem", { name: "Spreadsheet (CSV)" }).click(),
  ]);
  expect(file.suggestedFilename()).toBe("payments.csv");
  const lines = (await readFile(await file.path(), "utf8")).split("\r\n");
  expect(lines).toHaveLength(6);
});

test("support agents can't open the money pages", async ({ page }) => {
  for (const path of ["transactions", "refunds", "payouts", "commission", "reconciliation"]) {
    await logIn(page, "support@felkings.test", `/admin/${path}`);
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
    await expect(page.getByText("GH₵")).toHaveCount(0);
  }
});

test("the money pages fit a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["transactions", "refunds", "payouts", "commission", "reconciliation"]) {
    await logIn(page, undefined, `/admin/${path}`);
    await expect(page.getByRole("table").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(390);
  }
});
