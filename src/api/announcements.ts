// docs/portal-api.md, section 16.
import { z } from "zod";
import { authenticated } from "@/auth";
import { ApiError } from "./client";
import { changed, pagedQuery } from "./paged";

const time = z.iso.datetime({ offset: true });
const audience = z.enum(["customers", "drivers", "staff", "companies"]);
export type Audience = z.infer<typeof audience>;

const announcement = z.object({
  id: z.string(),
  audience,
  companyIds: z.array(z.string()).default([]),
  title: z.string(),
  body: z.string(),
  sendAt: time.nullish(),
  createdAt: time,
  // The contract names these three without giving their shape.
  createdBy: z.union([z.string(), z.object({ name: z.string() }).transform(({ name }) => name)]),
  status: z.string(),
  recipients: z.int().nullish(),
});
export type Announcement = z.infer<typeof announcement>;

export const announcementsQuery = (filters: { cursor?: string }) =>
  pagedQuery("announcements", "/admin/announcements", announcement, filters);

export interface NewAnnouncement {
  audience: Audience;
  /** Empty for all companies. */
  companyIds: string[];
  title: string;
  body: string;
  /** Left out to send now. */
  sendAt?: string;
}
/**
 * Off on the real server until the backend confirms that `companyIds` and `sendAt` work. They asked
 * us to wait: until then, a message for one company could go to everyone at once.
 */
export const canSendAnnouncements = __SAMPLE_DATA__;

export async function sendAnnouncement(body: NewAnnouncement, idempotencyKey: string) {
  if (!canSendAnnouncements) {
    throw new ApiError(0, "turned_off", "Sending announcements is turned off for now.");
  }
  return authenticated("/admin/announcements", changed, { method: "POST", body, idempotencyKey });
}
