import { z } from "zod";
import { toE164 } from "@/lib/phone";

export const requiredText = (message: string) => z.string().trim().min(1, message);

export const phoneField = z.string().transform((value, context) => {
  const phone = toE164(value);
  if (!phone) {
    context.addIssue({ code: "custom", message: "Enter a Ghana number, such as 024 123 4567." });
    return z.NEVER;
  }
  return phone;
});

/** Left empty, or right. */
export const optional = <Schema extends z.ZodType>(schema: Schema) =>
  z.union([z.literal("").transform(() => undefined), schema]);
