import { zodResolver } from "@hookform/resolvers/zod";
import { type QueryKey, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { TextAreaField } from "@/components/forms/text-area-field";

interface ReasonDialogProps {
  title: string;
  text: string;
  submitLabel: string;
  /** Who reads the reason. */
  hint: string;
  /** Other words for the field, and for leaving it empty. */
  label?: string;
  missing?: string;
  destructive?: boolean;
  run: (reason: string) => Promise<unknown>;
  done: string;
  refresh: QueryKey;
  onClose: () => void;
}

/** An action that needs a written reason. */
export function ReasonDialog({
  title,
  text,
  submitLabel,
  hint,
  label = "Reason",
  missing = "Give a reason.",
  destructive = true,
  run,
  done,
  refresh,
  onClose,
}: ReasonDialogProps) {
  const queryClient = useQueryClient();
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(z.object({ reason: z.string().trim().min(1, missing) })),
    defaultValues: { reason: "" },
  });
  const save = useMutation({
    mutationFn: ({ reason }: { reason: string }) => run(reason),
    onSuccess: () => {
      toast.success(done);
      onClose();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: refresh }),
  });
  return (
    <FormDialog
      title={title}
      description={text}
      submitLabel={submitLabel}
      destructive={destructive}
      busy={save.isPending}
      error={save.error}
      onSubmit={handleSubmit((values) => save.mutate(values))}
      onClose={onClose}
    >
      <TextAreaField
        label={label}
        hint={hint}
        rows={3}
        error={formState.errors.reason?.message}
        {...register("reason")}
      />
    </FormDialog>
  );
}
