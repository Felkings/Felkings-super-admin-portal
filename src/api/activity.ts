// docs/portal-api.md, sections 4 (alerts) and 12 (activity log).
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated } from "@/auth";
import { empty } from "./client";
import { pagedQuery, pageOf } from "./paged";

const time = z.iso.datetime({ offset: true });
const target = z.object({ type: z.string(), id: z.string() });
export type Target = z.infer<typeof target>;
const values = z.record(z.string(), z.unknown()).nullish();

const entry = z.object({
  id: z.string(),
  at: time,
  user: z.object({ id: z.string(), name: z.string(), role: z.string() }),
  action: z.string(),
  target: target.nullish(),
  before: values,
  after: values,
  ip: z.string().nullish(),
});
export type ActivityEntry = z.infer<typeof entry>;

export interface ActivityFilters {
  userId?: string;
  companyId?: string;
  from?: string;
  to?: string;
  cursor?: string;
}
export const activityQuery = (filters: ActivityFilters) =>
  pagedQuery("activity", "/admin/activity", entry, filters);

const alert = z.object({
  id: z.string(),
  kind: z.string(),
  title: z.string(),
  body: z.string().nullish(),
  createdAt: time,
  read: z.boolean(),
  target: target.nullish(),
});
export type Alert = z.infer<typeof alert>;

export const alertsQuery = queryOptions({
  queryKey: ["alerts"],
  queryFn: ({ signal }) =>
    authenticated(
      "/portal/notifications",
      pageOf(alert).extend({ unreadCount: z.int().nonnegative() }),
      { signal },
    ),
  refetchInterval: 60_000,
});

/** No ids means all of them. */
export const markAlertsRead = (ids?: string[]) =>
  authenticated("/portal/notifications/read", empty, { method: "POST", body: ids ? { ids } : {} });
