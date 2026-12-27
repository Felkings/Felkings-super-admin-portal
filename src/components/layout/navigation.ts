import {
  Building2,
  Bus,
  CalendarClock,
  ChartColumn,
  House,
  type LucideIcon,
  Settings,
  Star,
  Ticket,
  Users,
  Wallet,
} from "lucide-react";
import { can, type User } from "@/auth";

export interface NavPage {
  label: string;
  path: string;
}

export interface NavItem {
  label: string;
  icon: LucideIcon;
  /** The pages inside, shown as tabs when there is more than one. The menu opens the first. */
  pages: [NavPage, ...NavPage[]];
}

const single = (label: string, path: string, icon: LucideIcon): NavItem => ({
  label,
  icon,
  pages: [{ label, path }],
});

/** The whole menu: few entries, with related pages as tabs. Show it through visibleNavigation. */
export const navigation: NavItem[] = [
  single("Home", "/admin", House),
  single("Bookings", "/admin/bookings", Ticket),
  single("Trips", "/admin/trips", CalendarClock),
  single("Customers", "/admin/customers", Users),
  {
    label: "Companies",
    icon: Building2,
    pages: [
      { label: "All companies", path: "/admin/companies" },
      { label: "Approvals", path: "/admin/approvals" },
    ],
  },
  {
    label: "Buses and drivers",
    icon: Bus,
    pages: [
      { label: "Buses", path: "/admin/buses" },
      { label: "Drivers and staff", path: "/admin/crew" },
    ],
  },
  single("Reviews", "/admin/reviews", Star),
  {
    label: "Money",
    icon: Wallet,
    pages: [
      { label: "Payments", path: "/admin/transactions" },
      { label: "Refunds", path: "/admin/refunds" },
      { label: "Payouts", path: "/admin/payouts" },
      { label: "Commission", path: "/admin/commission" },
      { label: "Reconciliation", path: "/admin/reconciliation" },
    ],
  },
  single("Reports", "/admin/reports", ChartColumn),
  {
    label: "Settings",
    icon: Settings,
    pages: [
      { label: "General", path: "/admin/settings" },
      { label: "Terms and FAQs", path: "/admin/content" },
      { label: "Locations", path: "/admin/stations" },
      { label: "Announcements", path: "/admin/announcements" },
      { label: "Staff users", path: "/admin/staff" },
      { label: "Activity log", path: "/admin/activity" },
    ],
  },
];

/** The menu one person sees. Entries with no page left are dropped. */
export function visibleNavigation(user: User): NavItem[] {
  return navigation.flatMap((item) => {
    const [first, ...rest] = item.pages.filter((page) => can(user, page.path));
    return first ? [{ ...item, pages: [first, ...rest] }] : [];
  });
}

/** The menu page an address belongs to: /admin/companies/vip gives All companies. */
export function findNavPage(pathname: string): NavPage | undefined {
  const path = pathname.replace(/\/+$/, "");
  return navigation
    .flatMap((item) => item.pages)
    .find((page) =>
      page.path === "/admin"
        ? path === "/admin"
        : path === page.path || path.startsWith(`${page.path}/`),
    );
}
