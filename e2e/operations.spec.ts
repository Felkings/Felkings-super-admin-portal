import { expect, type Page, test } from "@playwright/test";
import { addDays, today } from "../src/lib/dates";
import { logIn } from "./helpers";

const dialog = (page: Page) => page.getByRole("dialog");

test("support finds a booking by phone from any page and cancels it", async ({ page }) => {
  await logIn(page, "support@felkings.test", "/admin/reviews");
  const find = page.getByRole("searchbox", { name: /^Find a booking/ });
  await find.fill("ACC-KUM-7Q4K");
  await find.press("Enter");
  await expect(page.getByText("1 in total")).toBeVisible();
  await expect(page.getByText("GH₵")).toHaveCount(0);
  await page.getByRole("link", { name: "Ama Owusu" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ama Owusu" })).toBeVisible();
  await expect(page.getByText("GH₵")).toHaveCount(0);

  await page.getByRole("button", { name: "Cancel booking" }).click();
  // Choosing the amount is for super admins.
  await expect(dialog(page).getByRole("radio")).toHaveCount(2);
  await dialog(page).getByRole("button", { name: "Cancel booking" }).click();
  await expect(dialog(page).getByText("Give a reason.")).toBeVisible();
  await dialog(page).getByText("Everything", { exact: true }).click();
  await dialog(page).getByLabel("Reason").fill("The bus did not stop at Kaneshie");
  await dialog(page).getByRole("button", { name: "Cancel booking" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByText("Refund on its way").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel booking" })).toHaveCount(0);
});

test("a custom refund can't be more than was paid", async ({ page }) => {
  await logIn(page, undefined, "/admin/bookings?search=ACC-KUM-7Q4K");
  await page.getByRole("link", { name: "Ama Owusu" }).click();
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await dialog(page).getByText("Another amount").click();
  await dialog(page).getByLabel("Reason").fill("Goodwill");
  await dialog(page).getByLabel("Amount in GH₵").fill("150.01");
  await dialog(page).getByRole("button", { name: "Cancel booking" }).click();
  await expect(dialog(page).getByText("That's more than the customer paid.")).toBeVisible();
  await dialog(page).getByLabel("Amount in GH₵").fill("45.50");
  await dialog(page).getByRole("button", { name: "Cancel booking" }).click();
  await expect(page.getByText(/^GH₵45\.50, /)).toBeVisible();
});

test("a missed booking moves to another trip", async ({ page }) => {
  await logIn(page, undefined, "/admin/bookings?search=KUM-ACC-8L6W");
  await page.getByRole("link", { name: "Abena Sarpong" }).click();
  await page.getByRole("button", { name: "Move to another trip" }).click();
  await expect(dialog(page).getByText(/^No other trip on this route/)).toBeVisible();
  await dialog(page).getByLabel("Leaving from").fill(addDays(today(), 3));
  await dialog(page).getByRole("radio").first().check();
  await dialog(page).getByLabel("Reason").fill("Our delay notice was wrong");
  await dialog(page).getByRole("button", { name: "Move booking" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByText("Confirmed")).toBeVisible();
  await expect(page.getByText("Moved to another trip")).toBeVisible();
});

test("trying again after a lost reply sends the same key", async ({ page }) => {
  await logIn(page, undefined, "/admin/bookings?search=ACC-KUM-7Q4K");
  await page.getByRole("link", { name: "Ama Owusu" }).click();
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await dialog(page).getByLabel("Reason").fill("Customer asked");
  // The server cancels, but the answer never arrives.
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
  const send = dialog(page).getByRole("button", { name: "Cancel booking" });
  await send.click();
  await expect(dialog(page).getByRole("alert")).toBeVisible();
  await send.click();
  await expect(dialog(page)).toBeHidden();
  const keys = await page.evaluate(() => (window as unknown as { keys: string[] }).keys);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
});

test("a trip opens from the list and leads to its bookings", async ({ page }) => {
  await logIn(page, undefined, "/admin/trips");
  await page.getByRole("combobox", { name: "Status" }).selectOption("attention");
  await expect(page).toHaveURL(/attention=true/);
  await page.getByRole("row").nth(1).getByRole("link").click();
  await expect(page.getByRole("heading", { name: "Journey" })).toBeVisible();
  await page.getByRole("link", { name: "See its bookings" }).click();
  await expect(page).toHaveURL(/trip=trp_/);
});

test("a bus is suspended with a reason, and support can't do it", async ({ page }) => {
  await logIn(page, undefined, "/admin/buses");
  await page
    .getByRole("button", { name: /^Actions for/ })
    .first()
    .click();
  await page.getByRole("menuitem", { name: "Suspend" }).click();
  await dialog(page).getByLabel("Reason").fill("Brakes failed inspection");
  await dialog(page).getByRole("button", { name: "Suspend" }).click();
  await expect(page.getByText("Brakes failed inspection")).toBeVisible();

  await logIn(page, "support@felkings.test", "/admin/crew");
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Actions for/ })).toHaveCount(0);
});

test("a customer is stopped from booking and allowed again", async ({ page }) => {
  await logIn(page, undefined, "/admin/customers");
  await page.getByRole("searchbox", { name: "Name, phone or email" }).fill("Kofi Mensah");
  await expect(page.getByRole("row")).toHaveCount(2);
  await page.getByRole("link", { name: "Kofi Mensah" }).click();
  await page.getByRole("button", { name: "Stop from booking" }).click();
  await dialog(page).getByText("For good", { exact: true }).click();
  await dialog(page).getByLabel("Reason").fill("Payment fraud");
  await dialog(page).getByRole("button", { name: "Stop customer" }).click();
  await expect(page.getByText("Can't use the app.")).toBeVisible();
  await page.getByRole("button", { name: "Allow again" }).click();
  await dialog(page).getByRole("button", { name: "Allow again" }).click();
  await expect(page.getByRole("button", { name: "Stop from booking" })).toBeVisible();
});

test("an abusive review is hidden", async ({ page }) => {
  await logIn(page, undefined, "/admin/reviews");
  await page.getByRole("combobox", { name: "Stars" }).selectOption("1");
  const review = page.getByRole("listitem").filter({ hasText: "useless idiot" }).first();
  await review.getByRole("button", { name: /^Hide/ }).click();
  await dialog(page).getByLabel("Reason").fill("Offensive language");
  await dialog(page).getByRole("button", { name: "Hide review" }).click();
  await expect(review.getByText("Hidden")).toBeVisible();
});

test("every list fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["bookings", "trips", "customers", "buses", "crew", "reviews", "companies"]) {
    await logIn(page, undefined, `/admin/${path}`);
    await expect(page.getByText(/in total/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(390);
  }
});
