import { z } from "zod";

// A little beyond Ghana's borders. Catches swapped or mistyped numbers.
const bounds = { latitude: [4.5, 11.5], longitude: [-3.5, 1.5] } as const;

/** Reads "5.5711, -0.2131", the way Google Maps copies a place. */
export const coordinates = z.string().transform((value, context) => {
  const [, latitude, longitude] =
    /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(value)?.map(Number) ?? [];
  const fail = (message: string) => {
    context.addIssue({ code: "custom", message });
    return z.NEVER;
  };
  if (latitude === undefined || longitude === undefined) {
    return fail("Enter two numbers with a comma, such as 5.5711, -0.2131.");
  }
  if (
    latitude < bounds.latitude[0] ||
    latitude > bounds.latitude[1] ||
    longitude < bounds.longitude[0] ||
    longitude > bounds.longitude[1]
  ) {
    return fail("That place isn't in Ghana. Check the two numbers aren't swapped.");
  }
  return { latitude, longitude };
});

/** Whether a station has a place on the map. */
export const placed = <Place extends { latitude: number | null; longitude: number | null }>(
  place: Place,
): place is Place & { latitude: number; longitude: number } =>
  place.latitude !== null && place.longitude !== null;

export const mapLink = ({ latitude, longitude }: { latitude: number; longitude: number }) =>
  `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
