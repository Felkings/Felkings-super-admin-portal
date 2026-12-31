// docs/portal-api.md, section 16.
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated } from "@/auth";
import { decimal, itemsOf, withParams } from "./paged";

const station = z.object({
  id: z.string(),
  city: z.string(),
  name: z.string(),
  latitude: decimal.nullable(),
  longitude: decimal.nullable(),
  /** How many routes use it, when the server says. */
  routes: z.int().nonnegative().optional(),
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
    queryFn: ({ signal }) =>
      authenticated(withParams("/admin/stations", filters), itemsOf(station), { signal }),
  });

export interface StationInput {
  city: string;
  name: string;
  latitude: number;
  longitude: number;
}
/** The server keeps six decimals and refuses more. */
const rounded = <Body extends Partial<StationInput>>({ latitude, longitude, ...rest }: Body) => ({
  ...rest,
  ...(latitude !== undefined && { latitude: latitude.toFixed(6) }),
  ...(longitude !== undefined && { longitude: longitude.toFixed(6) }),
});

export const createStation = (body: StationInput) =>
  authenticated("/admin/stations", station, { method: "POST", body: rounded(body) });

export const updateStation = (
  stationId: string,
  body: Partial<StationInput & Pick<Station, "status">>,
) =>
  authenticated(`/admin/stations/${encodeURIComponent(stationId)}`, station, {
    method: "PATCH",
    body: rounded(body),
  });
