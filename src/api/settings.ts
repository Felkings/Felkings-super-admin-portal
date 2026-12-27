// docs/portal-api.md, section 16.
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated } from "@/auth";

export const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const number = z.number().nonnegative();
const settings = z.object({
  seatHoldMinutes: number,
  defaultPolicy: z.object({
    cancellation: z.array(z.object({ hoursBefore: number, refundPercent: number })),
    reschedule: z.object({ allowed: z.boolean(), hoursBefore: number, maxTimes: number }),
  }),
  refundApproval: z.enum(["automatic", "company", "platform"]),
  payoutSchedule: z.object({ every: z.string(), day: z.enum(days) }),
  support: z.object({ phone: z.string(), whatsapp: z.string(), email: z.string() }),
});
export type Settings = z.infer<typeof settings>;

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: ({ signal }) => authenticated("/admin/settings", settings, { signal }),
});

/** Send only what changed. */
export const updateSettings = (body: Partial<Settings>) =>
  authenticated("/admin/settings", settings, { method: "PATCH", body });

const legal = z.object({
  version: z.int(),
  body: z.string(),
  updatedAt: z.iso.datetime({ offset: true }),
});
export type LegalText = z.infer<typeof legal>;
const faq = z.object({
  id: z.string(),
  question: z.string(),
  answer: z.string(),
  audience: z.string(),
});
export type Faq = z.infer<typeof faq>;

export const contentQuery = queryOptions({
  queryKey: ["content"],
  queryFn: ({ signal }) =>
    authenticated(
      "/admin/content",
      z.object({ terms: legal, privacy: legal, faqs: z.array(faq) }),
      { signal },
    ),
});

export const updateLegalText = (page: "terms" | "privacy", body: string) =>
  authenticated(`/admin/content/${page}`, legal, { method: "PUT", body: { body } });

/** The whole list, in the order the app shows it. A new question has no id yet. */
export const updateFaqs = (items: (Omit<Faq, "id"> & { id?: string })[]) =>
  authenticated("/admin/content/faqs", z.unknown(), { method: "PUT", body: { items } });
