import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { days, type Settings, settingsQuery, updateSettings } from "@/api/settings";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { SelectField } from "@/components/forms/select-field";
import { TextAreaField } from "@/components/forms/text-area-field";
import { TextField } from "@/components/forms/text-field";
import { Button } from "@/components/ui/button";
import { phoneField } from "@/features/companies/fields";
import { dayNames, wholeNumber } from "./rules";

interface DialogProps {
  settings: Settings;
  onClose: () => void;
}

function useSave(onClose: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateSettings,
    onSuccess: (settings) => {
      queryClient.setQueryData(settingsQuery.queryKey, settings);
      toast.success("The new setting is saved.");
      onClose();
    },
  });
}

export function SeatHoldDialog({ settings, onClose }: DialogProps) {
  const save = useSave(onClose);
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(z.object({ minutes: wholeNumber(5, 30) })),
    defaultValues: { minutes: String(settings.seatHoldMinutes) },
  });
  return (
    <FormDialog
      title="How long are seats kept?"
      description="While a customer pays, nobody else can take their seats. A change only affects new bookings."
      submitLabel="Save"
      busy={save.isPending}
      error={save.error}
      onSubmit={handleSubmit(({ minutes }) => save.mutate({ seatHoldMinutes: Number(minutes) }))}
      onClose={onClose}
    >
      <TextField
        label="Minutes"
        inputMode="numeric"
        autoComplete="off"
        error={formState.errors.minutes?.message}
        {...register("minutes")}
      />
    </FormDialog>
  );
}

const noPolicy: NonNullable<Settings["defaultPolicy"]> = {
  cancellation: [],
  reschedule: { allowed: false, hoursBefore: 0, maxTimes: 1 },
};
const policyForm = z
  .object({
    rules: z.array(z.object({ hours: wholeNumber(0, 720), percent: wholeNumber(0, 100) })),
    allowed: z.boolean(),
    hours: wholeNumber(0, 720),
    times: wholeNumber(1, 10),
  })
  .superRefine(({ rules }, context) => {
    const seen = new Set<number>();
    rules.forEach(({ hours }, index) => {
      if (seen.has(Number(hours))) {
        context.addIssue({
          code: "custom",
          path: ["rules", index, "hours"],
          message: "Another rule already uses these hours.",
        });
      }
      seen.add(Number(hours));
    });
  });

export function PolicyDialog({ settings, onClose }: DialogProps) {
  const save = useSave(onClose);
  const { cancellation, reschedule } = settings.defaultPolicy ?? noPolicy;
  const { register, control, handleSubmit, watch, formState } = useForm({
    resolver: zodResolver(policyForm),
    defaultValues: {
      rules: cancellation.map(({ hoursBefore, refundPercent }) => ({
        hours: String(hoursBefore),
        percent: String(refundPercent),
      })),
      allowed: reschedule.allowed,
      hours: String(reschedule.hoursBefore),
      times: String(Math.max(1, reschedule.maxTimes)),
    },
  });
  const rules = useFieldArray({ control, name: "rules" });
  const { errors } = formState;

  return (
    <FormDialog
      title="Cancelling and changing trips"
      description="For companies that haven't set their own rules."
      submitLabel="Save rules"
      busy={save.isPending}
      error={save.error}
      onSubmit={handleSubmit((values) =>
        save.mutate({
          defaultPolicy: {
            cancellation: values.rules
              .map(({ hours, percent }) => ({
                hoursBefore: Number(hours),
                refundPercent: Number(percent),
              }))
              .sort((a, b) => b.hoursBefore - a.hoursBefore),
            reschedule: {
              allowed: values.allowed,
              hoursBefore: Number(values.hours),
              maxTimes: Number(values.times),
            },
          },
        }),
      )}
      onClose={onClose}
    >
      <fieldset className="grid gap-3">
        <legend className="mb-2 font-medium">Money back when a customer cancels</legend>
        {rules.fields.map((field, index) => (
          <div key={field.id} className="flex items-start gap-3">
            <div className="grid flex-1 grid-cols-2 gap-3">
              <TextField
                label="Hours before, at least"
                inputMode="numeric"
                error={errors.rules?.[index]?.hours?.message}
                {...register(`rules.${index}.hours`)}
              />
              <TextField
                label="Money back, percent"
                inputMode="numeric"
                error={errors.rules?.[index]?.percent?.message}
                {...register(`rules.${index}.percent`)}
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="mt-5.5"
              aria-label={`Remove rule ${index + 1}`}
              onClick={() => rules.remove(index)}
            >
              <Trash2 />
            </Button>
          </div>
        ))}
        {rules.fields.length < 5 && (
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            onClick={() => rules.append({ hours: "", percent: "" })}
          >
            <Plus /> Add a rule
          </Button>
        )}
      </fieldset>
      <label className="flex items-center gap-3 border-t pt-5 font-medium">
        <input type="checkbox" className="size-4 accent-primary" {...register("allowed")} />
        Customers can move to another trip
      </label>
      {watch("allowed") && (
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label="Hours before, at least"
            inputMode="numeric"
            error={errors.hours?.message}
            {...register("hours")}
          />
          <TextField
            label="How many times"
            inputMode="numeric"
            error={errors.times?.message}
            {...register("times")}
          />
        </div>
      )}
    </FormDialog>
  );
}

