import { useMutation } from "@tanstack/react-query";
import { FileCheck, LoaderCircle, Upload } from "lucide-react";
import { useId, useState } from "react";
import type { UploadedFile } from "@/api/files";
import { errorText } from "@/components/forms/form-error";
import { Label } from "@/components/ui/label";

const types = ["application/pdf", "image/jpeg", "image/png"];
const maxBytes = 10 * 1024 * 1024;

export function fileProblem(file: Pick<File, "type" | "size">) {
  if (!types.includes(file.type)) return "Choose a PDF, JPEG or PNG file.";
  if (file.size > maxBytes) return "Choose a file of 10 MB or less.";
}

interface FileFieldProps {
  label: string;
  error?: string;
  upload: (file: File) => Promise<UploadedFile>;
  /** Undefined while a new file is on its way, so a form can't send the old one. */
  onChange: (fileId: string | undefined) => void;
}

/** Uploads as soon as a file is chosen. */
export function FileField({ label, error, upload, onChange }: FileFieldProps) {
  const id = useId();
  const [problem, setProblem] = useState<string>();
  const send = useMutation({ mutationFn: upload, onSuccess: (file) => onChange(file.id) });
  const note = problem ?? (send.error ? errorText(send.error) : error);

  function choose(file: File | undefined) {
    if (!file) return;
    const found = fileProblem(file);
    setProblem(found);
    send.reset();
    onChange(undefined);
    if (!found) send.mutate(file);
  }

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <label
        htmlFor={id}
        className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border border-dashed px-4 py-3 transition-colors hover:bg-muted has-focus-visible:ring-2 has-focus-visible:ring-ring"
      >
        {send.isPending ? (
          <LoaderCircle aria-hidden className="size-5 shrink-0 animate-spin" />
        ) : send.data ? (
          <FileCheck aria-hidden className="size-5 shrink-0" />
        ) : (
          <Upload aria-hidden className="size-5 shrink-0 text-muted-foreground" />
        )}
        <span className="min-w-0" aria-live="polite">
          <span className="block truncate font-medium">
            {send.isPending ? "Uploading…" : (send.data?.name ?? "Choose a file")}
          </span>
          <span className="block text-muted-foreground text-xs">
            {send.data ? "Uploaded. Choose again to replace it." : "PDF, JPEG or PNG, up to 10 MB"}
          </span>
        </span>
        <input
          id={id}
          type="file"
          accept={types.join(",")}
          className="sr-only"
          aria-invalid={note ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          onChange={(event) => {
            choose(event.target.files?.[0]);
            // Lets the same file be chosen again after a failure.
            event.target.value = "";
          }}
        />
      </label>
      {note && (
        <p id={`${id}-note`} className="text-destructive text-xs">
          {note}
        </p>
      )}
    </div>
  );
}
