// Buses, drivers and boarding staff.
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated } from "@/auth";
import { notFiltered, notSaved } from "./client";
import {
  adapted,
  companyOf,
  type DocumentFilter,
  documentState,
  named,
  pageOf,
  withParams,
} from "./paged";

const status = z.enum(["active", "inactive", "suspended"]);
export type FleetStatus = z.infer<typeof status>;

const busFields = z.object({
  id: z.string(),
  company: named,
  registrationNumber: z.string(),
  make: z.string().nullish(),
  model: z.string().nullish(),
  year: z.int().nullish(),
  busType: z.string().optional(),
  capacity: z.int().optional(),
  status,
  statusReason: z.string().nullish(),
  /** Missing when the server doesn't send them, which isn't the same as having none. */
  documents: z
    .array(
      z.object({
        type: z.enum(["insurance", "roadworthy"]),
        fileId: z.string(),
        expiresOn: z.iso.date().optional(),
        state: documentState,
      }),
    )
    .optional(),
});
export type Bus = z.infer<typeof busFields>;
const bus = adapted(
  (raw) => ({
    ...companyOf(raw),
    registrationNumber: raw.registrationNumber ?? raw.registration,
  }),
  busFields,
);

const crewFields = z.object({
  id: z.string(),
  company: named,
  role: z.enum(["driver", "staff"]),
  name: z.string(),
  phone: z.string(),
  status,
  statusReason: z.string().nullish(),
  licenceExpiry: z.iso.date().nullish(),
  documents: z
    .array(z.object({ type: z.enum(["licence", "id"]), fileId: z.string(), state: documentState }))
    .optional(),
  upcomingTrips: z.int().optional(),
});
export type CrewMember = z.infer<typeof crewFields>;
const crew = adapted(
  (raw) => ({ ...companyOf(raw), statusReason: raw.statusReason ?? raw.deactivationReason }),
  crewFields,
);

export interface FleetFilters {
  search?: string;
  companyId?: string;
  status?: FleetStatus;
  documents?: DocumentFilter;
  cursor?: string;
}

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\d]/gu, "");
/** "024 100" and "+23324100" are the same start of a phone number. */
const local = (text: string) => plain(text).replace(/^(233|0)(?=\d)/, "");

/**
 * The backend's schema doesn't list every filter its description does, and an ignored filter
 * looks like a result. So a row that doesn't fit means the filter didn't work.
 */
export function checkFilters<Row extends { status: FleetStatus; documents?: unknown[] }>(
  rows: Row[],
  filters: FleetFilters,
  words: (row: Row) => (string | number | null | undefined)[],
) {
  const { search, documents } = filters;
  if (filters.status && rows.some((row) => row.status !== filters.status)) {
    throw notFiltered("status");
  }
  if (documents && rows.some((row) => !row.documents)) throw notFiltered("papers");
  if (search && plain(search)) {
    const fits = (row: Row) => {
      const text = words(row).map((word) => String(word ?? ""));
      return (
        text.some((word) => plain(word).includes(plain(search))) ||
        text.some((word) => local(word).includes(local(search)))
      );
    };
    if (!rows.every(fits)) throw notFiltered("search text");
  }
}

export const busesQuery = (filters: FleetFilters) =>
  queryOptions({
    queryKey: ["buses", "list", filters],
    queryFn: async ({ signal }) => {
      const page = await authenticated(withParams("/admin/buses", filters), pageOf(bus), {
        signal,
      });
      checkFilters(page.items, filters, (row) => [
        row.registrationNumber,
        `${row.make ?? ""} ${row.model ?? ""}`,
        row.company.name,
      ]);
      return page;
    },
  });

export const expiredBusesQuery = busesQuery({ documents: "expired" });

export const crewQuery = (filters: FleetFilters & { role?: CrewMember["role"] }) =>
  queryOptions({
    queryKey: ["crew", "list", filters],
    queryFn: async ({ signal }) => {
      // The server filters by `isActive`. It has no filter for suspended people alone.
      const isActive = filters.status && filters.status === "active";
      const page = await authenticated(
        withParams("/admin/crew", { ...filters, isActive }),
        pageOf(crew),
        { signal },
      );
      checkFilters(page.items, filters, (row) => [row.name, row.phone, row.company.name]);
      return page;
    },
  });

export interface Suspension {
  suspended: boolean;
  reason?: string;
}

async function suspend<Item extends { status: FleetStatus }>(
  path: string,
  schema: z.ZodType<Item>,
  body: Suspension,
) {
  const saved = await authenticated(`${path}/suspend`, schema, { method: "POST", body });
  // The backend's schema has no `suspended`, so lifting a suspension might not work.
  if ((saved.status === "suspended") !== body.suspended) {
    throw notSaved(body.suspended ? "the suspension" : "the end of the suspension");
  }
  return saved;
}
export const suspendBus = (id: string, body: Suspension) =>
  suspend(`/admin/buses/${id}`, bus, body);
export const suspendCrew = (id: string, body: Suspension) =>
  suspend(`/admin/crew/${id}`, crew, body);
