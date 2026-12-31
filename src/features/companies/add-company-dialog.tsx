import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { createCompany } from "@/api/companies";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { TextField } from "@/components/forms/text-field";
import { phoneField, requiredText } from "./fields";

const companyForm = z.object({
  name: requiredText("Enter the company's name."),
  ownerName: requiredText("Enter the owner's name."),
  ownerEmail: z.email("Enter the owner's email address."),
  ownerPhone: phoneField,
  how: z.enum(["invite", "myself"]),
});

export function AddCompanyDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const form = useForm({
    resolver: zodResolver(companyForm),
    defaultValues: {
      name: "",
      ownerName: "",
      ownerEmail: "",
      ownerPhone: "",
      how: "invite" as "invite" | "myself",
    },
  });
  const add = useMutation({
    mutationFn: ({ how, ...input }: z.output<typeof companyForm>) =>
      createCompany({ ...input, invite: how === "invite" }),
    onSuccess: (company, { how, name, ownerEmail }) => {
      queryClient.invalidateQueries({ queryKey: ["companies"] });
      toast.success(
        how === "invite"
          ? `An invitation was sent to ${ownerEmail}.`
          : `${name} was added. Fill in its details next.`,
      );
      navigate({ to: "/admin/companies/$companyId", params: { companyId: company.id } });
    },
  });
  const { errors } = form.formState;

  return (
    <FormDialog
      title="Add a company"
      submitLabel={form.watch("how") === "invite" ? "Send invitation" : "Add company"}
      busy={add.isPending}
      error={add.error}
      onSubmit={form.handleSubmit((values) => add.mutate(values))}
      onClose={onClose}
    >
      <TextField
        label="Company name"
        autoComplete="off"
        error={errors.name?.message}
        {...form.register("name")}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="Owner's name"
          autoComplete="off"
          error={errors.ownerName?.message}
          {...form.register("ownerName")}
        />
        <TextField
          label="Owner's phone"
          type="tel"
          autoComplete="off"
          error={errors.ownerPhone?.message}
          {...form.register("ownerPhone")}
        />
      </div>
      <TextField
        label="Owner's email"
        type="email"
        autoComplete="off"
        hint="They'll log in with this."
        error={errors.ownerEmail?.message}
        {...form.register("ownerEmail")}
      />
      <ChoiceCards
        legend="Who fills in the details?"
        choices={[
          {
            value: "invite",
            label: "The owner",
            text: "We email them a link to add their details and documents. It works for 14 days.",
          },
          {
            value: "myself",
            label: "I will",
            text: "You add the details and documents here, then approve the company.",
          },
        ]}
        {...form.register("how")}
      />
    </FormDialog>
  );
}
