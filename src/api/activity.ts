// docs/portal-api.md, sections 4 (alerts) and 12 (activity log).
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated } from "@/auth";
import { empty, notFiltered } from "./client";
import { adapted, pageOf, withParams } from "./paged";

const time = z.iso.datetime({ offset: true });
const target = z.object({ type: z.string(), id: z.string() });
export type Target = z.infer<typeof target>;
const values = z.record(z.string(), z.unknown()).nullish();

const record = z.object({
  id: z.string(),
  at: time,
  user: z.object({ id: z.string(), name: z.string(), role: z.string() }),
  action: z.string(),
  target: target.nullish(),
  before: values,
  after: values,
  ip: z.string().nullish(),
});
const entry = adapted((raw) => {
  if (raw.user) return {};
  // The server has one free-form `extra` where before and after may be.
  const extra = values.safeParse(raw.extra).data;
  const split = extra && ("before" in extra || "after" in extra);
  return {
    at: raw.createdAt,
    user: {
      id: raw.actorId ?? "",
      name: raw.actorName || "The system",
      role: raw.actorType ?? "system",
    },
    target:
      raw.targetType && raw.targetId
        ? { type: String(raw.targetType).toLowerCase(), id: raw.targetId }
        : null,
    before: split ? extra.before : null,
    after: split ? extra.after : extra,
    ip: raw.ipAddress,
  };
}, record);
export type ActivityEntry = z.infer<typeof record>;

export interface ActivityFilters {
  userId?: string;
  companyId?: string;
  from?: string;
  to?: string;
  cursor?: string;
}
/** The filters under the server's names. The download needs them too. */
export const activityParams = ({ from, to, ...rest }: ActivityFilters) => ({
  ...rest,
  dateFrom: from,
  dateTo: to,
});
// The server may send each entry inside its own list.
const entries = z.preprocess(
  (raw) =>
    raw && typeof raw === "object" && "items" in raw && Array.isArray(raw.items)
      ? { ...raw, items: raw.items.flat() }
      : raw,
  pageOf(entry),
);
export const activityQuery = (filters: ActivityFilters) =>
  queryOptions({
    queryKey: ["activity", "list", filters],
    queryFn: async ({ signal }) => {
      const page = await authenticated(
        withParams("/admin/activity", activityParams(filters)),
        entries,
        { signal },
      );
      if (filters.userId && page.items.some(({ user }) => user.id !== filters.userId)) {
        throw notFiltered("person");
      }
      return page;
    },
  });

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
      z.object({ items: z.array(alert), unreadCount: z.int().nonnegative() }),
      { signal },
    ),
  refetchInterval: 60_000,
});

/** No ids means all of them. */
export const markAlertsRead = (ids?: string[]) =>
  authenticated("/portal/notifications/read", empty, { method: "POST", body: ids ? { ids } : {} });
