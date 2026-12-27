import { expect, it } from "vitest";
import { bookingActions, eventName, paymentMethod } from "./words";

const passenger = { name: "Ama", phone: "+233241234567", boarded: false };

it("offers only what a booking still allows", () => {
  const one = [passenger];
  expect(bookingActions({ status: "confirmed", passengers: one })).toEqual([
    "cancel",
    "move",
    "passenger",
  ]);
  expect(bookingActions({ status: "confirmed", passengers: [passenger, passenger] })).toEqual([
    "cancel",
    "move",
  ]);
  expect(bookingActions({ status: "missed", passengers: one })).toEqual(["move", "travelled"]);
  expect(bookingActions({ status: "completed", passengers: one })).toEqual([]);
  expect(bookingActions({ status: "cancelled", passengers: one })).toEqual([]);
});

it("reads unknown codes as words", () => {
  expect(paymentMethod("bank_transfer")).toBe("Bank transfer");
  expect(eventName("seat_changed")).toBe("Seat changed");
});
