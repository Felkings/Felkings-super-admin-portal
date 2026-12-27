import { CheckCheck, CircleCheck, CircleX, Clock, Hourglass } from "lucide-react";
import type { Difference, Refund } from "@/api/finance";
import { sentence } from "@/features/bookings/words";
import { formatDate } from "@/lib/dates";

export const paymentStatuses = {
  success: { label: "Paid", icon: CircleCheck },
  pending: { label: "Waiting", icon: Hourglass, tone: "attention" },
  failed: { label: "Failed", icon: CircleX, tone: "stopped" },
} as const;

export const refundStatuses = {
  requested: { label: "Asked for", icon: Hourglass, tone: "attention" },
  processing: { label: "On its way", icon: Clock },
  refunded: { label: "Refunded", icon: CheckCheck },
  rejected: { label: "Refused", icon: CircleX, tone: "stopped" },
} as const;

export const payoutStatuses = {
  scheduled: { label: "To send", icon: Hourglass, tone: "attention" },
  completed: { label: "Paid", icon: CheckCheck },
} as const;

const reasons: Record<string, string> = {
  customer_cancelled: "Customer cancelled",
  company_cancelled: "Company cancelled the trip",
  platform_cancelled: "Cancelled by our team",
};
export const refundReason = (code: string) => reasons[code] ?? sentence(code);

export const differenceKinds: Record<Difference["kind"], string> = {
  missing_here: "Paystack has this payment, we don't",
  missing_at_paystack: "We have this payment, Paystack doesn't",
  amount_differs: "The amounts are different",
  status_differs: "One says paid, the other doesn't",
};

/**
 * Whether sending a refund again makes sense: it has been on its way for over a day. The API has no
 * "failed" status (docs/PLAN.md, gap 4), and the server checks with Paystack before paying.
 */
export const canRetry = ({ status, createdAt }: Refund, now = Date.now()) =>
  status === "processing" && now - Date.parse(createdAt) > 86_400_000;

/** "14 Dec to 20 Dec 2026" */
export const periodText = (from: string, to: string) =>
  `${formatDate(from, from.slice(0, 4) === to.slice(0, 4) ? "short" : "full")} to ${formatDate(to)}`;

/** "7.5" as a number. Undefined unless it's a rate from 0 to 100 with at most two decimals. */
export function percentage(text: string) {
  const value = Number(text);
  return /^\d{1,3}(\.\d{1,2})?$/.test(text.trim()) && value <= 100 ? value : undefined;
}
