import { z } from "zod";
import type { Settings } from "@/api/settings";

export const dayNames: Record<NonNullable<Settings["payoutSchedule"]>["day"], string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

/** A whole number typed in a form, within limits. */
export const wholeNumber = (min: number, max: number) =>
  z
    .string()
    .trim()
    .refine(
      (text) => /^\d{1,5}$/.test(text) && Number(text) >= min && Number(text) <= max,
      `Enter a whole number from ${min} to ${max}.`,
    );

type Rule = NonNullable<Settings["defaultPolicy"]>["cancellation"][number];
const hours = (count: number) => (count === 1 ? "1 hour" : `${count} hours`);

/** The cancellation rules as sentences, the earliest first. */
export function ruleSentences(rules: Rule[]): string[] {
  const sorted = [...rules].sort((a, b) => b.hoursBefore - a.hoursBefore);
  const last = sorted.at(-1);
  return [
    ...sorted.map(({ hoursBefore, refundPercent }) =>
      hoursBefore === 0
        ? `Any time before leaving: ${refundPercent}% back`
        : `${hours(hoursBefore)} or more before leaving: ${refundPercent}% back`,
    ),
    ...(!last
      ? ["No money back"]
      : last.hoursBefore > 0
        ? [`Less than ${hours(last.hoursBefore)} before leaving: nothing back`]
        : []),
  ];
}
