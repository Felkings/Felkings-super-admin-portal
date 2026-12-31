import type { StaffUser } from "@/api/staff";
import { formatDate } from "@/lib/dates";

/** The server doesn't always say, and that isn't the same as never. */
export function lastLogin({ lastLoginAt }: Pick<StaffUser, "lastLoginAt">) {
  if (lastLoginAt === undefined) return "Not known";
  return lastLoginAt ? formatDate(lastLoginAt, "time") : "Never";
}
