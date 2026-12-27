import { expect, it } from "vitest";
import { ruleSentences, wholeNumber } from "./rules";

it("explains cancellation rules, whatever their order", () => {
  expect(
    ruleSentences([
      { hoursBefore: 1, refundPercent: 50 },
      { hoursBefore: 24, refundPercent: 90 },
    ]),
  ).toEqual([
    "24 hours or more before leaving: 90% back",
    "1 hour or more before leaving: 50% back",
    "Less than 1 hour before leaving: nothing back",
  ]);
  expect(ruleSentences([])).toEqual(["No money back"]);
});

it("accepts only whole numbers within the limits", () => {
  const minutes = wholeNumber(5, 30);
  expect(minutes.safeParse("10").success).toBe(true);
  for (const wrong of ["4", "31", "7.5", "", "ten"]) {
    expect(minutes.safeParse(wrong).success).toBe(false);
  }
});
