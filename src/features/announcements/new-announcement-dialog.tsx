import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { type Audience, type NewAnnouncement, sendAnnouncement } from "@/api/announcements";
import { companiesQuery } from "@/api/companies";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { SelectField } from "@/components/forms/select-field";
import { TextAreaField } from "@/components/forms/text-area-field";
import { TextField } from "@/components/forms/text-field";
import { requiredText } from "@/features/companies/fields";
import { useIdempotencyKey } from "@/lib/idempotency";

export const audienceNames: Record<Audience, string> = {
  customers: "Customers",
  drivers: "Drivers",
  staff: "Boarding staff",
  companies: "Bus companies",
};

const form = z
  .object({
    audience: z.enum(["customers", "drivers", "staff", "companies"]),
    companyIds: z.array(z.string()),
    title: requiredText("Write a title."),
    body: requiredText("Write the message."),
    when: z.enum(["now", "later"]),
    /** Ghana's time, which is UTC. */
    sendAt: z.string(),
  })
  .refine(({ when, sendAt }) => when === "now" || Date.parse(`${sendAt}Z`) > Date.now(), {
    path: ["sendAt"],
    message: "Choose a time that's still to come.",
  });

export function NewAnnouncementDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const keyFor = useIdempotencyKey();
  const companies = useQuery(companiesQuery({ status: "active", limit: 100 })).data?.items ?? [];
  const { register, handleSubmit, watch, formState } = useForm({
    resolver: zodResolver(form),
    defaultValues: {
      audience: "customers" as Audience,
      companyIds: [] as string[],
      title: "",
      body: "",
      when: "now" as "now" | "later",
      sendAt: "",
    },
  });
  const send = useMutation({
    mutationFn: ({ when, sendAt, companyIds, ...values }: z.infer<typeof form>) => {
      const body: NewAnnouncement = {
        ...values,
        companyIds: values.audience === "customers" ? [] : companyIds,
        ...(when === "later" && { sendAt: new Date(`${sendAt}Z`).toISOString() }),
      };
      return sendAnnouncement(body, keyFor(body));
    },
    onSuccess: (_, { when }) => {
      toast.success(
        when === "later" ? "The announcement is scheduled." : "The announcement is on its way.",
      );
      onClose();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["announcements"] }),
  });
  const { errors } = formState;
  const audience = watch("audience");
  const later = watch("when") === "later";

  return (
    <FormDialog
      title="New announcement"
      description={`${
        audience === "companies"
          ? "Companies get an alert in their dashboard and an email."
          : "People get a notification on their phone."
      } ${later ? "You can cancel it until it's sent." : "It can't be taken back."}`}
      submitLabel={later ? "Schedule" : "Send now"}
      busy={send.isPending}
      error={send.error}
      onSubmit={handleSubmit((values) => send.mutate(values))}
      onClose={onClose}
    >
      <SelectField
        label="Who gets it"
        options={Object.entries(audienceNames).map(([value, label]) => ({ value, label }))}
        {...register("audience")}
      />
      {audience !== "customers" && (
        <fieldset>
          <legend className="font-medium">Only some companies?</legend>
          <p className="mt-1 mb-3 text-muted-foreground text-xs">Tick none to reach them all.</p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {companies.map(({ id, name }) => (
              <label key={id} className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  value={id}
                  className="size-4 accent-primary"
                  {...register("companyIds")}
                />
                {name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <TextField
        label="Title"
        maxLength={60}
        error={errors.title?.message}
        {...register("title")}
      />
      <TextAreaField
        label="Message"
        rows={4}
        maxLength={500}
        error={errors.body?.message}
        {...register("body")}
      />
      <ChoiceCards
        legend="When"
        choices={[
          { value: "now", label: "Now", text: "It goes out straight away." },
          { value: "later", label: "Later", text: "Choose a day and time." },
        ]}
        {...register("when")}
      />
      {later && (
        <TextField
          label="Day and time in Ghana"
          type="datetime-local"
          error={errors.sendAt?.message}
          {...register("sendAt")}
        />
      )}
    </FormDialog>
  );
}
