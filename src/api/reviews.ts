// docs/portal-api.md, sections 10 and 14.
import { z } from "zod";
import { authenticated } from "@/auth";
import { adapted, changed, companyOf, named, pagedQuery } from "./paged";

const review = z.object({
  id: z.string(),
  tripId: z.string(),
  company: named,
  route: z.string(),
  driver: named.nullish(),
  /** Stars for the trip, 1 to 5. */
  trip: z.int().min(1).max(5),
  driverRating: z.int().min(1).max(5).nullish(),
  comment: z.string().nullish(),
  customerName: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
  status: z.enum(["visible", "hidden"]),
});
export type Review = z.infer<typeof review>;
const reviewReply = adapted(
  (raw) => ({ ...companyOf(raw), trip: raw.trip ?? raw.tripRating }),
  review,
);

export interface ReviewFilters {
  search?: string;
  companyId?: string;
  stars?: number;
  status?: Review["status"];
  cursor?: string;
}

export const reviewsQuery = (filters: ReviewFilters) =>
  pagedQuery("reviews", "/admin/reviews", reviewReply, filters);

export const changeReview = (id: string, body: { status: Review["status"]; reason?: string }) =>
  authenticated(`/admin/reviews/${id}`, changed, { method: "PATCH", body });
