import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { type Company, type DocumentType, updateCompany } from "@/api/companies";
import { uploadFile } from "@/api/files";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { FileField } from "@/components/forms/file-field";
import { TextField } from "@/components/forms/text-field";
import { documentNames } from "./status";

interface DocumentDialogProps {
  company: Company;
  type: DocumentType;
  onClose: () => void;
}

export function DocumentDialog({ company, type, onClose }: DocumentDialogProps) {
  const name = documentNames[type];
  const expires = type === "operating_licence";
  const queryClient = useQueryClient();
  const form = useForm({
    resolver: zodResolver(
      z.object({
        fileId: z.string("Choose a file."),
        expiresOn: expires ? z.iso.date("Enter the date it expires.") : z.string(),
      }),
    ),
    defaultValues: { fileId: undefined as unknown as string, expiresOn: "" },
  });
  const save = useMutation({
    mutationFn: ({ fileId, expiresOn }: { fileId: string; expiresOn: string }) =>
      // The API replaces the whole list, so the other document goes along.
      updateCompany(company.id, {
        documents: [
          ...(company.documents ?? []).flatMap(({ state: _, fileId, ...document }) =>
            document.type !== type && fileId ? [{ ...document, fileId }] : [],
          ),
          { type, fileId, ...(expires && { expiresOn }) },
        ],
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["companies"] });
      toast.success(`${name} saved.`);
      onClose();
    },
  });
  const { errors } = form.formState;

  return (
    <FormDialog
      title={name}
      description={`For ${company.name}. This replaces the current document, if there is one.`}
      submitLabel="Save document"
      busy={save.isPending}
      error={save.error}
      onSubmit={form.handleSubmit((values) => save.mutate(values))}
      onClose={onClose}
    >
      <FileField
        label="File"
        error={errors.fileId?.message}
        upload={(file) => uploadFile(file, "company_document")}
        onChange={(fileId) =>
          form.setValue("fileId", fileId as string, { shouldValidate: Boolean(fileId) })
        }
      />
      {expires && (
        <TextField
          label="Expires on"
          type="date"
          error={errors.expiresOn?.message}
          {...form.register("expiresOn")}
        />
      )}
    </FormDialog>
  );
}
