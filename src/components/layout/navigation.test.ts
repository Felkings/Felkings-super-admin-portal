import { describe, expect, it } from "vitest";
import type { User } from "@/auth";
import { findNavPage, navigation, visibleNavigation } from "./navigation";

describe("findNavPage", () => {
  it.each([
    ["/admin", "Home"],
    ["/admin/", "Home"],
    ["/admin/companies", "All companies"],
    ["/admin/companies/vip", "All companies"],
    ["/admin/staff", "Staff users"],
  ])("%s belongs to %s", (path, label) => {
    expect(findNavPage(path)?.label).toBe(label);
  });

  it("doesn't match unknown pages or shared prefixes", () => {
    expect(findNavPage("/admin/unknown")).toBeUndefined();
    expect(findNavPage("/admin/companies-old")).toBeUndefined();
  });
});

it("has no repeated paths", () => {
  const paths = navigation.flatMap((item) => item.pages.map((page) => page.path));
  expect(new Set(paths).size).toBe(paths.length);
});

it("shows support agents only what they can open", () => {
  const agent: User = {
    id: "1",
    name: "Kofi",
    email: "k@example.com",
    role: "support_agent",
    twoFactorEnabled: false,
  };
  const menu = visibleNavigation(agent);
  expect(menu.map((item) => item.label)).toEqual([
    "Home",
    "Bookings",
    "Trips",
    "Customers",
    "Companies",
    "Buses and drivers",
    "Reviews",
  ]);
  expect(menu.find((item) => item.label === "Companies")?.pages).toHaveLength(1);
});
