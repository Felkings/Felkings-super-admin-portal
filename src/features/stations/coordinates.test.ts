import { expect, it } from "vitest";
import { coordinates } from "./coordinates";

it("reads a position copied from Google Maps", () => {
  expect(coordinates.parse("5.5711, -0.2131")).toEqual({ latitude: 5.5711, longitude: -0.2131 });
});

it.each(["", "5.5711", "north, west", "-0.2131, 5.5711", "51.5, -0.12"])("refuses %s", (text) => {
  expect(coordinates.safeParse(text).success).toBe(false);
});
