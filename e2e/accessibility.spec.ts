import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { logIn } from "./helpers";

// Half-faded text has less contrast, so check pages without their fade-in.
test.use({ contextOptions: { reducedMotion: "reduce" } });

// Every page, in light on a computer and dark on a phone. Moving inside the app keeps the login.
const pages = [
  "",
  "/companies",
  "/approvals",
  "/bookings",
  "/trips",
  "/buses",
  "/crew",
  "/customers",
  "/reviews",
  "/transactions",
  "/refunds",
  "/payouts",
  "/commission",
  "/reconciliation",
  "/reports",
  "/settings",
  "/content",
  "/announcements",
  "/stations",
  "/staff",
  "/activity",
  "/account",
];

async function problems(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  return violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join("\n")}`);
}

for (const [look, dark, width] of [
  ["light", false, 1440],
  ["dark phone", true, 390],
] as const) {
  test(`login has no accessibility problems, ${look}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript((on) => on && localStorage.setItem("felkings.theme", "dark"), dark);
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await page.waitForTimeout(800);
    expect(await problems(page)).toEqual([]);
  });
  for (let first = 0; first < pages.length; first += 6) {
    const group = pages.slice(first, first + 6);
    test(`no accessibility problems, ${look}: ${group.join(" ") || "home"}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript((on) => on && localStorage.setItem("felkings.theme", "dark"), dark);
      await logIn(page);
      let title = "";
      for (const path of group) {
        await page.evaluate((to) => {
          history.pushState({}, "", to);
          dispatchEvent(new PopStateEvent("popstate"));
        }, `/admin${path}`);
        const heading = page.getByRole("heading", { level: 1 });
        await expect(heading).toBeVisible();
        if (path) await expect(heading).not.toHaveText(title);
        title = await heading.innerText();
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(600);
        expect.soft(await problems(page), path).toEqual([]);
        const wide = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect.soft(wide, `${path} scrolls sideways`).toBe(0);
      }
    });
  }
}
