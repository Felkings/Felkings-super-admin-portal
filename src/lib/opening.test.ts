import { afterEach, expect, test, vi } from "vitest";
import { session } from "@/auth";
import { opening, openingRecord } from "./opening";

const as = (role: "super_admin" | "support_agent" | null) =>
  vi
    .spyOn(session, "getUser")
    .mockReturnValue(
      role && { id: "1", name: "Ama", email: "ama@felkings.test", role, twoFactorEnabled: false },
    );
afterEach(() => vi.restoreAllMocks());

test("loads a list on opening and on pointing, not when a filter changes", () => {
  as("super_admin");
  expect(opening("payouts", "enter")).toBe(true);
  expect(opening("payouts", "preload")).toBe(true);
  expect(opening("payouts", "stay")).toBe(false);
});

test("loads a record only when it's opened", () => {
  as("super_admin");
  expect(openingRecord("customers", "enter")).toBe(true);
  expect(openingRecord("customers", "preload")).toBe(false);
});

test("never asks for pages the person may not see", () => {
  as("support_agent");
  expect(opening("payouts", "enter")).toBe(false);
  expect(opening("bookings", "enter")).toBe(true);
  as(null);
  expect(opening("bookings", "enter")).toBe(false);
});
