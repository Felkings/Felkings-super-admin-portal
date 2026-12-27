import type { Dashboard, DashboardPoint } from "@/api/dashboard";
import { formatMoney, formatMoneyShort, formatMoneyWhole } from "@/lib/money";
import type { Metric } from "./period";

const count = new Intl.NumberFormat("en-GH");
const compact = new Intl.NumberFormat("en-GH", { notation: "compact" });

const money = {
  format: (amount: number) => formatMoney({ amount, currency: "GHS" }),
  formatHeadline: (amount: number) => formatMoneyWhole({ amount, currency: "GHS" }),
  formatShort: (amount: number) => formatMoneyShort({ amount, currency: "GHS" }),
};
const plain = {
  format: (value: number) => count.format(value),
  formatHeadline: (value: number) => count.format(value),
  formatShort: (value: number) => compact.format(value),
};

export const metrics: Record<
  Metric,
  {
    label: string;
    format: (value: number) => string;
    formatHeadline: (value: number) => string;
    formatShort: (value: number) => string;
  }
> = {
  revenue: { label: "Revenue", ...money },
  commission: { label: "Commission", ...money },
  bookings: { label: "Bookings", ...plain },
  newUsers: { label: "New users", ...plain },
};

/** One figure: pesewas for money. Undefined when the server left it out for this role. */
export function metricValue(
  source: Dashboard | DashboardPoint,
  metric: Metric,
): number | undefined {
  const value = source[metric];
  return typeof value === "object" ? value.amount : value;
}

/** The figures the server sent. Support agents get no money. */
export function metricsIn(dashboard: Dashboard): Metric[] {
  return (Object.keys(metrics) as Metric[]).filter(
    (metric) => metricValue(dashboard, metric) !== undefined,
  );
}
