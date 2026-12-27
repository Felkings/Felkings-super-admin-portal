import { expect, it } from "vitest";
import { formatValue, groupingFor } from "./reports";

it("keeps a grouping only when the report has it", () => {
  expect(groupingFor("revenue", "route", "day")).toBe("route");
  expect(groupingFor("commission", "route", "week")).toBe("week");
  expect(groupingFor("occupancy", undefined, "day")).toBe("company");
  expect(groupingFor("top-routes", "day", "day")).toBeUndefined();
});

it("formats each kind of value", () => {
  expect(formatValue("revenue", 1_234_550)).toBe("GH₵12,345.50");
  expect(formatValue("occupancyPercent", 74)).toBe("74%");
  expect(formatValue("bookings", 5871)).toBe("5,871");
});
