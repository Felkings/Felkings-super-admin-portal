// docs/portal-api.md, section 16.
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated } from "@/auth";
import { withParams } from "./paged";

const station = z.object({
  id: z.string(),
  city: z.string(),
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  /** How many routes use it. */
  routes: z.int().nonnegative(),
  status: z.enum(["active", "inactive"]),
});
export type Station = z.infer<typeof station>;

export interface StationFilters {
  search?: string;
  status?: Station["status"];
}

export const stationsQuery = (filters: StationFilters) =>
  queryOptions({
    queryKey: ["stations", filters],
    queryFn: async ({ signal }) =>
      (
        await authenticated(
          withParams("/admin/stations", filters),
          z.object({ items: z.array(station) }),
          { signal },
        )
      ).items,
  });

export type StationInput = Pick<Station, "city" | "name" | "latitude" | "longitude">;

export const createStation = (body: StationInput) =>
  authenticated("/admin/stations", station, { method: "POST", body });

export const updateStation = (
  stationId: string,
  body: Partial<StationInput & Pick<Station, "status">>,
) => authenticated(`/admin/stations/${stationId}`, station, { method: "PATCH", body });
