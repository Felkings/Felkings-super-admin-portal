import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated } from "@/auth";

type Fields = Record<string, unknown>;
export const isObject = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Reads a record after renaming the server's fields to the ones the portal uses. */
export const adapted = <Schema extends z.ZodType>(
  rename: (raw: Fields) => Fields,
  schema: Schema,
) => z.preprocess((raw) => (isObject(raw) ? { ...raw, ...rename(raw) } : raw), schema);

/** The company comes as an object, or as `companyId` and `companyName`. */
export const companyOf = (raw: Fields) =>
  raw.company || !raw.companyId
    ? {}
    : { company: { id: raw.companyId, name: raw.companyName ?? "Unknown company" } };

/** A list comes bare, or inside `items`. */
export const itemsOf = <Item>(item: z.ZodType<Item>) =>
  z
    .preprocess(
      (raw) => (Array.isArray(raw) ? { items: raw } : raw),
      z.object({ items: z.array(item) }),
    )
    .transform(({ items }) => items);

/** The next page comes as `nextCursor`, or as a whole address in `next`. */
function cursorIn(next: unknown) {
  if (typeof next !== "string" || !next) return undefined;
  return next.includes("cursor=")
    ? (new URL(next, "http://server").searchParams.get("cursor") ?? undefined)
    : next;
}

export const pageOf = <Item>(item: z.ZodType<Item>) =>
  z.preprocess(
    (raw) => {
      if (Array.isArray(raw)) return { items: raw, total: raw.length };
      if (!isObject(raw)) return raw;
      return { ...raw, nextCursor: raw.nextCursor ?? cursorIn(raw.next) };
    },
    z.object({
      items: z.array(item),
      total: z.int().nonnegative(),
      nextCursor: z.string().nullish(),
    }),
  );

/** What a change replies with when only the record's id is sure to be there. */
export const changed = z.looseObject({ id: z.string() });
/** Decimals arrive as text, such as "7.50". */
export const decimal = z.union([
  z.number(),
  z
    .string()
    .regex(/^-?\d+(\.\d+)?$/)
    .transform(Number),
]);

/** Filters that aren't set are left out of the address. */
export function withParams(path: string, params: object) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  return search.size ? `${path}?${search}` : path;
}

export const pagedQuery = <Item>(
  key: string,
  path: string,
  item: z.ZodType<Item>,
  filters: object,
) =>
  queryOptions({
    queryKey: [key, "list", filters],
    queryFn: ({ signal }) => authenticated(withParams(path, filters), pageOf(item), { signal }),
  });

export const oneQuery = <Item>(key: string, path: string, item: z.ZodType<Item>, id: string) =>
  queryOptions({
    queryKey: [key, "one", id],
    queryFn: ({ signal }) => authenticated(`${path}/${encodeURIComponent(id)}`, item, { signal }),
  });

/** A text that may be missing or null. */
export const optionalText = z
  .string()
  .nullish()
  .transform((text) => text ?? undefined)
  .optional();

export const named = z.object({ id: z.string(), name: z.string() });
export const documentState = z.enum(["valid", "expiring", "expired"]);
/** What the bus and crew lists filter documents by. */
export type DocumentFilter = z.infer<typeof documentState> | "missing";
