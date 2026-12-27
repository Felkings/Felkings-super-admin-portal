import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CircleCheck, KeyRound, Link2Off, LockKeyhole } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { setPassword } from "@/api/account";
import { ApiError } from "@/api/client";
import { FormError } from "@/components/forms/form-error";
import { SubmitButton } from "@/components/forms/submit-button";
import { TextField } from "@/components/forms/text-field";
import { Button } from "@/components/ui/button";
import { AuthHeading } from "@/features/account/auth-heading";
import { PasswordChecks } from "@/features/account/password-checks";
import { newPasswordFields, passwordsDiffer, passwordsMatch } from "@/features/account/passwords";

export const Route = createFileRoute("/_auth/set-password")({
  validateSearch: z.object({ token: z.string().catch("") }),
  component: SetPasswordPage,
});

const passwordForm = z.object(newPasswordFields).refine(passwordsMatch, passwordsDiffer);

function SetPasswordPage() {
  const { token } = Route.useSearch();
  const form = useForm({
    resolver: zodResolver(passwordForm),
    defaultValues: { password: "", repeat: "" },
  });
  const save = useMutation({
    mutationFn: ({ password }: z.infer<typeof passwordForm>) => setPassword({ token, password }),
  });
  const { errors } = form.formState;

  if (!token || (save.error instanceof ApiError && save.error.code === "link_expired")) {
    return (
      <>
        <AuthHeading
          icon={Link2Off}
          title="This link no longer works"
          text="It may have expired or been used already. If you're new, ask the person who added you to send another."
        />
        <Button asChild size="lg" className="w-full">
          <Link to="/forgot-password">Get a new link</Link>
        </Button>
      </>
    );
  }

  if (save.isSuccess) {
    return (
      <>
        <AuthHeading
          icon={CircleCheck}
          title="Password saved"
          text="Log in with your new password."
        />
        <Button asChild size="lg" className="w-full">
          <Link to="/login">Go to login</Link>
        </Button>
      </>
    );
  }

  return (
    <>
      <AuthHeading
        icon={KeyRound}
        title="Set your password"
        text="You'll be logged out on your other devices."
      />
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => save.mutate(values))}
        className="grid gap-5"
      >
        <FormError error={save.error} />
        <TextField
          label="New password"
          type="password"
          icon={LockKeyhole}
          autoComplete="new-password"
          autoFocus
          error={errors.password?.message}
          {...form.register("password")}
        />
        <TextField
          label="Repeat password"
          type="password"
          icon={LockKeyhole}
          autoComplete="new-password"
          error={errors.repeat?.message}
          {...form.register("repeat")}
        />
        <PasswordChecks password={form.watch("password")} repeat={form.watch("repeat")} />
        <SubmitButton busy={save.isPending} size="lg">
          Save password
        </SubmitButton>
      </form>
    </>
  );
}