export const refundApprovals: Record<
  NonNullable<Settings["refundApproval"]>,
  { label: string; text: string }
> = {
  automatic: { label: "Nobody", text: "Refunds go out by themselves, by the rules." },
  company: { label: "The bus company", text: "The company's owner approves each refund." },
  platform: { label: "Our team", text: "A super admin approves each refund under Money." },
};

export function RefundDialog({ settings, onClose }: DialogProps) {
  const save = useSave(onClose);
  const { register, handleSubmit } = useForm({
    defaultValues: { refundApproval: settings.refundApproval },
  });
  return (
    <FormDialog
      title="Who approves refunds?"
      description="Refunds for trips a company cancelled are always paid, without approval."
      submitLabel="Save"
      busy={save.isPending}
      error={save.error}
      onSubmit={handleSubmit((values) => save.mutate(values))}
      onClose={onClose}
    >
      <ChoiceCards
        legend="Approval"
        choices={(["automatic", "company", "platform"] as const).map((value) => ({
          value,
          ...refundApprovals[value],
        }))}
        {...register("refundApproval")}
      />
    </FormDialog>
  );
}

export function PayoutDayDialog({ settings, onClose }: DialogProps) {
  const save = useSave(onClose);
  const { every, day } = settings.payoutSchedule ?? { every: "week", day: "mon" as const };
  const { register, handleSubmit } = useForm({ defaultValues: { day } });
  return (
    <FormDialog
      title="When are companies paid?"
      description="On this day, a payout is prepared for each company. Someone still sends the money."
      submitLabel="Save"
      busy={save.isPending}
      error={save.error}
      onSubmit={handleSubmit((values) =>
        save.mutate({ payoutSchedule: { every, day: values.day } }),
      )}
      onClose={onClose}
    >
      <SelectField
        label="Day of the week"
        options={days.map((value) => ({ value, label: dayNames[value] }))}
        {...register("day")}
      />
    </FormDialog>
  );
}

const supportForm = z.object({
  phone: phoneField,
  whatsapp: phoneField,
  email: z.email("Enter an email address, such as help@example.com."),
});

export function SupportDialog({ settings, onClose }: DialogProps) {
  const save = useSave(onClose);
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(supportForm),
    defaultValues: settings.support,
  });
  const { errors } = formState;
  return (
    <FormDialog
      title="How customers reach us"
      description="Shown on the app's Help page the next time someone opens it."
      submitLabel="Save"
      busy={save.isPending}
      error={save.error}
      onSubmit={handleSubmit((support) => save.mutate({ support }))}
      onClose={onClose}
    >
      <TextField label="Phone" type="tel" error={errors.phone?.message} {...register("phone")} />
      <TextField
        label="WhatsApp"
        type="tel"
        error={errors.whatsapp?.message}
        {...register("whatsapp")}
      />
      <TextField label="Email" type="email" error={errors.email?.message} {...register("email")} />
    </FormDialog>
  );
}

