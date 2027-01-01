// docs/portal-api.md, sections 10 and 14.
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated, session } from "@/auth";
import { type Money, money } from "./client";
import { adapted, changed, companyOf, named, oneQuery, pagedQuery, pageOf } from "./paged";

/** `pending_payment` is booked but not paid. The server clears it when the seats are released. */
export const bookingStatus = z.enum([
  "pending_payment",
  "confirmed",
  "completed",
  "missed",
  "cancelled",
]);
export type BookingStatus = z.infer<typeof bookingStatus>;
const refundStatus = z.enum(["none", "requested", "processing", "refunded", "rejected"]);
export type RefundStatus = z.infer<typeof refundStatus>;
const time = z.iso.datetime({ offset: true });

const booking = z.object({
  id: z.string(),
  reference: z.string(),
  company: named,
  customer: z.object({ id: z.string().optional(), name: z.string(), phone: z.string() }),
  trip: z.object({
    id: z.string(),
    route: z.object({ origin: z.string(), destination: z.string() }),
    departsAt: time,
  }),
  passengers: z.array(
    z.object({
      name: z.string(),
      phone: z.string(),
      seatId: z.string().nullish(),
      /** Missing until the booking is paid. */
      boarded: z.boolean().optional(),
    }),
  ),
  status: bookingStatus,
  refundStatus,
  /** Left out for support agents until the client decides (docs/PLAN.md, gap 12). */
  total: money.optional(),
});
export type Booking = z.infer<typeof booking>;
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
/** The server puts the cities on the trip itself, and the boarding point in an object. */
const flattened = (raw: Record<string, unknown>) => {
  const { trip, boardingPoint } = raw;
  return {
    ...companyOf(raw),
    ...(isObject(trip) &&
      !trip.route && {
        trip: { ...trip, route: { origin: trip.origin, destination: trip.destination } },
      }),
    ...(isObject(boardingPoint) && { boardingPoint: boardingPoint.name }),
    messages: raw.messages ?? raw.messagesSent,
  };
};
const bookingReply = adapted(flattened, booking);

const bookingDetails = booking.extend({
  boardingPoint: z.string().nullish(),
  commission: money.optional(),
  paymentMethod: z.string().nullish(),
  paidAt: time.nullish(),
  otherLegId: z.string().nullish(),
  history: z.array(z.object({ at: time, event: z.string(), by: z.string() })),
  // The contract names these three without giving their shape.
  payment: z.object({ reference: z.string() }).nullish(),
  refunds: z
    .array(
      z.object({
        id: z.string(),
        amount: money.optional(),
        status: refundStatus,
        createdAt: time,
      }),
    )
    .default([]),
  messages: z.array(z.object({ at: time, channel: z.string(), text: z.string() })).default([]),
});
export type BookingDetails = z.infer<typeof bookingDetails>;

export interface BookingFilters {
  search?: string;
  companyId?: string;
  tripId?: string;
  from?: string;
  to?: string;
  status?: BookingStatus;
  cursor?: string;
}

export const bookingsQuery = (filters: BookingFilters) =>
  pagedQuery("bookings", "/admin/bookings", bookingReply, filters);

export const bookingQuery = (id: string) =>
  oneQuery("bookings", "/admin/bookings", adapted(flattened, bookingDetails), id);

export const recentBookingsQuery = queryOptions({
  queryKey: ["bookings", "recent"],
  queryFn: async ({ signal }) => {
    const { items } = await authenticated("/admin/bookings?limit=5", pageOf(bookingReply), {
      signal,
    });
    return session.getUser()?.role === "super_admin"
      ? items
      : items.map(({ total: _, ...rest }) => rest);
  },
});

export interface Cancellation {
  reason: string;
  /** Support agents: policy or full only. */
  refund: "policy" | "full" | "custom" | "none";
  refundAmount?: Money;
}

export type Override = { reason: string } & (
  | { action: "move_trip"; tripId: string }
  | { action: "mark_completed" }
  | { action: "edit_passenger"; passenger: { name: string; phone: string } }
);

// Send the same key again when retrying the same request, so it can't happen twice.
export const cancelBooking = (id: string, body: Cancellation, idempotencyKey: string) =>
  authenticated(`/admin/bookings/${id}/cancel`, changed, {
    method: "POST",
    body,
    idempotencyKey,
  });

export const overrideBooking = (id: string, body: Override, idempotencyKey: string) =>
  authenticated(`/admin/bookings/${id}/override`, changed, {
    method: "POST",
    body,
    idempotencyKey,
  });
