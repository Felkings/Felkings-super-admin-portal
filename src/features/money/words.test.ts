import { expect, it } from "vitest";
import type { Refund } from "@/api/finance";
import { lastWeek } from "@/lib/dates";
import { canRetry, percentage, periodText } from "./words";

it("reads commission rates", () => {
  expect(percentage("7.5")).toBe(7.5);
  expect(percentage("0")).toBe(0);
  for (const wrong of ["", "101", "-1", "7.555", "8%"]) expect(percentage(wrong)).toBeUndefined();
});

it("offers to resend only refunds that are stuck", () => {
  const now = Date.parse("2026-12-20T12:00:00Z");
  const refund = { status: "processing", createdAt: "2026-12-19T11:00:00Z" } as Refund;
  expect(canRetry(refund, now)).toBe(true);
  expect(canRetry({ ...refund, createdAt: "2026-12-20T11:00:00Z" }, now)).toBe(false);
  expect(canRetry({ ...refund, status: "refunded" }, now)).toBe(false);
});

it("finds the last full week, also from a Sunday and a Monday", () => {
  const week = { from: "2026-12-14", to: "2026-12-20" };
  expect(lastWeek("2026-12-27")).toEqual(week);
  expect(lastWeek("2026-12-21")).toEqual(week);
  expect(lastWeek("2026-12-28")).toEqual({ from: "2026-12-21", to: "2026-12-27" });
});

it("repeats the year only when it changes", () => {
  expect(periodText("2026-12-14", "2026-12-20")).toBe("14 Dec to 20 Dec 2026");
  expect(periodText("2026-12-28", "2027-01-03")).toBe("28 Dec 2026 to 3 Jan 2027");
});
