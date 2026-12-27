import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, CirclePause, CircleX } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { type Customer, type CustomerStatus, changeCustomerStatus } from "@/api/customers";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { TextAreaField } from "@/components/forms/text-area-field";
import { TextField } from "@/components/forms/text-field";
import { Chip } from "@/components/status/chip";
import { addDays, today } from "@/lib/dates";

export const customerStatuses = {
  active: { label: "Active", icon: CircleCheck },
  suspended: { label: "Paused", icon: CirclePause, tone: "stopped" },
  blocked: { label: "Blocked", icon: CircleX, tone: "stopped" },
} as const;

export const CustomerStatusChip = ({ status }: { status: CustomerStatus }) => (
  <Chip {...customerStatuses[status]} />
);

const blockForm = z
  .object({
    status: z.enum(["suspended", "blocked"]),
    until: z.string(),
    reason: z.string().trim().min(1, "Give a reason."),
  })
  .refine(({ status, until }) => status === "blocked" || until > today(), {
    path: ["until"],
    message: "Choose a day after today.",
  });

export function BlockDialog({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { register, handleSubmit, watch, formState } = useForm({
    resolver: zodResolver(blockForm),
    defaultValues: {
      status: "suspended" as "suspended" | "blocked",
      until: addDays(today(), 7),
      reason: "",
    },
  });
  const save = useMutation({
    mutationFn: ({ status, until, reason }: z.infer<typeof blockForm>) =>
      changeCustomerStatus(customer.id, {
        status,
        reason,
        ...(status === "suspended" && { until }),
      }),
    onSuccess: ({ status }) => {
      toast.success(`${customer.name} is ${status === "blocked" ? "blocked" : "paused"}.`);
      onClose();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["customers"] }),
  });

  return (
    <FormDialog
      title={`Stop ${customer.name} from booking?`}
      description="They're logged out of the app now and can't log in again until you allow it."
      submitLabel="Stop customer"
      destructive
      busy={save.isPending}
      error={save.error}
      onSubmit={handleSubmit((values) => save.mutate(values))}
      onClose={onClose}
    >
      <ChoiceCards
        legend="For how long?"
        choices={[
          { value: "suspended", label: "Until a day", text: "They can log in again after it." },
          { value: "blocked", label: "For good", text: "Until someone here allows them again." },
        ]}
        {...register("status")}
      />
      {watch("status") === "suspended" && (
        <TextField
          label="Until"
          type="date"
          min={addDays(today(), 1)}
          error={formState.errors.until?.message}
          {...register("until")}
        />
      )}
      <TextAreaField
        label="Reason"
        rows={2}
        error={formState.errors.reason?.message}
        {...register("reason")}
      />
    </FormDialog>
  );
}
