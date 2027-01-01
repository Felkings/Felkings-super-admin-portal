import { CircleCheck, CirclePause, CircleX, Hourglass, Mail } from "lucide-react";
import type { Company, CompanyAction, CompanyStatus, DocumentType } from "@/api/companies";

export const companyStatuses = {
  invited: { label: "Invited", icon: Mail },
  pending_review: { label: "To review", icon: Hourglass, tone: "attention" },
  active: { label: "Active", icon: CircleCheck },
  rejected: { label: "Rejected", icon: CircleX, tone: "stopped" },
  suspended: { label: "Suspended", icon: CirclePause, tone: "stopped" },
} as const;

export const documentNames: Record<DocumentType, string> = {
  business_registration: "Business registration",
  operating_licence: "Operating licence",
};
export const documentTypes = Object.keys(documentNames) as DocumentType[];

const actions: Record<CompanyStatus, CompanyAction[]> = {
  invited: [],
  pending_review: ["approve", "reject"],
  active: ["suspend"],
  // The company corrects its details through a new link. Nothing to decide until it does.
  rejected: [],
  suspended: ["reactivate"],
};

export const actionsFor = (status: CompanyStatus) => actions[status];

function missingDetails(company: Company) {
  const missing: string[] = [];
  if (!company.legalName) missing.push("legal name");
  if (!company.registrationNumber) missing.push("registration number");
  return missing;
}

/** What approval would be missing, in words. */
export function missingFrom(company: Company): string[] {
  const { documents } = company;
  // Not sent by the server: whoever approves must know nobody checked them.
  if (!documents) {
    return [...missingDetails(company), "the documents, which the server doesn't send yet"];
  }
  const missing = documentTypes
    .filter((type) => !documents.some((document) => document.type === type && document.fileId))
    .map((type) => documentNames[type].toLowerCase());
  if (!company.legalName) missing.unshift("legal name");
  if (!company.registrationNumber) missing.push("registration number");
  return missing;
}
