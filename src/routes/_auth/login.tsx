import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { ArrowLeft, KeyRound, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { sampleAccounts, samplePassword, session } from "@/auth";
import { FormError } from "@/components/forms/form-error";
import { SubmitButton } from "@/components/forms/submit-button";
import { TextField } from "@/components/forms/text-field";
import { Button } from "@/components/ui/button";
import { AuthHeading } from "@/features/account/auth-heading";
import { CodeField } from "@/features/account/code-field";
import { returnPath } from "@/features/account/return-path";
import { loadTrendChart } from "@/features/dashboard/lazy-trend-chart";

export const Route = createFileRoute("/_auth/login")({
  validateSearch: z.object({ returnTo: z.string().optional().catch(undefined) }),
  beforeLoad: ({ search }) => {
    if (session.getUser()) throw redirect({ href: returnPath(search.returnTo), replace: true });
  },
  component: LoginPage,
});

function LoginPage() {
  const router = useRouter();
  const { returnTo } = Route.useSearch();
  const [challengeId, setChallengeId] = useState<string>();

  // Typing takes a while: have the code for Home ready by then.
  useEffect(() => {
    for (const route of [router.routesById["/admin"], router.routesById["/admin/"]]) {
      router.loadRouteChunk(route)?.catch(() => {});
    }
    loadTrendChart();
  }, [router]);

  const enter = () => router.history.replace(returnPath(returnTo));

  return challengeId ? (
    <TwoFactorStep
      challengeId={challengeId}
      onDone={enter}
      onBack={() => setChallengeId(undefined)}
    />
  ) : (
    <PasswordStep onDone={enter} onTwoFactor={setChallengeId} />
  );
}

const loginForm = z.object({
  email: z.email("Enter your email address."),
  password: z.string().min(1, "Enter your password."),
});

function PasswordStep(props: { onDone: () => void; onTwoFactor: (challengeId: string) => void }) {
  const form = useForm({
    resolver: zodResolver(loginForm),
    defaultValues: { email: "", password: "" },
  });
  const login = useMutation({
    mutationFn: (values: z.infer<typeof loginForm>) => session.login(values.email, values.password),
    onSuccess: (result) =>
      "twoFactorRequired" in result ? props.onTwoFactor(result.challengeId) : props.onDone(),
  });
  const { errors } = form.formState;

  return (
    <>
      <AuthHeading title="Welcome back" text="Log in to run the platform." />
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => login.mutate(values))}
        className="grid gap-5"
      >
        <FormError error={login.error} />
        <TextField
          label="Email"
          type="email"
          icon={Mail}
          autoComplete="username"
          autoFocus
          error={errors.email?.message}
          {...form.register("email")}
        />
        <TextField
          label="Password"
          type="password"
          icon={LockKeyhole}
          autoComplete="current-password"
          error={errors.password?.message}
          labelEnd={
            <Link to="/forgot-password" className="text-primary-text text-xs hover:underline">
              Forgot password?
            </Link>
          }
          {...form.register("password")}
        />
        <SubmitButton busy={login.isPending} size="lg">
          Log in
        </SubmitButton>
      </form>

      {__SAMPLE_DATA__ && (
        <section
          aria-label="Sample accounts"
          className="mt-6 flex flex-wrap items-center justify-center gap-x-3 text-muted-foreground text-xs"
        >
          Try a sample:
          {sampleAccounts.map((account) => (
            <Button
              key={account.email}
              variant="link"
              size="sm"
              className="h-7 px-0 text-foreground text-xs"
              disabled={login.isPending}
              onClick={() => login.mutate({ email: account.email, password: samplePassword })}
            >
              {account.label}
            </Button>
          ))}
        </section>
      )}
    </>
  );
}

const recoveryForm = z.object({ code: z.string().trim().min(6, "Enter the full code.") });

interface TwoFactorStepProps {
  challengeId: string;
  onDone: () => void;
  onBack: () => void;
}

function TwoFactorStep({ challengeId, onDone, onBack }: TwoFactorStepProps) {
  const [recovery, setRecovery] = useState(false);
  const [code, setCode] = useState("");
  const form = useForm({ resolver: zodResolver(recoveryForm), defaultValues: { code: "" } });
  const verify = useMutation({
    mutationFn: (value: string) => session.twoFactor(challengeId, value),
    onSuccess: onDone,
    onError: () => setCode(""),
  });

  return (
    <>
      <AuthHeading
        icon={recovery ? KeyRound : ShieldCheck}
        title="Check it's you"
        text={
          recovery
            ? "Enter one of the recovery codes you saved. Each works once."
            : "Enter the 6-digit code from your authenticator app."
        }
      />
      <div className="grid gap-5">
        <FormError error={verify.error} />
        {recovery ? (
          <form
            noValidate
            onSubmit={form.handleSubmit((values) => verify.mutate(values.code))}
            className="grid gap-5"
          >
            <TextField
              label="Recovery code"
              autoFocus
              autoComplete="off"
              className="h-10 font-mono"
              error={form.formState.errors.code?.message}
              {...form.register("code")}
            />
            <SubmitButton busy={verify.isPending} size="lg">
              Continue
            </SubmitButton>
          </form>
        ) : (
          <>
            {/* Sends itself with the sixth digit, so there's no button to press. */}
            <CodeField
              label="Code"
              autoFocus
              value={code}
              // Read-only would lose the keyboard on phones, so extra typing is just ignored.
              onChange={(next) => !verify.isPending && setCode(next)}
              onComplete={(next) => !verify.isPending && verify.mutate(next)}
            />
            <p role="status" className="h-5 text-center text-muted-foreground">
              {verify.isPending && "Checking…"}
            </p>
          </>
        )}
        <div className="flex justify-between border-t pt-4">
          <Button variant="link" className="px-0 text-foreground has-[>svg]:px-0" onClick={onBack}>
            <ArrowLeft /> Back
          </Button>
          <Button
            variant="link"
            className="px-0"
            onClick={() => {
              setRecovery(!recovery);
              setCode("");
              form.reset();
              verify.reset();
            }}
          >
            {recovery ? "Use the app's code" : "Use a recovery code"}
          </Button>
        </div>
      </div>
    </>
  );
}
