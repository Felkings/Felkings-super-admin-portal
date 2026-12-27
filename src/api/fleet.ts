// Buses, drivers and boarding staff. docs/portal-api.md, sections 6, 7 and 14.
import { z } from "zod";
import { authenticated } from "@/auth";
import { type DocumentFilter, documentState, named, pagedQuery } from "./paged";

const status = z.enum(["active", "inactive", "suspended"]);
export type FleetStatus = z.infer<typeof status>;

const bus = z.object({
  id: z.string(),
  company: named,
  registrationNumber: z.string(),
  busType: z.string(),
  capacity: z.int(),
  status,
  statusReason: z.string().nullish(),
  documents: z.array(
    z.object({
      type: z.enum(["insurance", "roadworthy"]),
      fileId: z.string(),
      expiresOn: z.iso.date().optional(),
      state: documentState,
    }),
  ),
});
export type Bus = z.infer<typeof bus>;

const crew = z.object({
  id: z.string(),
  company: named,
  role: z.enum(["driver", "staff"]),
  name: z.string(),
  phone: z.string(),
  status,
  statusReason: z.string().nullish(),
  licenceExpiry: z.iso.date().nullish(),
  documents: z.array(
    z.object({ type: z.enum(["licence", "id"]), fileId: z.string(), state: documentState }),
  ),
  upcomingTrips: z.int(),
});
export type CrewMember = z.infer<typeof crew>;

export interface FleetFilters {
  search?: string;
  companyId?: string;
  status?: FleetStatus;
  documents?: DocumentFilter;
  cursor?: string;
}

export const busesQuery = (filters: FleetFilters) =>
  pagedQuery("buses", "/admin/buses", bus, filters);

export const crewQuery = (filters: FleetFilters & { role?: CrewMember["role"] }) =>
  pagedQuery("crew", "/admin/crew", crew, filters);

export interface Suspension {
  suspended: boolean;
  reason?: string;
}

export const suspendBus = (id: string, body: Suspension) =>
  authenticated(`/admin/buses/${id}/suspension`, bus, { method: "PUT", body });

export const suspendCrew = (id: string, body: Suspension) =>
  authenticated(`/admin/crew/${id}/suspension`, crew, { method: "PUT", body });
