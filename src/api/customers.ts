// docs/portal-api.md, section 14.
import { z } from "zod";
import { authenticated } from "@/auth";
import { bookingStatus } from "./bookings";
import { adapted, oneQuery, pagedQuery } from "./paged";

const status = z.enum(["active", "suspended", "blocked"]);
export type CustomerStatus = z.infer<typeof status>;
const time = z.iso.datetime({ offset: true });

const customer = z.object({
  id: z.string(),
  name: z.string(),
  phone: z.string(),
  status,
  bookings: z.int(),
  createdAt: time,
});
export type Customer = z.infer<typeof customer>;

const customerDetails = customer.extend({
  email: z.string().nullish(),
  statusReason: z.string().nullish(),
  /** The last day of a suspension. */
  until: z.iso.date().nullish(),
  recentBookings: z.array(
    z.object({
      id: z.string(),
      reference: z.string(),
      company: z.string(),
      /** "Accra to Kumasi". */
      route: z.string(),
      createdAt: time,
      status: bookingStatus,
    }),
  ),
});
export type CustomerDetails = z.infer<typeof customerDetails>;
const customerReply = adapted(
  // The server sends the day with its last second.
  (raw) => ({ until: raw.until ? String(raw.until).slice(0, 10) : null }),
  customerDetails,
);

export interface CustomerFilters {
  search?: string;
  status?: CustomerStatus;
  cursor?: string;
}

export const customersQuery = (filters: CustomerFilters) =>
  pagedQuery("customers", "/admin/customers", customer, filters);

export const customerQuery = (id: string) =>
  oneQuery("customers", "/admin/customers", customerReply, id);

export const changeCustomerStatus = (
  id: string,
  body: { status: CustomerStatus; reason?: string; until?: string },
) =>
  authenticated(`/admin/customers/${id}/status`, z.object({ id: z.string(), status }), {
    method: "PUT",
    body,
  });
