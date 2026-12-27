// docs/portal-api.md, section 12.
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated, type Role } from "@/auth";
import { optionalText } from "./paged";

/** Someone who logs in to a portal: platform staff here, or a company's own users. */
export const staffUser = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(["super_admin", "support_agent", "company_owner", "company_staff"]),
  status: z.enum(["invited", "active", "inactive"]),
  twoFactorEnabled: z.boolean().optional(),
  lastLoginAt: optionalText,
});
export type StaffUser = z.infer<typeof staffUser>;

export const staffQuery = queryOptions({
  queryKey: ["staff"],
  queryFn: async ({ signal }) =>
    (await authenticated("/admin/users", z.object({ items: z.array(staffUser) }), { signal }))
      .items,
});

export const createStaff = (body: { name: string; email: string; role: Role }) =>
  authenticated("/admin/users", staffUser, { method: "POST", body });

export interface StaffChange {
  name?: string;
  role?: Role;
  status?: "active" | "inactive";
  resendInvite?: true;
  resetTwoFactor?: true;
}

export const updateStaff = (userId: string, body: StaffChange) =>
  authenticated(`/admin/users/${userId}`, staffUser, { method: "PATCH", body });
