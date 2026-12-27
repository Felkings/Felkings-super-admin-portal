import { expect, type Page, test } from "@playwright/test";
import { logIn } from "./helpers";

const pdf = { name: "document.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") };

async function sendDetails(page: Page) {
  await page.getByLabel("Legal name").fill("Eastern Express Ltd");
  await page.getByLabel("Registration number").fill("CS123456789");
  await page.getByLabel("Office address").fill("Station Road, Koforidua");
  await page.getByLabel("Business registration").setInputFiles(pdf);
  await page.getByLabel("Operating licence").setInputFiles(pdf);
  await page.getByLabel("Licence expires on").fill("2027-12-31");
  await expect(page.getByText("Uploaded.")).toHaveCount(2);
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByRole("heading", { name: "Details sent" })).toBeVisible();
}

test("a company is invited, rejected, corrected and approved", async ({ page }) => {
  await logIn(page, undefined, "/admin/companies");
  await page.getByRole("button", { name: "Add company" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Company name").fill("Eastern Express");
  await dialog.getByLabel("Owner's name").fill("Yaa Asantewaa");
  await dialog.getByLabel("Owner's phone").fill("024 123 4567");
  await dialog.getByLabel("Owner's email").fill("yaa@eastern.example");
  await dialog.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Eastern Express" })).toBeVisible();
  const companyPage = page.url();

  await page.getByRole("link", { name: "open the link from the email" }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Eastern Express" })).toBeVisible();
  await expect(page.getByLabel("Phone")).toHaveValue("+233241234567");
  const invitation = page.url();
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("Add your operating licence.")).toBeVisible();
  await sendDetails(page);

  // The link works once.
  await page.goto(invitation);
  await expect(page.getByRole("heading", { name: "This link no longer works" })).toBeVisible();

  await logIn(page, undefined, "/admin/approvals");
  await expect(page.getByRole("link", { name: "Approvals 3 to review" })).toBeVisible();
  await page.getByRole("link", { name: "Eastern Express" }).click();
  await page.getByRole("button", { name: "Reject" }).click();
  await dialog.getByRole("button", { name: "Reject company" }).click();
  await expect(dialog.getByText("Give the owner a reason.")).toBeVisible();
  await dialog.getByLabel("Reason").fill("The licence is out of date.");
  await dialog.getByRole("button", { name: "Reject company" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Rejected: The licence is out of date.")).toBeVisible();

  await page.getByRole("link", { name: "open the link from the email" }).click();
  await expect(page.getByText("Please correct this: The licence is out of date.")).toBeVisible();
  await sendDetails(page);

  await logIn(page, undefined, companyPage);
  await page.getByRole("button", { name: "Approve" }).click();
  await dialog.getByRole("button", { name: "Approve company" }).click();
  await expect(page.getByRole("button", { name: "Suspend" })).toBeVisible();
  await page.getByRole("button", { name: "Users" }).click();
  await expect(page.getByRole("row", { name: /Yaa Asantewaa.*Owner.*Invited/ })).toBeVisible();
});

test("only what's missing is flagged before approval", async ({ page }) => {
  await logIn(page, undefined, "/admin/companies");
  await page.getByRole("button", { name: "Add company" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Company name").fill("Desk Entry");
  await dialog.getByLabel("Owner's name").fill("Kweku Mensah");
  await dialog.getByLabel("Owner's phone").fill("0201234567");
  await dialog.getByLabel("Owner's email").fill("kweku@desk.example");
  await dialog.getByText("I will", { exact: true }).click();
  await dialog.getByRole("button", { name: "Add company" }).click();
  await page.getByRole("button", { name: "Add Business registration" }).click();
  await dialog.getByLabel("File").setInputFiles(pdf);
  await expect(dialog.getByText("Uploaded.")).toBeVisible();
  await dialog.getByRole("button", { name: "Save document" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(dialog.getByText(/^Still missing/)).toHaveText(
    "Still missing: legal name, operating licence, registration number.",
  );
});

test("search, status and pages stay in the address", async ({ page }) => {
  await logIn(page, undefined, "/admin/companies");
  await expect(page.getByText("12 in total · Page 1")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Page 2")).toBeVisible();
  await logIn(page, undefined, page.url());
  await expect(page.getByText("Page 2")).toBeVisible();
  await page.getByRole("button", { name: "Previous" }).click();
  await expect(page.getByText("Page 1")).toBeVisible();
  await page.getByRole("searchbox", { name: "Search by company or owner" }).fill("savannah");
  await expect(page).toHaveURL(/search=savannah/);
  await expect(page.getByRole("row")).toHaveCount(2);
  await page.getByRole("combobox", { name: "Status" }).selectOption("active");
  await expect(page.getByText("No companies match.")).toBeVisible();
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByRole("searchbox", { name: "Search by company or owner" })).toHaveValue("");
  await expect(page.getByText("12 in total")).toBeVisible();
});

test("the last owner of a company can't be deactivated", async ({ page }) => {
  await logIn(page, undefined, "/admin/companies/vip?tab=users");
  await page.getByRole("button", { name: "Actions for Ama Owusu" }).click();
  await page.getByRole("menuitem", { name: "Deactivate" }).click();
  await page.getByRole("button", { name: "Deactivate user" }).click();
  await expect(page.getByRole("alert")).toHaveText("A company must keep one active owner.");
});

test("a support agent can look at a company but not change it", async ({ page }) => {
  await logIn(page, "support@felkings.test", "/admin/companies");
  await expect(page.getByRole("link", { name: "VIP Jeoun Transport" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add company" })).toHaveCount(0);
  await page.getByRole("link", { name: "VIP Jeoun Transport" }).click();
  await expect(page.getByRole("heading", { name: "Documents" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Edit|Suspend|Replace)/ })).toHaveCount(0);
  await expect(page.getByText("Commission")).toHaveCount(0);
  for (const path of ["/admin/approvals", "/admin/staff", "/admin/stations"]) {
    await logIn(page, "support@felkings.test", path);
    await expect(page.getByRole("heading", { name: "You can't open this page" })).toBeVisible();
  }
});
