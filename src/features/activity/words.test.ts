import { expect, it } from "vitest";
import { actionName, changes } from "./words";

it("reads actions it doesn't know as words", () => {
  expect(actionName("booking.cancel")).toBe("Cancelled a booking");
  expect(actionName("bus.suspend")).toBe("Bus suspend");
});

it("lists only what changed", () => {
  expect(
    changes({
      before: { status: "pending_review", seatHoldMinutes: 8, name: "VIP" },
      after: {
        status: "active",
        seatHoldMinutes: 10,
        name: "VIP",
        refund: { amount: 4550, currency: "GHS" },
      },
    }),
  ).toEqual(["Status: pending review → active", "Seat hold minutes: 8 → 10", "Refund: GH₵45.50"]);
  expect(changes({ before: null, after: undefined })).toEqual([]);
});
