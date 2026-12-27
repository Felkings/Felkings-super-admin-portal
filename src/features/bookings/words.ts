import type { Booking, RefundStatus } from "@/api/bookings";

/** Nothing to say when there's no refund. */
export const refundWords: Record<RefundStatus, string | undefined> = {
  none: undefined,
  requested: "Refund asked for",
  processing: "Refund on its way",
  refunded: "Refunded",
  rejected: "Refund refused",
};

const methods: Record<string, string> = {
  mtn_momo: "MTN Mobile Money",
  telecel_cash: "Telecel Cash",
  at_money: "AT Money",
  card: "Card",
};

/** An unknown code still reads as words: bank_transfer gives "Bank transfer". */
export function sentence(code: string) {
  const words = code.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
export const paymentMethod = (code: string) => methods[code] ?? sentence(code);

const events: Record<string, string> = {
  paid: "Paid",
  cancelled: "Cancelled",
  move_trip: "Moved to another trip",
  mark_completed: "Marked as travelled",
  edit_passenger: "Passenger's details corrected",
};
export const eventName = (event: string) => events[event] ?? sentence(event);

export type BookingAction = "cancel" | "move" | "travelled" | "passenger";

/** What can still be done with a booking. */
export function bookingActions({
  status,
  passengers,
}: Pick<Booking, "status" | "passengers">): BookingAction[] {
  // The API can't say which passenger to correct when there are several (docs/PLAN.md, gap 5).
  const correct: BookingAction[] = passengers.length === 1 ? ["passenger"] : [];
  if (status === "confirmed") return ["cancel", "move", ...correct];
  if (status === "missed") return ["move", "travelled"];
  return [];
}
