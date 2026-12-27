import { describe, expect, it } from "vitest";
import { change, dashboardSearch, periodFor, previousPeriod } from "./period";

const now = "2027-01-15";

describe("periodFor", () => {
  it("shows the last 30 days by default, today included", () => {
    expect(periodFor({}, now)).toEqual({ from: "2026-12-17", to: now, groupBy: "day" });
  });

  it("groups longer periods by week, then month", () => {
    expect(periodFor({ range: "90d" }, now).groupBy).toBe("week");
    expect(periodFor({ range: "12m" }, now).groupBy).toBe("month");
  });

  it("swaps custom dates typed the wrong way round", () => {
    const search = { range: "custom", from: "2027-01-10", to: "2027-01-01" } as const;
    expect(periodFor(search, now)).toMatchObject({ from: "2027-01-01", to: "2027-01-10" });
  });
});

it("compares with the same number of days just before", () => {
  const period = { from: "2027-01-09", to: "2027-01-15", groupBy: "day" } as const;
  expect(previousPeriod(period)).toMatchObject({ from: "2027-01-02", to: "2027-01-08" });
});

it("has no growth figure without earlier data", () => {
  expect(change(120, 100)).toBeCloseTo(0.2);
  expect(change(120, 0)).toBeUndefined();
  expect(change(120, undefined)).toBeUndefined();
});

it("ignores an address it can't read", () => {
  const search = dashboardSearch.parse({ range: "decade", from: "yesterday", metric: "profit" });
  expect(periodFor(search, now)).toEqual(periodFor({}, now));
  expect(search.metric).toBeUndefined();
});
