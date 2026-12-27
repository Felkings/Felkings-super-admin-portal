import { z } from "zod";

/** What every paged list keeps in its address. */
export const listSearch = {
  search: z.string().optional().catch(undefined),
  /** Cursors followed so far. Any other filter change starts again from the first page. */
  trail: z.array(z.string()).optional().catch(undefined),
};
