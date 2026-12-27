import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated, session } from "@/auth";
import { type Money, money } from "./client";
export type GroupBy = "day" | "week" | "month";

export interface DashboardPoint {
  /** First day of the day, week or month. */
  date: string;
  bookings: number;
  newUsers: number;
  /** Left out for support agents. */
  revenue?: Money;
  commission?: Money;
}

export interface Dashboard {
  bookings: number;
  newUsers: number;
  revenue?: Money;
  commission?: Money;
  activeCompanies: number;
  activeTrips: number;
  chart: DashboardPoint[];
}

export interface DashboardParams {
  from: string;
  to: string;
  groupBy: GroupBy;
}

const count = z.int().nonnegative();
const data = z.object({ bookings: count, newUsers: count });
const finance = data.extend({ commission: money, revenue: money });
const totals = { activeCompanies: count, activeTrips: count };
const day = { date: z.iso.date() };
const admin = finance.extend({ ...totals, chart: z.array(finance.extend(day)) });
const support = data.extend({ ...totals, chart: z.array(data.extend(day)) });
export function dashboardQuery(filters: DashboardParams) {
  const user = session.getUser();
  return queryOptions({
    queryKey: ["dashboard", user?.id, user?.role, filters],
    retry: false,
    queryFn: ({ signal }): Promise<Dashboard> =>
      authenticated(
        `/admin/dashboard?${new URLSearchParams({ ...filters })}`,
        user?.role === "super_admin" ? admin : support,
        { signal },
      ),
  });
}
