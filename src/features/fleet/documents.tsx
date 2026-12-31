import { FileCheck, FileClock, FileX } from "lucide-react";
import type { DocumentFilter } from "@/api/paged";
import { Chip } from "@/components/status/chip";

const names = {
  insurance: "Insurance",
  roadworthy: "Roadworthy",
  licence: "Licence",
  id: "ID",
} as const;
export type DocumentName = keyof typeof names;

interface Held {
  type: DocumentName;
  state: "valid" | "expiring" | "expired";
}

/** The worst thing about someone's papers, in a few words. */
export function papers(documents: Held[], needed: DocumentName[]) {
  const pick = (state: Held["state"]) =>
    documents.filter((document) => document.state === state).map(({ type }) => names[type]);
  const missing = needed
    .filter((type) => !documents.some((document) => document.type === type))
    .map((type) => names[type]);
  const [expired, expiring] = [pick("expired"), pick("expiring")];
  if (expired.length) return { state: "expired", label: `${expired.join(", ")} expired` } as const;
  if (missing.length) return { state: "missing", label: `${missing.join(", ")} missing` } as const;
  if (expiring.length) {
    return { state: "expiring", label: `${expiring.join(", ")} ends soon` } as const;
  }
  return { state: "valid", label: "All fine" } as const;
}

interface PapersProps {
  /** Undefined when the server doesn't send them. */
  documents: Held[] | undefined;
  needed: DocumentName[];
}

export function Papers({ documents, needed }: PapersProps) {
  if (!documents) return <span className="text-muted-foreground">Not known</span>;
  const { state, label } = papers(documents, needed);
  if (state === "valid") return <Chip icon={FileCheck} label={label} />;
  if (state === "expiring") return <Chip icon={FileClock} tone="attention" label={label} />;
  return <Chip icon={FileX} tone="stopped" label={label} />;
}

export const paperFilters: { value: DocumentFilter; label: string }[] = [
  { value: "expired", label: "Papers expired" },
  { value: "expiring", label: "Papers ending soon" },
  { value: "missing", label: "Papers missing" },
  { value: "valid", label: "Papers fine" },
];
