import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { type BookingDetails, cancelBooking } from "@/api/bookings";
import { can, useSession } from "@/auth";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { TextAreaField } from "@/components/forms/text-area-field";
import { TextField } from "@/components/forms/text-field";
import { useIdempotencyKey } from "@/lib/idempotency";
import { formatMoney } from "@/lib/money";

/** "45" or "45.50" cedis as pesewas. Undefined when it isn't an amount. */
export function pesewas(text: string) {
  return /^\d{1,7}(\.\d{1,2})?$/.test(text.trim()) ? Math.round(Number(text) * 100) : undefined;
}

const form = (paid: number) =>
  z
    .object({
      reason: z.string().trim().min(1, "Give a reason."),
      refund: z.enum(["policy", "full", "custom", "none"]),
      amount: z.string(),
    })
    .superRefine(({ refund, amount }, context) => {
      if (refund !== "custom") return;
      const value = pesewas(amount);
      const message = !value
        ? "Enter an amount, such as 45.50."
        : value > paid
          ? "That's more than the customer paid."
          : undefined;
      if (message) context.addIssue({ code: "custom", path: ["amount"], message });
    });

export function CancelDialog({
  booking,
  onClose,
}: {
  booking: BookingDetails;
  onClose: () => void;
}) {
  const user = useSession();
  const queryClient = useQueryClient();
  const keyFor = useIdempotencyKey();
  const { total } = booking;
  const { register, handleSubmit, watch, formState } = useForm({
    resolver: zodResolver(form(total?.amount ?? 0)),
    defaultValues: {
      reason: "",
      refund: "policy" as "policy" | "full" | "custom" | "none",
      amount: "",
    },
  });
  const cancel = useMutation({
    mutationFn: ({
      reason,
      refund,
      amount,
    }: {
      reason: string;
      refund: string;
      amount: string;
    }) => {
      const body = {
        reason,
        refund: refund as "policy" | "full" | "custom" | "none",
        ...(refund === "custom" && {
          refundAmount: { amount: pesewas(amount) ?? 0, currency: "GHS" as const },
        }),
      };
      return cancelBooking(booking.id, body, keyFor(body));
    },
    onSuccess: () => {
      toast.success(`Booking ${booking.reference} was cancelled.`);
      onClose();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["bookings"] }),
  });

  return (
    <FormDialog
      title="Cancel this booking?"
      description={`${booking.customer.name}'s ticket stops working, the seat is freed, and they get a message.`}
      submitLabel="Cancel booking"
      destructive
      busy={cancel.isPending}
      error={cancel.error}
      onSubmit={handleSubmit((values) => cancel.mutate(values))}
      onClose={onClose}
    >
      <ChoiceCards
        legend="How much do they get back?"
        choices={[
          {
            value: "policy",
            label: "What the rules say",
            text: "The company's own cancellation rules decide.",
          },
          {
            value: "full",
            label: "Everything",
            text: total ? `All ${formatMoney(total)}.` : "The full price they paid.",
          },
          ...(can(user, "bookings.customRefund")
            ? [
                { value: "custom", label: "Another amount", text: "You choose how much." },
                { value: "none", label: "Nothing", text: "No money goes back." },
              ]
            : []),
        ]}
        {...register("refund")}
      />
      {watch("refund") === "custom" && (
        <TextField
          label="Amount in GH₵"
          inputMode="decimal"
          autoComplete="off"
          hint={total && `They paid ${formatMoney(total)}.`}
          error={formState.errors.amount?.message}
          {...register("amount")}
        />
      )}
      <TextAreaField
        label="Reason"
        hint="Saved in the activity log."
        rows={2}
        error={formState.errors.reason?.message}
        {...register("reason")}
      />
    </FormDialog>
  );
}
