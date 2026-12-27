import type { LinkProps } from "@tanstack/react-router";
import type { ActivityEntry, Target } from "@/api/activity";
import { money } from "@/api/client";
import { sentence } from "@/features/bookings/words";
import { formatMoney } from "@/lib/money";

const actions: Record<string, string> = {
  "booking.cancel": "Cancelled a booking",
  "booking.override": "Changed a booking",
  "company.approve": "Approved a company",
  "company.reject": "Rejected a company",
  "company.suspend": "Suspended a company",
  "company.reactivate": "Reactivated a company",
  "commission.update": "Changed a commission rate",
  "customer.block": "Stopped a customer from booking",
  "payout.create": "Prepared a payout",
  "payout.complete": "Marked a payout as paid",
  "review.hide": "Hid a review",
  "settings.update": "Changed the settings",
};
/** The API has no list of actions, so an unknown one is read as words: bus.suspend, "Bus suspend". */
export const actionName = (action: string) =>
  actions[action] ?? sentence(action.replaceAll(".", " "));

type RecordLink = Pick<LinkProps, "to" | "params" | "search">;

/** Where a record can be seen. Undefined for things without a page. */
export function targetLink({ type, id }: Target): RecordLink | undefined {
  switch (type) {
    case "booking":
      return { to: "/admin/bookings/$bookingId", params: { bookingId: id } };
    case "trip":
      return { to: "/admin/trips/$tripId", params: { tripId: id } };
    case "company":
      return { to: "/admin/companies/$companyId", params: { companyId: id } };
    case "customer":
      return { to: "/admin/customers/$customerId", params: { customerId: id } };
    case "payout":
      return { to: "/admin/payouts/$payoutId", params: { payoutId: id } };
    // No page for one bus, crew member, refund or review (docs/PLAN.md, gap 6).
    case "bus":
      return { to: "/admin/buses" };
    case "crew":
      return { to: "/admin/crew" };
    case "refund":
      return { to: "/admin/refunds" };
    case "review":
      return { to: "/admin/reviews" };
  }
}

function valueText(value: unknown): string {
  if (value === null || value === undefined || value === "") return "nothing";
  if (typeof value === "boolean") return value ? "yes" : "no";
  const amount = money.safeParse(value);
  if (amount.success) return formatMoney(amount.data);
  if (typeof value === "object") return JSON.stringify(value);
  return String(value).replaceAll("_", " ");
}
/** seatHoldMinutes gives "Seat hold minutes". */
const fieldName = (key: string) => sentence(key.replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase());

/** What changed, one line for each field that's different. */
export function changes({ before, after }: Pick<ActivityEntry, "before" | "after">): string[] {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  return keys.flatMap((key) => {
    const [old, now] = [before?.[key], after?.[key]];
    if (JSON.stringify(old) === JSON.stringify(now)) return [];
    return old === undefined
      ? `${fieldName(key)}: ${valueText(now)}`
      : `${fieldName(key)}: ${valueText(old)} → ${valueText(now)}`;
  });
}
