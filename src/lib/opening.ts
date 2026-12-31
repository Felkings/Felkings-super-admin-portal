import { can, session } from "@/auth";

/** Why a route is loading: opened, only pointed at, or already open with another filter. */
type Cause = "enter" | "preload" | "stay";

/**
 * Whether a list should start loading its data, together with the page's code. It does when the
 * page opens or someone points at its link. Once open, the page asks for its own changes.
 */
export const opening = (page: string, cause: Cause) =>
  cause !== "stay" && can(session.getUser(), page);

/** The same for one record, but not on pointing: moving over a table would load every row. */
export const openingRecord = (page: string, cause: Cause) =>
  cause === "enter" && opening(page, cause);
