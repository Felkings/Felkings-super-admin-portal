import type { BookingStatus } from "@/api/bookings";
import type { Money } from "@/api/client";
import type { Dashboard, DashboardParams, GroupBy } from "@/api/dashboard";
import { addDays } from "@/lib/dates";

const ghs = (amount: number): Money => ({ amount, currency: "GHS" });

function day(date: string) {
  const number = Date.parse(date) / 86_400_000;
  const noise = Math.abs(Math.sin(number * 12.9898) * 43758.5453) % 1;
  const weekday = new Date(date).getUTCDay();
  const busy = weekday === 5 || weekday === 0 ? 1.35 : 1;
  const growth = 1 + (number - 20_600) / 900;
  const bookings = Math.round(150 * growth * busy * (0.85 + noise * 0.3));
  const fare = 14_000 + Math.round(noise * 20) * 100;
  return { bookings, newUsers: Math.round(bookings * (0.16 + noise * 0.08)), fare };
}

function bucket(date: string, groupBy: GroupBy) {
  if (groupBy === "month") return `${date.slice(0, 7)}-01`;
  if (groupBy === "week") return addDays(date, -((new Date(date).getUTCDay() + 6) % 7));
  return date;
}

export function sampleDashboard(
  { from, to, groupBy }: DashboardParams,
  withMoney: boolean,
): Dashboard {
  const points = new Map<string, { bookings: number; newUsers: number; revenue: number }>();
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const key = bucket(date, groupBy);
    const point = points.get(key) ?? { bookings: 0, newUsers: 0, revenue: 0 };
    const { bookings, newUsers, fare } = day(date);
    point.bookings += bookings;
    point.newUsers += newUsers;
    point.revenue += bookings * fare;
    points.set(key, point);
  }
  const money = (revenue: number) =>
    withMoney ? { revenue: ghs(revenue), commission: ghs(Math.round(revenue * 0.08)) } : {};
  const rows = [...points];
  const sum = (key: "bookings" | "newUsers" | "revenue") =>
    rows.reduce((total, [, point]) => total + point[key], 0);
  return {
    bookings: sum("bookings"),
    newUsers: sum("newUsers"),
    ...money(sum("revenue")),
    activeCompanies: 4,
    activeTrips: 18,
    chart: rows.map(([date, { revenue, ...counts }]) => ({ date, ...counts, ...money(revenue) })),
  };
}

export const shares = {
  revenue: [
    ["vip", "VIP Jeoun Transport", 0.38],
    ["stc", "Intercity STC", 0.29],
    ["2m", "2M Express", 0.2],
    ["oa", "O.A. Travel & Tours", 0.13],
  ],
  "top-routes": [
    ["rte_1", "Accra to Kumasi", 0.31],
    ["rte_2", "Kumasi to Accra", 0.27],
    ["rte_3", "Accra to Takoradi", 0.14],
    ["rte_4", "Accra to Cape Coast", 0.09],
    ["rte_5", "Kumasi to Tamale", 0.07],
  ],
} as const;

export const rows: [string, string, string, string, number, BookingStatus][] = [
  ["ACC-KUM-7Q4K", "Ama Owusu", "VIP Jeoun Transport", "Accra to Kumasi", 15_000, "confirmed"],
  ["ACC-TAK-9D2B", "Kofi Mensah", "Intercity STC", "Accra to Takoradi", 12_500, "completed"],
  ["KUM-TAM-3R8P", "Esi Boateng", "2M Express", "Kumasi to Tamale", 21_000, "cancelled"],
  ["ACC-CAP-5H1N", "Yaw Darko", "O.A. Travel & Tours", "Accra to Cape Coast", 8_000, "confirmed"],
  ["KUM-ACC-8L6W", "Abena Sarpong", "VIP Jeoun Transport", "Kumasi to Accra", 15_000, "missed"],
];
