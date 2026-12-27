// docs/portal-api.md, section 13.
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated } from "@/auth";
import { documentState, oneQuery, optionalText, pagedQuery } from "./paged";
import { staffUser } from "./staff";

const status = z.enum(["invited", "pending_review", "active", "rejected", "suspended"]);
export type CompanyStatus = z.infer<typeof status>;
export type CompanyAction = "approve" | "reject" | "suspend" | "reactivate";
const documentType = z.enum(["business_registration", "operating_licence"]);
export type DocumentType = z.infer<typeof documentType>;

const profile = {
  name: z.string(),
  legalName: optionalText,
  registrationNumber: optionalText,
  phone: optionalText,
  email: optionalText,
  address: optionalText,
  about: optionalText,
};
export type CompanyProfile = z.infer<z.ZodObject<typeof profile>>;

const count = z.int().nonnegative();
const company = z.object({
  id: z.string(),
  ...profile,
  status,
  statusReason: z.string().nullish(),
  owner: z.object({ id: z.string(), name: z.string(), email: z.string() }),
  documents: z.array(
    z.object({
      type: documentType,
      fileId: z.string(),
      expiresOn: optionalText,
      state: documentState,
    }),
  ),
  /** Left out for support agents. */
  commission: z.object({ percent: z.number(), usesDefault: z.boolean() }).optional(),
  counts: z.object({ buses: count, crew: count, upcomingTrips: count }),
});
export type Company = z.infer<typeof company>;

export interface CompanyFilters {
  search?: string;
  status?: CompanyStatus;
  /** 25 unless given, 100 at most. */
  limit?: number;
  cursor?: string;
}

export const companiesQuery = (filters: CompanyFilters) =>
  pagedQuery("companies", "/admin/companies", company, filters);
export const companyQuery = (companyId: string) =>
  oneQuery("companies", "/admin/companies", company, companyId);

export interface NewCompany {
  name: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  /** True emails the owner a link. False means a super admin fills everything in. */
  invite: boolean;
}

export const createCompany = (body: NewCompany) =>
  authenticated("/admin/companies", company, { method: "POST", body });

export type DocumentInput = Omit<Company["documents"][number], "state">;

export const updateCompany = (
  companyId: string,
  body: Partial<CompanyProfile> & { documents?: DocumentInput[] },
) => authenticated(`/admin/companies/${companyId}`, company, { method: "PATCH", body });

export const changeCompanyStatus = (
  companyId: string,
  body: { action: CompanyAction; reason?: string },
) => authenticated(`/admin/companies/${companyId}/status`, company, { method: "POST", body });

export const companyUsersQuery = (companyId: string) =>
  queryOptions({
    queryKey: ["companies", "users", companyId],
    queryFn: async ({ signal }) =>
      (
        await authenticated(
          `/admin/companies/${companyId}/users`,
          z.object({ items: z.array(staffUser) }),
          { signal },
        )
      ).items,
  });

export const updateCompanyUser = (
  companyId: string,
  userId: string,
  body: { status?: "active" | "inactive"; sendPasswordReset?: true },
) =>
  authenticated(`/admin/companies/${companyId}/users/${userId}`, staffUser, {
    method: "PATCH",
    body,
  });
