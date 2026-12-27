import { z } from "zod";
import type { GroupBy } from "@/api/dashboard";
import { addDays, daysBetween, today } from "@/lib/dates";

export const presets = { "7d": 7, "30d": 30, "90d": 90, "12m": 365 } as const;

const metric = z.enum(["revenue", "commission", "bookings", "newUsers"]);
const isoDate = z.iso.date().optional().catch(undefined);

export type Metric = z.infer<typeof metric>;

/** What the dashboard keeps in its address. Anything unreadable falls back to the default. */
export const dashboardSearch = z.object({
  range: z.enum(["7d", "30d", "90d", "12m", "custom"]).optional().catch(undefined),
  from: isoDate,
  to: isoDate,
  metric: metric.optional().catch(undefined),
});

export type DashboardSearch = z.infer<typeof dashboardSearch>;

export interface Period {
  from: string;
  to: string;
  groupBy: GroupBy;
}

function groupFor(days: number): GroupBy {
  if (days <= 31) return "day";
  return days <= 182 ? "week" : "month";
}

/** Presets end today. Custom dates typed the wrong way round are swapped. */
export function periodFor(search: DashboardSearch, now = today()): Period {
  let from: string;
  let to = now;
  if (search.range === "custom") {
    [from = now, to = now] = [search.from ?? addDays(now, -29), search.to ?? now].sort();
  } else {
    from = addDays(now, 1 - presets[search.range ?? "30d"]);
  }
  return { from, to, groupBy: groupFor(daysBetween(from, to)) };
}

/** The hour in Ghana, whatever the laptop is set to. */
export function greeting(now = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: "Africa/Accra",
    }).format(now),
  );
  if (hour < 12) return "Good morning";
  return hour < 17 ? "Good afternoon" : "Good evening";
}

/** The same number of days, just before. */
export function previousPeriod({ from, to, groupBy }: Period): Period {
  return { from: addDays(from, -daysBetween(from, to)), to: addDays(from, -1), groupBy };
}

/** Growth as a fraction, or undefined when there is nothing to compare with. */
export function change(now: number, before: number | undefined) {
  return before ? (now - before) / before : undefined;
}
