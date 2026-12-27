import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { confirmTwoFactor, disableTwoFactor, startTwoFactor } from "@/api/account";
import { FormError } from "@/components/forms/form-error";
import { SubmitButton } from "@/components/forms/submit-button";
import { TextField } from "@/components/forms/text-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

const codeForm = z.object({ code: z.string().trim().length(6, "Enter the 6-digit code.") });

export function EnableTwoFactor({ hidden }: { hidden: boolean }) {
  const [open, setOpen] = useState(false);
  const form = useForm({ resolver: zodResolver(codeForm), defaultValues: { code: "" } });
  const start = useMutation({ mutationFn: startTwoFactor });
  const confirm = useMutation({
    mutationFn: ({ code }: z.infer<typeof codeForm>) => confirmTwoFactor(code),
  });
  const codes = confirm.data?.recoveryCodes;

  function begin() {
    form.reset();
    confirm.reset();
    start.mutate();
    setOpen(true);
  }

  function close() {
    setOpen(false);
    // The secret and codes are shown once, so they don't stay in memory.
    start.reset();
    confirm.reset();
  }

  async function copyCodes() {
    try {
      await navigator.clipboard.writeText((codes ?? []).join("\n"));
      toast.success("Recovery codes copied.");
    } catch {
      toast.error("Couldn't copy. Write the codes down instead.");
    }
  }

  return (
    <>
      {!hidden && (
        <Button variant="outline" onClick={begin}>
          Turn on
        </Button>
      )}
      <Dialog open={open} onOpenChange={(next) => !next && !codes && close()}>
        <DialogContent className="sm:max-w-md" showCloseButton={!codes}>
          {codes ? (
            <>
              <DialogHeader>
                <DialogTitle>Save your recovery codes</DialogTitle>
                <DialogDescription>
                  Two-factor login is on. If you lose your phone, each of these codes logs you in
                  once. You won't see them again.
                </DialogDescription>
              </DialogHeader>
              <ul className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-4 text-center font-mono">
                {codes.map((code) => (
                  <li key={code}>{code}</li>
                ))}
              </ul>
              <DialogFooter>
                <Button variant="outline" onClick={copyCodes}>
                  <Copy /> Copy
                </Button>
                <Button onClick={close}>I've saved them</Button>
              </DialogFooter>
            </>
          ) : (
            <form
              noValidate
              onSubmit={form.handleSubmit((values) => confirm.mutate(values))}
              className="grid gap-5"
            >
              <DialogHeader>
                <DialogTitle>Turn on two-factor login</DialogTitle>
                <DialogDescription>
                  Scan this with an authenticator app, then enter the code it shows.
                </DialogDescription>
              </DialogHeader>
              <FormError error={start.error ?? confirm.error} />
              {start.data ? (
                <div className="grid justify-items-center gap-3">
                  <div className="rounded-lg border bg-white p-3">
                    <QRCodeSVG value={start.data.otpauthUrl} size={168} title="Setup QR code" />
                  </div>
                  <p className="text-center text-muted-foreground text-xs">
                    Can't scan? Enter this key:
                    <span className="mt-1 block select-all break-all font-mono text-foreground">
                      {start.data.secret}
                    </span>
                  </p>
                </div>
              ) : start.error ? (
                <Button variant="outline" onClick={() => start.mutate()}>
                  Try again
                </Button>
              ) : (
                <Skeleton className="mx-auto h-60 w-48" />
              )}
              <TextField
                label="Code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                error={form.formState.errors.code?.message}
                {...form.register("code")}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={close}>
                  Cancel
                </Button>
                <SubmitButton busy={confirm.isPending} disabled={confirm.isPending || !start.data}>
                  Turn on
                </SubmitButton>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

const passwordForm = z.object({ password: z.string().min(1, "Enter your password.") });

export function DisableTwoFactor({ hidden }: { hidden: boolean }) {
  const [open, setOpen] = useState(false);
  const form = useForm({ resolver: zodResolver(passwordForm), defaultValues: { password: "" } });
  const disable = useMutation({
    mutationFn: ({ password }: z.infer<typeof passwordForm>) => disableTwoFactor(password),
    onSuccess: () => {
      setOpen(false);
      toast.success("Two-factor login is off.");
    },
  });

  function change(next: boolean) {
    form.reset();
    disable.reset();
    setOpen(next);
  }

  return (
    <>
      {!hidden && (
        <Button variant="outline" onClick={() => change(true)}>
          Turn off
        </Button>
      )}
      <Dialog open={open} onOpenChange={change}>
        <DialogContent className="sm:max-w-md">
          <form
            noValidate
            onSubmit={form.handleSubmit((values) => disable.mutate(values))}
            className="grid gap-5"
          >
            <DialogHeader>
              <DialogTitle>Turn off two-factor login?</DialogTitle>
              <DialogDescription>
                Your password alone will be enough to log in, and your recovery codes will stop
                working.
              </DialogDescription>
            </DialogHeader>
            <FormError error={disable.error} />
            <TextField
              label="Password"
              type="password"
              autoComplete="current-password"
              error={form.formState.errors.password?.message}
              {...form.register("password")}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => change(false)}>
                Cancel
              </Button>
              <SubmitButton variant="destructive" busy={disable.isPending}>
                Turn off
              </SubmitButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
