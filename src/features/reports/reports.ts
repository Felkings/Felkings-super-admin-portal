import type { Report, ReportName, ReportValue } from "@/api/reports";
import { formatMoney, formatMoneyShort } from "@/lib/money";

type Kind = "money" | "count" | "percent";
export type Grouping = "day" | "week" | "month" | "company" | "route";

export const timeGroups: Grouping[] = ["day", "week", "month"];
export const groupNames: Record<Grouping, string> = {
  day: "By day",
  week: "By week",
  month: "By month",
  company: "By company",
  route: "By route",
};

interface ReportInfo {
  label: string;
  description: string;
  /** Empty when the report has only one way to be read. */
  groups: Grouping[];
  /** The first one is what the chart and the bars show. */
  values: ReportValue[];
  byCompany: boolean;
}

export const reports: Record<ReportName, ReportInfo> = {
  revenue: {
    label: "Revenue",
    description: "What customers paid for tickets, counted by the day the bus leaves.",
    groups: [...timeGroups, "company", "route"],
    values: ["revenue", "refunds", "bookings"],
    byCompany: true,
  },
  commission: {
    label: "Commission",
    description: "What the platform kept, counted by the day the bus leaves.",
    groups: [...timeGroups, "company"],
    values: ["commission"],
    byCompany: true,
  },
  "top-routes": {
    label: "Top routes",
    description: "Where people travel most, counted by the day the bus leaves.",
    groups: [],
    values: ["bookings", "revenue"],
    byCompany: true,
  },
  occupancy: {
    label: "Full buses",
    description: "How many of the seats were sold, counted by the day the bus leaves.",
    groups: ["company", "route"],
    values: ["occupancyPercent", "ticketsSold"],
    byCompany: true,
  },
  "user-growth": {
    label: "New users",
    description: "People who joined the app.",
    groups: timeGroups,
    values: ["newUsers", "totalUsers"],
    byCompany: false,
  },
};

export const values: Record<ReportValue, { label: string; kind: Kind }> = {
  revenue: { label: "Revenue", kind: "money" },
  refunds: { label: "Refunds", kind: "money" },
  bookings: { label: "Bookings", kind: "count" },
  commission: { label: "Commission", kind: "money" },
  ticketsSold: { label: "Seats sold", kind: "count" },
  occupancyPercent: { label: "Seats filled", kind: "percent" },
  newUsers: { label: "New users", kind: "count" },
  totalUsers: { label: "All users", kind: "count" },
};

const count = new Intl.NumberFormat("en-GH");
const compact = new Intl.NumberFormat("en-GH", { notation: "compact" });

/** Pesewas for money. */
export function numberOf(source: Report["totals"], key: ReportValue) {
  const value = source[key];
  return (typeof value === "object" ? value.amount : value) ?? 0;
}
export function formatValue(key: ReportValue, value: number, short = false) {
  switch (values[key].kind) {
    case "money":
      return (short ? formatMoneyShort : formatMoney)({ amount: value, currency: "GHS" });
    case "percent":
      return `${value}%`;
    default:
      return (short ? compact : count).format(value);
  }
}

/** The way asked for if this report has it, else its usual one. */
export function groupingFor(name: ReportName, wanted: Grouping | undefined, usual: Grouping) {
  const { groups } = reports[name];
  if (wanted && groups.includes(wanted)) return wanted;
  return groups.includes(usual) ? usual : groups[0];
}
