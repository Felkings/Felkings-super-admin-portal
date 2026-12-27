import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated, can, session } from "@/auth";
import { ApiError, money } from "./client";
import { withParams } from "./paged";

const row = z.object({
  key: z.string(),
  label: z.string(),
  bookings: z.int().nonnegative(),
  revenue: money,
});
export function topRowsQuery(
  report: "revenue" | "top-routes",
  { from, to }: { from: string; to: string },
) {
  const params = new URLSearchParams({ from, to });
  if (report === "revenue") params.set("groupBy", "company");
  return queryOptions({
    queryKey: ["report", report, from, to, session.getUser()?.id],
    retry: false,
    queryFn: async ({ signal }) => {
      if (!can(session.getUser(), "reports"))
        throw new ApiError(403, "forbidden", "Reports require super admin access.");
      const { rows } = await authenticated(
        `/admin/reports/${report}?${params}`,
        z.object({ rows: z.array(row) }),
        { signal },
      );
      return rows
        .sort((a, b) =>
          report === "revenue" ? b.revenue.amount - a.revenue.amount : b.bookings - a.bookings,
        )
        .slice(0, 5);
    },
  });
}

const count = z.int().nonnegative();
/** What each report can say about a row, and about all rows together. */
const values = {
  revenue: money.optional(),
  refunds: money.optional(),
  bookings: count.optional(),
  commission: money.optional(),
  ticketsSold: count.optional(),
  occupancyPercent: z.number().optional(),
  newUsers: count.optional(),
  totalUsers: count.optional(),
};
const report = z.object({
  totals: z.object(values),
  /** Grouped by time, `key` is the first day of the day, week or month. */
  rows: z.array(z.object({ key: z.string(), label: z.string(), ...values })),
});
export type Report = z.infer<typeof report>;
export type ReportValue = keyof typeof values;
export type ReportName = "revenue" | "commission" | "top-routes" | "occupancy" | "user-growth";

export interface ReportFilters {
  from: string;
  to: string;
  groupBy?: string;
  companyId?: string;
}
export const reportQuery = (name: ReportName, filters: ReportFilters) =>
  queryOptions({
    queryKey: ["report", "full", name, filters],
    queryFn: ({ signal }) =>
      authenticated(withParams(`/admin/reports/${name}`, filters), report, { signal }),
  });
