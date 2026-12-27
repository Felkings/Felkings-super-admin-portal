import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { KeyRound, Mail, MailCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { forgotPassword } from "@/api/account";
import { FormError } from "@/components/forms/form-error";
import { SubmitButton } from "@/components/forms/submit-button";
import { TextField } from "@/components/forms/text-field";
import { Button } from "@/components/ui/button";
import { AuthHeading } from "@/features/account/auth-heading";

export const Route = createFileRoute("/_auth/forgot-password")({ component: ForgotPasswordPage });

const emailForm = z.object({ email: z.email("Enter your email address.") });

function ForgotPasswordPage() {
  const form = useForm({ resolver: zodResolver(emailForm), defaultValues: { email: "" } });
  const send = useMutation({
    mutationFn: ({ email }: z.infer<typeof emailForm>) => forgotPassword(email),
  });

  if (send.isSuccess) {
    return (
      <>
        <AuthHeading
          icon={MailCheck}
          title="Check your email"
          text={`If ${send.variables.email} has an account, a link to set a new password is on its way. It works once, for 30 minutes.`}
        />
        <Button asChild variant="outline" size="lg" className="w-full">
          <Link to="/login">Back to login</Link>
        </Button>
      </>
    );
  }

  return (
    <>
      <AuthHeading
        icon={KeyRound}
        title="Forgot password?"
        text="We'll email you a link to set a new one."
      />
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => send.mutate(values))}
        className="grid gap-5"
      >
        <FormError error={send.error} />
        <TextField
          label="Email"
          type="email"
          icon={Mail}
          autoComplete="username"
          autoFocus
          error={form.formState.errors.email?.message}
          {...form.register("email")}
        />
        <SubmitButton busy={send.isPending} size="lg">
          Email me a link
        </SubmitButton>
        <Button asChild variant="link">
          <Link to="/login">Back to login</Link>
        </Button>
      </form>
    </>
  );
}
