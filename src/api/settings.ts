import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated } from "@/auth";
import { ApiError } from "./client";
import { itemsOf } from "./paged";

export const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const number = z.number().nonnegative();
const whole = z.int().nonnegative();
const settings = z.object({
  seatHoldMinutes: number,
  // In the contract, but not in the backend's schema yet. The page leaves out what's missing.
  defaultPolicy: z
    .object({
      cancellation: z.array(z.object({ hoursBefore: number, refundPercent: number })),
      reschedule: z.object({ allowed: z.boolean(), hoursBefore: number, maxTimes: number }),
    })
    .optional(),
  refundApproval: z.enum(["automatic", "company", "platform"]).optional(),
  payoutSchedule: z.object({ every: z.string(), day: z.enum(days) }).optional(),
  support: z.object({ phone: z.string(), whatsapp: z.string(), email: z.string() }).optional(),
  // Added by the backend.
  maxSeatsPerBooking: whole.optional(),
  cancellationCutoffHours: whole.optional(),
  maintenanceMode: z.boolean().optional(),
  maintenanceMessage: z.string().optional(),
  appMinVersionIos: z.string().optional(),
  appMinVersionAndroid: z.string().optional(),
  // Paystack's fees are left out until we know if 1.95% is sent as 1.95 or 0.0195.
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
  /** 0 when nothing was written yet. */
  version: z.int(),
  title: z.string().optional(),
  body: z.string(),
  updatedAt: z.iso.datetime({ offset: true }).nullable(),
});
export type LegalText = z.infer<typeof legal>;
export type LegalPage = "terms" | "privacy";
export const legalNames: Record<LegalPage, string> = { terms: "Terms", privacy: "Privacy policy" };

const faq = z.object({
  id: z.string(),
  question: z.string(),
  answer: z.string(),
  audience: z.string(),
  isPublished: z.boolean().optional(),
});
export type Faq = z.infer<typeof faq>;

async function legalText(page: LegalPage, signal: AbortSignal): Promise<LegalText> {
  try {
    return await authenticated(`/admin/content/${page}`, legal, { signal });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 404) throw error;
    return { version: 0, body: "", updatedAt: null };
  }
}

export const contentQuery = queryOptions({
  queryKey: ["content"],
  queryFn: async ({ signal }) => {
    const [terms, privacy, faqs] = await Promise.all([
      legalText("terms", signal),
      legalText("privacy", signal),
      authenticated("/admin/faqs", itemsOf(faq), { signal }),
    ]);
    return { terms, privacy, faqs };
  },
});

export const updateLegalText = (
  page: LegalPage,
  { title, body }: Pick<LegalText, "title" | "body">,
) =>
  authenticated(`/admin/content/${page}`, z.unknown(), {
    method: "PUT",
    body: { title: title || legalNames[page], body, isPublished: true },
  });

/** Replaces the whole list, in the order the app shows it. Every question gets a new id. */
export const updateFaqs = (faqs: Omit<Faq, "id">[]) =>
  authenticated("/admin/faqs", z.unknown(), {
    method: "PUT",
    body: {
      faqs: faqs.map(({ question, answer, audience, isPublished = true }) => ({
        question,
        answer,
        audience,
        isPublished,
      })),
    },
  });