const limitsForm = z.object({ seats: wholeNumber(1, 20), cutoff: wholeNumber(0, 72) });

export function LimitsDialog({ settings, onClose }: DialogProps) {
  const save = useSave(onClose);
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(limitsForm),
    defaultValues: {
      seats: String(settings.maxSeatsPerBooking ?? ""),
      cutoff: String(settings.cancellationCutoffHours ?? ""),
    },
  });
  const { errors } = formState;
  return (
    <FormDialog
      title="Booking limits"
      submitLabel="Save"
      busy={save.isPending}
      error={save.error}
      onSubmit={handleSubmit(({ seats, cutoff }) =>
        save.mutate({
          maxSeatsPerBooking: Number(seats),
          cancellationCutoffHours: Number(cutoff),
        }),
      )}
      onClose={onClose}
    >
      <TextField
        label="Most seats in one booking"
        inputMode="numeric"
        autoComplete="off"
        error={errors.seats?.message}
        {...register("seats")}
      />
      <TextField
        label="Cancelling closes, in hours before leaving"
        inputMode="numeric"
        autoComplete="off"
        error={errors.cutoff?.message}
        {...register("cutoff")}
      />
    </FormDialog>
  );
}

export function MaintenanceDialog({ settings, onClose }: DialogProps) {
  const save = useSave(onClose);
  const { register, handleSubmit, watch } = useForm({
    defaultValues: {
      maintenanceMode: settings.maintenanceMode ?? false,
      maintenanceMessage: settings.maintenanceMessage ?? "",
    },
  });
  const pausing = watch("maintenanceMode") && !settings.maintenanceMode;
  return (
    <FormDialog
      title="Pause the app"
      description="For planned work on the platform. It affects every customer and every company."
      submitLabel={pausing ? "Pause the app" : "Save"}
      destructive={pausing}
      busy={save.isPending}
      error={save.error}
      onSubmit={handleSubmit((values) => save.mutate(values))}
      onClose={onClose}
    >
      <label className="flex items-center gap-3 font-medium">
        <input type="checkbox" className="size-4 accent-primary" {...register("maintenanceMode")} />
        The app is paused
      </label>
      <TextAreaField
        label="Message"
        hint="What people read while it's paused."
        rows={3}
        {...register("maintenanceMessage")}
      />
    </FormDialog>
  );
}

const version = z
  .string()
  .trim()
  .max(20)
  .regex(/^(\d+(\.\d+){0,3})?$/, "Enter a version, such as 1.4.0.");

export function VersionsDialog({ settings, onClose }: DialogProps) {
  const save = useSave(onClose);
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(z.object({ appMinVersionIos: version, appMinVersionAndroid: version })),
    defaultValues: {
      appMinVersionIos: settings.appMinVersionIos ?? "",
      appMinVersionAndroid: settings.appMinVersionAndroid ?? "",
    },
  });
  const { errors } = formState;
  return (
    <FormDialog
      title="Oldest app version allowed"
      description="People on an older version must update first."
      submitLabel="Save"
      busy={save.isPending}
      error={save.error}
      onSubmit={handleSubmit((values) => save.mutate(values))}
      onClose={onClose}
    >
      <TextField
        label="iPhone"
        autoComplete="off"
        error={errors.appMinVersionIos?.message}
        {...register("appMinVersionIos")}
      />
      <TextField
        label="Android"
        autoComplete="off"
        error={errors.appMinVersionAndroid?.message}
        {...register("appMinVersionAndroid")}
      />
    </FormDialog>
  );
}
