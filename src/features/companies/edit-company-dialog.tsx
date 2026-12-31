import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { type Company, updateCompany } from "@/api/companies";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { TextAreaField } from "@/components/forms/text-area-field";
import { TextField } from "@/components/forms/text-field";
import { optional, phoneField, requiredText } from "./fields";

const detailsForm = z.object({
  name: requiredText("Enter the company's name."),
  legalName: z.string().trim(),
  registrationNumber: z.string().trim(),
  phone: optional(phoneField),
  email: optional(z.email("Enter a full email address.")),
  address: z.string().trim(),
  about: z.string().trim(),
});

export function EditCompanyDialog({ company, onClose }: { company: Company; onClose: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm({
    resolver: zodResolver(detailsForm),
    defaultValues: {
      name: company.name,
      legalName: company.legalName ?? "",
      registrationNumber: company.registrationNumber ?? "",
      phone: company.phone ?? "",
      email: company.email ?? "",
      address: company.address ?? "",
      about: company.about ?? "",
    },
  });
  const save = useMutation({
    mutationFn: (values: z.output<typeof detailsForm>) => {
      // Only what changed, so an edit made elsewhere at the same time isn't undone.
      const changed = Object.entries(values).filter(
        ([key]) => form.formState.dirtyFields[key as keyof typeof values],
      );
      return updateCompany(company.id, Object.fromEntries(changed));
    },
    onSuccess: () => {
      toast.success("The company's details were saved.");
      onClose();
    },
    // After an error too: the server may have saved some of it.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["companies"] }),
  });
  // Read during render, or the form doesn't track them.
  const { errors, dirtyFields: _ } = form.formState;

  return (
    <FormDialog
      title={`Edit ${company.name}`}
      submitLabel="Save details"
      busy={save.isPending}
      error={save.error}
      onSubmit={form.handleSubmit((values) => save.mutate(values))}
      onClose={onClose}
    >
      <TextField label="Name in the app" error={errors.name?.message} {...form.register("name")} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Legal name" {...form.register("legalName")} />
        <TextField label="Registration number" {...form.register("registrationNumber")} />
        <TextField
          label="Phone"
          type="tel"
          error={errors.phone?.message}
          {...form.register("phone")}
        />
        <TextField
          label="Email"
          type="email"
          error={errors.email?.message}
          {...form.register("email")}
        />
      </div>
      <TextField label="Address" {...form.register("address")} />
      <TextAreaField
        label="About"
        hint="Customers see this in the app."
        rows={3}
        {...form.register("about")}
      />
    </FormDialog>
  );
}
