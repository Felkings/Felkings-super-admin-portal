// docs/portal-api.md, section 13. Public: the token in the emailed link is the key.
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { request } from "./client";
import type { Company, DocumentInput } from "./companies";
import { fileForm, uploadedFile } from "./files";
import { adapted, optionalText } from "./paged";

const details = z.object({
  name: z.string(),
  ownerName: optionalText,
  ownerEmail: optionalText,
  legalName: optionalText,
  registrationNumber: optionalText,
  phone: optionalText,
  address: optionalText,
  /** Why the last details were refused. */
  reason: optionalText,
});
export type Invite = z.infer<typeof details>;
const invite = adapted((raw) => ({ reason: raw.reason ?? raw.statusReason }), details);

export interface InviteDetails {
  legalName: string;
  registrationNumber: string;
  phone: string;
  address: string;
  documents: DocumentInput[];
}

/** Only sample companies have a link that can be worked out. Real ones come by email. */
export const sampleInviteToken = (company: Company) =>
  __SAMPLE_DATA__ ? `sample-${company.id}` : undefined;

const path = (token: string) => `/company-invites/${encodeURIComponent(token)}`;

export const inviteQuery = (token: string) =>
  queryOptions({
    queryKey: ["invite", token],
    retry: false,
    // Coming back to the tab must not replace what someone is typing.
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: ({ signal }) => request(path(token), invite, { signal }),
  });

export const uploadInviteFile = (token: string, file: File) =>
  request(`${path(token)}/files`, uploadedFile, {
    method: "POST",
    body: fileForm(file, "company_document"),
  });

export const submitInvite = (token: string, body: InviteDetails) =>
  request(`${path(token)}/submit`, z.unknown(), { method: "POST", body });
