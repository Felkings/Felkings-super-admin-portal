import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { type Company, type CompanyAction, changeCompanyStatus } from "@/api/companies";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { TextAreaField } from "@/components/forms/text-area-field";
import { missingFrom } from "./status";

const words: Record<
  CompanyAction,
  { verb: string; text: string; done: string; needsReason?: boolean }
> = {
  approve: {
    verb: "Approve",
    text: "The owner gets an email to set a password. Then the company can log in and sell tickets.",
    done: "was approved.",
  },
  reject: {
    verb: "Reject",
    text: "The owner gets your reason by email, with a new link to correct the details.",
    done: "was rejected.",
    needsReason: true,
  },
  suspend: {
    verb: "Suspend",
    text: "Its trips disappear from search, nobody can book them, and its users are logged out now. Passengers who already paid keep their tickets.",
    done: "was suspended.",
    needsReason: true,
  },
  reactivate: {
    verb: "Reactivate",
    text: "Its users can log in again, and its trips go back on sale.",
    done: "is active again.",
  },
};

interface StatusDialogProps {
  company: Company;
  action: CompanyAction;
  onClose: () => void;
}

export function StatusDialog({ company, action, onClose }: StatusDialogProps) {
  const { verb, text, done, needsReason = false } = words[action];
  const queryClient = useQueryClient();
  const form = useForm({
    resolver: zodResolver(
      z.object({
        reason: needsReason ? z.string().trim().min(1, "Give the owner a reason.") : z.string(),
      }),
    ),
    defaultValues: { reason: "" },
  });
  const save = useMutation({
    mutationFn: ({ reason }: { reason: string }) =>
      changeCompanyStatus(company.id, { action, ...(needsReason && { reason }) }),
    onSuccess: () => {
      toast.success(`${company.name} ${done}`);
      onClose();
    },
    // After a conflict too, so the page behind shows what really happened.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["companies"] }),
  });
  const missing = action === "approve" ? missingFrom(company) : [];

  return (
    <FormDialog
      title={`${verb} ${company.name}?`}
      description={text}
      submitLabel={`${verb} company`}
      destructive={needsReason}
      busy={save.isPending}
      error={save.error}
      onSubmit={form.handleSubmit((values) => save.mutate(values))}
      onClose={onClose}
    >
      {missing.length > 0 && (
        <p className="flex gap-2 rounded-md bg-muted px-3 py-2.5">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-text" />
          Still missing: {missing.join(", ")}.
        </p>
      )}
      {needsReason && (
        <TextAreaField
          label="Reason"
          hint="The owner sees this."
          rows={3}
          error={form.formState.errors.reason?.message}
          {...form.register("reason")}
        />
      )}
    </FormDialog>
  );
}
