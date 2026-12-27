import { expect, it } from "vitest";
import { lateness, tripProblems } from "./trip";

it("puts delays in words", () => {
  expect(lateness(0)).toBe("On time again");
  expect(lateness(45)).toBe("45 min late");
  expect(lateness(60)).toBe("1 h late");
  expect(lateness(95)).toBe("1 h 35 min late");
});

it("flags only trips that can still be fixed", () => {
  const trip = { bus: null, driver: null, openReports: 1 };
  expect(tripProblems({ ...trip, status: "scheduled" })).toHaveLength(3);
  expect(tripProblems({ ...trip, status: "completed" })).toEqual([]);
});
