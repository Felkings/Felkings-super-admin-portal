import { expect, it } from "vitest";
import { formatPhone, toE164 } from "./phone";

it.each(["0241234567", "024 123 4567", "241234567", "+233 24 123 4567", "233241234567"])(
  "reads %s",
  (input) => {
    expect(toE164(input)).toBe("+233241234567");
  },
);

it.each(["", "12345", "02412345678", "+44 7700 900123", "024123456a"])("refuses %s", (input) => {
  expect(toE164(input)).toBeUndefined();
});

it("spaces a number out for reading", () => {
  expect(formatPhone("+233241234567")).toBe("+233 24 123 4567");
});
