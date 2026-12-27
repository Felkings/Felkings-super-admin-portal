import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { createStaff, type StaffUser, updateStaff } from "@/api/staff";
import type { Role } from "@/auth";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { ChoiceCards } from "@/components/forms/choice-cards";
import { TextField } from "@/components/forms/text-field";
import { requiredText } from "@/features/companies/fields";

const staffForm = z.object({
  name: requiredText("Enter their name."),
  email: z.email("Enter their email address."),
  role: z.enum(["super_admin", "support_agent"]),
});

/** Adds someone, or edits them when `user` is given. The email can't change afterwards. */
export function StaffDialog({ user, onClose }: { user?: StaffUser; onClose: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm({
    resolver: zodResolver(staffForm),
    defaultValues: {
      name: user?.name ?? "",
      email: user?.email ?? "",
      role: (user?.role === "super_admin" ? "super_admin" : "support_agent") as Role,
    },
  });
  const save = useMutation({
    mutationFn: ({ email, ...values }: z.output<typeof staffForm>) =>
      user ? updateStaff(user.id, values) : createStaff({ email, ...values }),
    onSuccess: (saved) => {
      toast.success(
        user ? `${saved.name} was saved.` : `An invitation was sent to ${saved.email}.`,
      );
      onClose();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["staff"] }),
  });
  const { errors } = form.formState;

  return (
    <FormDialog
      title={user ? `Edit ${user.name}` : "Add a staff user"}
      description={user ? user.email : "They get an email with a link to set their password."}
      submitLabel={user ? "Save changes" : "Send invitation"}
      busy={save.isPending}
      error={save.error}
      onSubmit={form.handleSubmit((values) => save.mutate(values))}
      onClose={onClose}
    >
      <TextField
        label="Name"
        autoComplete="off"
        error={errors.name?.message}
        {...form.register("name")}
      />
      {!user && (
        <TextField
          label="Email"
          type="email"
          autoComplete="off"
          error={errors.email?.message}
          {...form.register("email")}
        />
      )}
      <ChoiceCards
        legend="Role"
        choices={[
          {
            value: "support_agent",
            label: "Support agent",
            text: "Looks things up and helps customers. No money or settings.",
          },
          {
            value: "super_admin",
            label: "Super admin",
            text: "Everything, including money, settings and staff users.",
          },
        ]}
        {...form.register("role")}
      />
    </FormDialog>
  );
}
