import { expect, it } from "vitest";
import { progress } from "./progress";

const trip = { departsAt: "2026-12-27T08:00:00Z", arrivesAt: "2026-12-27T12:00:00Z" };
const at = (time: string) => Date.parse(`2026-12-27T${time}:00Z`);

it("follows the clock between leaving and arriving", () => {
  expect(progress(trip, at("09:00"))).toBe(0.25);
  expect(progress({ ...trip, startedAt: "2026-12-27T10:00:00Z" }, at("11:00"))).toBe(0.5);
});

it("stays on the route when the bus is early or late", () => {
  expect(progress(trip, at("07:00"))).toBe(0);
  expect(progress(trip, at("15:00"))).toBe(1);
  expect(progress({ ...trip, arrivesAt: trip.departsAt }, at("08:00"))).toBe(1);
});
