import { useMutation } from "@tanstack/react-query";
import { ExternalLink, FileText } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { Company, DocumentType } from "@/api/companies";
import { fileLink } from "@/api/files";
import { errorText } from "@/components/forms/form-error";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { DocumentDialog } from "./document-dialog";
import { documentNames, documentTypes } from "./status";

/** Opens a private file in a new tab. The tab must open during the click, or browsers block it. */
function useOpenFile() {
  return useMutation({
    mutationFn: async (fileId: string) => {
      const tab = window.open("", "_blank");
      if (tab) tab.opener = null;
      try {
        const url = await fileLink(fileId);
        if (tab) tab.location.replace(url);
        else window.location.assign(url);
      } catch (error) {
        tab?.close();
        throw error;
      }
    },
    onError: (error) => toast.error(errorText(error)),
  });
}

export function Documents({ company, canEdit }: { company: Company; canEdit: boolean }) {
  const [editing, setEditing] = useState<DocumentType>();
  const open = useOpenFile();
  const { documents } = company;

  if (!documents) {
    return (
      <p className="px-5 pt-1 pb-5 text-muted-foreground">
        The server doesn't send this company's documents yet, so they can't be checked here.
      </p>
    );
  }
  return (
    <>
      <ul className="divide-y">
        {documentTypes.map((type) => {
          const document = documents.find((entry) => entry.type === type);
          const expired = document?.state === "expired";
          const fileId = document?.fileId;
          return (
            <li key={type} className="flex flex-wrap items-center gap-3 px-5 py-4">
              <FileText aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              <span className="mr-auto">
                <span className="block font-medium">{documentNames[type]}</span>
                <span
                  className={expired ? "text-destructive text-xs" : "text-muted-foreground text-xs"}
                >
                  {!document
                    ? "Not provided"
                    : !fileId
                      ? "The file is missing. Add it again."
                      : document.expiresOn
                        ? `${expired ? "Expired" : "Expires"} ${formatDate(document.expiresOn)}`
                        : "Provided"}
                </span>
              </span>
              {fileId && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={open.isPending}
                  onClick={() => open.mutate(fileId)}
                >
                  Open <ExternalLink />
                  <span className="sr-only">{documentNames[type]}</span>
                </Button>
              )}
              {canEdit && (
                <Button variant="outline" size="sm" onClick={() => setEditing(type)}>
                  {fileId ? "Replace" : "Add"}
                  <span className="sr-only">{documentNames[type]}</span>
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {editing && (
        <DocumentDialog company={company} type={editing} onClose={() => setEditing(undefined)} />
      )}
    </>
  );
}
