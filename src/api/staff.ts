// docs/portal-api.md, section 12.
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated, type Role } from "@/auth";
import { notSaved } from "./client";
import { adapted, itemsOf } from "./paged";

/** Someone who logs in to a portal: platform staff here, or a company's own users. */
const user = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(["super_admin", "support_agent", "company_owner", "company_staff"]),
  status: z.enum(["invited", "active", "inactive"]),
  twoFactorEnabled: z.boolean().optional(),
  /** Null when they never did. Missing when the server doesn't say. */
  lastLoginAt: z.string().nullish(),
});
export type StaffUser = z.infer<typeof user>;
export const staffUser = adapted(
  (raw) => ({
    // An account made on the server itself can be without a name.
    name: raw.name || raw.email,
    lastLoginAt: raw.lastLoginAt === undefined ? raw.lastSeenAt : raw.lastLoginAt,
  }),
  user,
);

export const staffQuery = queryOptions({
  queryKey: ["staff"],
  queryFn: ({ signal }) => authenticated("/admin/users", itemsOf(staffUser), { signal }),
});

export const createStaff = (body: { name: string; email: string; role: Role }) =>
  authenticated("/admin/users", staffUser, { method: "POST", body });

export interface StaffChange {
  name?: string;
  role?: Role;
  status?: "active" | "inactive";
  resetTwoFactor?: true;
  /** Emails someone who hasn't joined yet a new link. */
  resendInvite?: true;
}

export async function updateStaff(userId: string, body: StaffChange) {
  const saved = await authenticated(`/admin/users/${userId}`, staffUser, {
    method: "PATCH",
    body,
  });
  // On 1 January 2027 the server still ignored `role`; the backend is adding it.
  if (body.role && saved.role !== body.role) throw notSaved("the new role");
  return saved;
}
