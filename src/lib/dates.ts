// Dates without a time are YYYY-MM-DD strings, always the date in Ghana.

const TIME_ZONE = "Africa/Accra";

const isoDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export const today = (now = new Date()) => isoDay.format(now);

export function addDays(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}

/** The last full week, Monday to Sunday. */
export function lastWeek(now = today()) {
  const sinceMonday = (new Date(now).getUTCDay() + 6) % 7;
  return { from: addDays(now, -sinceMonday - 7), to: addDays(now, -sinceMonday - 1) };
}

/** Days from one date to another, counting both. */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
}

const formats = {
  short: { day: "numeric", month: "short" },
  full: { day: "numeric", month: "short", year: "numeric" },
  weekday: { weekday: "short", day: "numeric", month: "short", year: "numeric" },
  month: { month: "short", year: "numeric" },
  time: { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;
type DateStyle = keyof typeof formats;

// Making a formatter is slow, and tables format many dates.
const formatters: Partial<Record<DateStyle, Intl.DateTimeFormat>> = {};

export function formatDate(date: string, style: DateStyle = "full") {
  formatters[style] ??= new Intl.DateTimeFormat("en-GB", {
    ...formats[style],
    timeZone: TIME_ZONE,
  });
  return formatters[style].format(new Date(date));
}
