import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated } from "@/auth";

export const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const number = z.number().nonnegative();
/** On 1 January 2027 the server sent `{}` for these until they're filled in. That means not set. */
const filled = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (raw) => (raw && typeof raw === "object" && !Object.keys(raw).length ? undefined : raw),
    schema.optional(),
  );
const settings = z.object({
  seatHoldMinutes: number,
  defaultPolicy: filled(
    z.object({
      cancellation: z.array(z.object({ hoursBefore: number, refundPercent: number })),
      reschedule: z.object({ allowed: z.boolean(), hoursBefore: number, maxTimes: number }),
    }),
  ),
  refundApproval: z.enum(["automatic", "company", "platform"]),
  payoutSchedule: filled(z.object({ every: z.string(), day: z.enum(days) })),
  support: filled(z.object({ phone: z.string(), whatsapp: z.string(), email: z.string() })),
  /** Only for reading: 1.95 means 1.95%. */
  paystackFeePercent: z.number().optional(),
});
export type Settings = z.infer<typeof settings>;

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: ({ signal }) => authenticated("/admin/settings", settings, { signal }),
});

/** Send only what changed. */
export const updateSettings = (body: Partial<Omit<Settings, "paystackFeePercent">>) =>
  authenticated("/admin/settings", settings, { method: "PATCH", body });

const legal = z.object({
  /** 0 when nothing was written yet. */
  version: z.int(),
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
});
export type Faq = z.infer<typeof faq>;

/** A text nobody has written yet is null. */
const text = legal
  .nullable()
  .transform((page) => page ?? { version: 0, body: "", updatedAt: null });
const content = z.object({ terms: text, privacy: text, faqs: z.array(faq) });

export const contentQuery = queryOptions({
  queryKey: ["content"],
  queryFn: ({ signal }) => authenticated("/admin/content", content, { signal }),
});

export const updateLegalText = (page: LegalPage, body: string) =>
  authenticated(`/admin/content/${page}`, z.unknown(), { method: "PUT", body: { body } });

/** Replaces the whole list, in the order the app shows it. */
export const updateFaqs = (faqs: Omit<Faq, "id">[]) =>
  authenticated("/admin/content/faqs", z.unknown(), {
    method: "PUT",
    body: {
      items: faqs.map(({ question, answer, audience }) => ({ question, answer, audience })),
    },
  });
