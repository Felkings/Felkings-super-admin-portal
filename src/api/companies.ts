import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated } from "@/auth";
import { notSaved } from "./client";
import {
  adapted,
  decimal,
  documentState,
  itemsOf,
  oneQuery,
  optionalText,
  pagedQuery,
} from "./paged";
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
const companyFields = z.object({
  id: z.string(),
  ...profile,
  status,
  statusReason: z.string().nullish(),
  // The backend doesn't send the owner, documents or counts yet. Missing means unknown, not none.
  owner: z.object({ id: z.string(), name: z.string(), email: z.string() }).optional(),
  documents: z
    .array(
      z.object({
        type: documentType,
        fileId: z.string(),
        expiresOn: optionalText,
        state: documentState,
      }),
    )
    .optional(),
  /** No percent means the platform's own rate. */
  commission: z.object({ percent: decimal.optional(), usesDefault: z.boolean() }).optional(),
  counts: z.object({ buses: count, crew: count, upcomingTrips: count }).optional(),
});
export type Company = z.infer<typeof companyFields>;

const company = adapted(
  (raw) =>
    raw.commission || raw.commissionPercent === undefined
      ? {}
      : {
          commission: {
            percent: raw.commissionPercent ?? undefined,
            usesDefault: raw.commissionPercent === null,
          },
        },
  companyFields,
);

export interface CompanyFilters {
  search?: string;
  status?: CompanyStatus;
  /** 25 unless given, 100 at most. */
  limit?: number;
  cursor?: string;
}

export const companiesQuery = (filters: CompanyFilters) =>
  pagedQuery("companies", "/admin/companies", company, filters);
/** The list on the companies and approvals pages. */
export const companyListQuery = (filters: CompanyFilters) =>
  companiesQuery({ ...filters, limit: 10 });
/** Companies waiting for a decision. */
export const pendingCompaniesQuery = companiesQuery({ status: "pending_review", limit: 1 });
/** For filters and names. They rarely change, and a change made here loads them again. */
export const allCompaniesQuery = { ...companiesQuery({ limit: 100 }), staleTime: 5 * 60_000 };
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
  authenticated("/admin/companies", z.object({ id: z.string() }), {
    method: "POST",
    body,
  });

export type DocumentInput = Omit<NonNullable<Company["documents"]>[number], "state">;

const officialNames = {
  legalName: "the legal name",
  registrationNumber: "the registration number",
} as const;

export async function updateCompany(
  companyId: string,
  body: Partial<CompanyProfile> & { documents?: DocumentInput[] },
) {
  const saved = await authenticated(`/admin/companies/${companyId}`, company, {
    method: "PATCH",
    body,
  });
  // On 1 January 2027 the server still ignored these; the backend is adding them.
  const lost = (Object.keys(officialNames) as (keyof typeof officialNames)[])
    .filter((key) => body[key] !== undefined && (saved[key] ?? "") !== body[key])
    .map((key) => officialNames[key] as string);
  const kept = saved.documents?.map(({ fileId }) => fileId) ?? [];
  if (body.documents?.some(({ fileId }) => !kept.includes(fileId))) lost.push("the document");
  if (lost.length) throw notSaved(lost.join(" and "));
  return saved;
}

export const changeCompanyStatus = (
  companyId: string,
  body: { action: CompanyAction; reason?: string },
) =>
  authenticated(`/admin/companies/${companyId}/status`, company, {
    method: "POST",
    body,
  });

export const companyUsersQuery = (companyId: string) =>
  queryOptions({
    queryKey: ["companies", "users", companyId],
    queryFn: ({ signal }) =>
      authenticated(`/admin/companies/${companyId}/users`, itemsOf(staffUser), { signal }),
  });

export type CompanyUserChange = { status: "active" | "inactive" } | { sendPasswordReset: true };

export const updateCompanyUser = (companyId: string, userId: string, body: CompanyUserChange) =>
  authenticated(`/admin/companies/${companyId}/users/${userId}`, z.unknown(), {
    method: "PATCH",
    body,
  });
