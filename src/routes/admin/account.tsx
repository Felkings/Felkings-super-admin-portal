import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ShieldCheck, ShieldOff } from "lucide-react";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { updateMe } from "@/api/account";
import { useSession } from "@/auth";
import { FormError } from "@/components/forms/form-error";
import { SubmitButton } from "@/components/forms/submit-button";
import { TextField } from "@/components/forms/text-field";
import { Page } from "@/components/layout/page";
import { newPasswordFields, passwordsDiffer, passwordsMatch } from "@/features/account/passwords";
import { roleNames } from "@/features/account/roles";
import { DisableTwoFactor, EnableTwoFactor } from "@/features/account/two-factor-dialogs";

export const Route = createFileRoute("/admin/account")({ component: AccountPage });

function AccountPage() {
  return (
    <Page title="My account" description="Your details and how you log in.">
      <div className="max-w-4xl divide-y surface rounded-2xl">
        <ProfileSection />
        <PasswordSection />
        <TwoFactorSection />
      </div>
    </Page>
  );
}

function Section({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="grid gap-6 p-6 md:grid-cols-[1fr_1.5fr] md:gap-10">
      <div>
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-1 text-muted-foreground">{text}</p>
      </div>
      {children}
    </section>
  );
}

const profileForm = z.object({ name: z.string().trim().min(1, "Enter your name.") });

function ProfileSection() {
  const user = useSession();
  const form = useForm({
    resolver: zodResolver(profileForm),
    defaultValues: { name: user?.name ?? "" },
  });
  const save = useMutation({
    mutationFn: updateMe,
    onSuccess: ({ name }) => {
      form.reset({ name });
      toast.success("Your name was saved.");
    },
  });
  if (!user) return null;

  return (
    <Section title="Profile" text="A super admin can change your role.">
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => save.mutate(values))}
        className="grid gap-5"
      >
        <FormError error={save.error} />
        <TextField
          label="Name"
          autoComplete="name"
          error={form.formState.errors.name?.message}
          {...form.register("name")}
        />
        <dl className="grid gap-5 sm:grid-cols-2">
          <div>
            <dt className="font-medium">Email</dt>
            <dd className="mt-1 break-all text-muted-foreground">{user.email}</dd>
          </div>
          <div>
            <dt className="font-medium">Role</dt>
            <dd className="mt-1 text-muted-foreground">{roleNames[user.role]}</dd>
          </div>
        </dl>
        <SubmitButton
          variant="outline"
          className="justify-self-start"
          busy={save.isPending}
          disabled={save.isPending || !form.formState.isDirty}
        >
          Save name
        </SubmitButton>
      </form>
    </Section>
  );
}

const passwordForm = z
  .object({ current: z.string().min(1, "Enter your current password."), ...newPasswordFields })
  .refine(passwordsMatch, passwordsDiffer);

function PasswordSection() {
  const form = useForm({
    resolver: zodResolver(passwordForm),
    defaultValues: { current: "", password: "", repeat: "" },
  });
  const save = useMutation({
    mutationFn: (values: z.infer<typeof passwordForm>) =>
      updateMe({ currentPassword: values.current, newPassword: values.password }),
    onSuccess: () => {
      form.reset();
      toast.success("Your password was changed.");
    },
  });
  const { errors } = form.formState;

  return (
    <Section title="Password" text="Use at least 10 characters that you don't use anywhere else.">
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => save.mutate(values))}
        className="grid gap-5"
      >
        <FormError error={save.error} />
        <TextField
          label="Current password"
          type="password"
          autoComplete="current-password"
          error={errors.current?.message}
          {...form.register("current")}
        />
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...form.register("password")}
        />
        <TextField
          label="Repeat new password"
          type="password"
          autoComplete="new-password"
          error={errors.repeat?.message}
          {...form.register("repeat")}
        />
        <SubmitButton variant="outline" className="justify-self-start" busy={save.isPending}>
          Change password
        </SubmitButton>
      </form>
    </Section>
  );
}

function TwoFactorSection() {
  const on = useSession()?.twoFactorEnabled ?? false;
  const Icon = on ? ShieldCheck : ShieldOff;
  return (
    <Section
      title="Two-factor login"
      text="Asks for a code from your phone as well as your password, so a stolen password isn't enough."
    >
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-card p-4">
        <p className="flex items-center gap-3 font-medium">
          <Icon aria-hidden className={on ? "size-5" : "size-5 text-primary-text"} />
          {on ? "On" : "Off"}
        </p>
        {/* Both stay mounted: turning it on ends with the recovery codes still on screen. */}
        <EnableTwoFactor hidden={on} />
        <DisableTwoFactor hidden={!on} />
      </div>
    </Section>
  );
}
