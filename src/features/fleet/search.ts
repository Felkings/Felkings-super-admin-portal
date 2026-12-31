import { z } from "zod";
import { listSearch } from "@/lib/list-search";

/** What both lists keep in their address. On its own, so the first page load skips the list itself. */
export const fleetSearch = {
  ...listSearch,
  company: z.string().optional().catch(undefined),
  status: z.enum(["active", "inactive", "suspended"]).optional().catch(undefined),
  documents: z.enum(["valid", "expiring", "expired", "missing"]).optional().catch(undefined),
};
