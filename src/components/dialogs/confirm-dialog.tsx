import { type QueryKey, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FormDialog } from "@/components/dialogs/form-dialog";

export interface Confirmation {
  title: string;
  /** What will happen, before it does. */
  text: string;
  submitLabel: string;
  destructive?: boolean;
  run: () => Promise<unknown>;
  /** The message afterwards. */
  done: string;
}

interface ConfirmDialogProps {
  confirmation: Confirmation;
  /** Lists to load again afterwards. */
  refresh: QueryKey;
  onClose: () => void;
}

/** Asks before an action that needs no other input. */
export function ConfirmDialog({ confirmation, refresh, onClose }: ConfirmDialogProps) {
  const queryClient = useQueryClient();
  const run = useMutation({
    mutationFn: confirmation.run,
    onSuccess: () => {
      toast.success(confirmation.done);
      onClose();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: refresh }),
  });

  return (
    <FormDialog
      title={confirmation.title}
      description={confirmation.text}
      submitLabel={confirmation.submitLabel}
      destructive={confirmation.destructive}
      busy={run.isPending}
      error={run.error}
      onSubmit={(event) => {
        event.preventDefault();
        run.mutate();
      }}
      onClose={onClose}
    />
  );
}
