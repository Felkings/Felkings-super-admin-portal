import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated } from "@/auth";

export const pageOf = <Item>(item: z.ZodType<Item>) =>
  z.object({
    items: z.array(item),
    total: z.int().nonnegative(),
    nextCursor: z.string().nullish(),
  });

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
