// docs/portal-api.md, sections 9 and 14.
import { z } from "zod";
import { money } from "./client";
import { adapted, companyOf, isObject, named, oneQuery, pagedQuery } from "./paged";

const status = z.enum(["scheduled", "in_progress", "completed", "cancelled"]);
export type TripStatus = z.infer<typeof status>;
const time = z.iso.datetime({ offset: true });

const trip = z.object({
  id: z.string(),
  company: named,
  route: z.object({ id: z.string(), origin: z.string(), destination: z.string() }),
  /** After a delay these are the new times. The timetable is inside `delay`. */
  departsAt: time,
  arrivesAt: time.nullish(),
  status,
  bus: z.object({ id: z.string(), registrationNumber: z.string(), busType: z.string() }).nullish(),
  driver: named.extend({ phone: z.string() }).nullish(),
  staff: z.array(named),
  fare: money.nullish(),
  capacity: z.int().nullish(),
  sold: z.int(),
  held: z.int(),
  blocked: z.int(),
  boarded: z.int().optional(),
  openReports: z.int(),
  delay: z
    .object({
      minutes: z.int(),
      reason: z.string().nullish(),
      departsAt: time,
    })
    .nullish(),
  startedAt: time.nullish(),
  endedAt: time.nullish(),
  /** Nobody started it, so the server closed it. It may not have run. */
  autoClosed: z.boolean().nullish(),
  position: z.object({ latitude: z.number(), longitude: z.number(), updatedAt: time }).nullish(),
});
export type Trip = z.infer<typeof trip>;

const report = z.object({
  id: z.string(),
  kind: z.enum(["delay", "breakdown", "incident"]),
  canContinue: z.boolean().optional(),
  note: z.string().nullish(),
  reportedBy: z.string(),
  createdAt: time,
  status: z.enum(["open", "closed"]),
});
/** The server keeps the timetable on the trip, and says when a position was recorded, not updated. */
const reshaped = (raw: Record<string, unknown>) => {
  const { delay, position, staff, reports } = raw;
  return {
    ...companyOf(raw),
    staff: Array.isArray(staff) ? staff : [],
    ...(isObject(delay) && { delay: { departsAt: raw.timetableDepartsAt, ...delay } }),
    ...(isObject(position) && { position: { updatedAt: position.recordedAt, ...position } }),
    ...(Array.isArray(reports) && { reports: reports.map(reportOf) }),
  };
};
/** The server sends the driver's name alone, and the note as `reason`. */
const reportOf = (raw: unknown) =>
  isObject(raw)
    ? {
        ...raw,
        note: raw.note ?? raw.reason,
        reportedBy: isObject(raw.reportedBy) ? raw.reportedBy.name : raw.reportedBy,
      }
    : raw;
// The contract says a trip has its driver reports, but not under which name.
const tripDetails = trip.extend({ reports: z.array(report).default([]) });
export type TripDetails = z.infer<typeof tripDetails>;

export interface TripFilters {
  companyId?: string;
  from?: string;
  to?: string;
  status?: TripStatus;
  needsAttention?: true;
  /** 25 unless given, 100 at most. */
  limit?: number;
  cursor?: string;
}

export const tripsQuery = (filters: TripFilters) =>
  pagedQuery("trips", "/admin/trips", adapted(reshaped, trip), filters);

/** Home shows both of these. `total` counts every match, so one row is enough for a number. */
export const tripsToCheckQuery = (from: string) =>
  tripsQuery({ needsAttention: true, from, limit: 1 });
export const tripsUnderWayQuery = tripsQuery({ status: "in_progress", limit: 4 });

export const tripQuery = (id: string) =>
  oneQuery("trips", "/admin/trips", adapted(reshaped, tripDetails), id);
