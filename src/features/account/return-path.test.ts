import { expect, it } from "vitest";
import { returnPath } from "./return-path";

it("returns to the admin page someone was sent from", () => {
  expect(returnPath("/admin/bookings?search=ACC")).toBe("/admin/bookings?search=ACC");
});

it.each([
  undefined,
  "https://evil.example/admin",
  "//evil.example/admin",
  "/\\evil.example/admin",
  "javascript:alert(1)",
  "/login",
  "/administrator",
  "/admin/../login",
])("ignores %s", (path) => {
  expect(returnPath(path)).toBe("/admin");
});
