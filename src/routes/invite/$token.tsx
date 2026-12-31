import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CircleCheck, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ApiError } from "@/api/client";
import { type Invite, inviteQuery, submitInvite, uploadInviteFile } from "@/api/invites";
import { FileField } from "@/components/forms/file-field";
import { errorText, FormError } from "@/components/forms/form-error";
import { SubmitButton } from "@/components/forms/submit-button";
import { TextField } from "@/components/forms/text-field";
import { Accent } from "@/components/layout/accent";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { phoneField, requiredText } from "@/features/companies/fields";

export const Route = createFileRoute("/invite/$token")({ component: InvitePage });

function InvitePage() {
  const { token } = Route.useParams();
  const invite = useQuery(inviteQuery(token));
  const submit = useMutation({
    mutationFn: (values: z.output<typeof detailsForm>) =>
      submitInvite(token, {
        legalName: values.legalName,
        registrationNumber: values.registrationNumber,
        phone: values.phone,
        address: values.address,
        documents: [
          { type: "business_registration", fileId: values.registrationFile },
          {
            type: "operating_licence",
            fileId: values.licenceFile,
            expiresOn: values.licenceExpiresOn,
          },
        ],
      }),
  });
  const expired = [invite.error, submit.error].some(
    (error) => error instanceof ApiError && [404, 410].includes(error.status),
  );

  return (
    <div className="min-h-dvh">
      <title>Join Felkings</title>
      <header className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex h-16 max-w-2xl items-center gap-2.5 px-4 font-semibold text-base">
          <img src="/favicon.svg" alt="" className="size-8" /> Felkings
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-10">
        {submit.isSuccess ? (
          <Notice
            icon={<CircleCheck className="size-8 text-primary-text" />}
            title={
              <>
                Details <Accent>sent</Accent>
              </>
            }
          >
            We'll review them and email {invite.data?.ownerEmail ?? "you"}. Once approved, you'll
            get a link to set your password.
          </Notice>
        ) : expired ? (
          <Notice
            icon={<TriangleAlert className="size-8 text-primary-text" />}
            title="This link no longer works"
          >
            It may have expired, or your details were already sent. Contact Felkings if you need a
            new one.
          </Notice>
        ) : invite.data ? (
          <DetailsForm
            invite={invite.data}
            token={token}
            busy={submit.isPending}
            error={submit.error}
            onSubmit={submit.mutate}
          />
        ) : invite.error ? (
          <div role="alert" className="text-center">
            <p className="mb-5 text-muted-foreground">{errorText(invite.error)}</p>
            <Button variant="outline" onClick={() => invite.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <output aria-label="Loading">
            <Skeleton className="h-96 rounded-xl" />
          </output>
        )}
      </main>
    </div>
  );
}

function Notice({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid justify-items-center surface rounded-2xl px-6 py-16 text-center shadow-xs">
      {icon}
      <h1 className="portal-title mt-4">{title}</h1>
      <p className="mt-2 max-w-md text-muted-foreground">{children}</p>
    </div>
  );
}

const detailsForm = z.object({
  legalName: requiredText("Enter the name on your registration."),
  registrationNumber: requiredText("Enter your registration number."),
  phone: phoneField,
  address: requiredText("Enter your office address."),
  registrationFile: z.string("Add your business registration."),
  licenceFile: z.string("Add your operating licence."),
  licenceExpiresOn: z.iso.date("Enter the date your licence expires."),
});

interface DetailsFormProps {
  invite: Invite;
  token: string;
  busy: boolean;
  error: unknown;
  onSubmit: (values: z.output<typeof detailsForm>) => void;
}

function DetailsForm({ invite, token, busy, error, onSubmit }: DetailsFormProps) {
  const form = useForm({
    resolver: zodResolver(detailsForm),
    defaultValues: {
      legalName: invite.legalName ?? "",
      registrationNumber: invite.registrationNumber ?? "",
      phone: invite.phone ?? "",
      address: invite.address ?? "",
      licenceExpiresOn: "",
    },
  });
  const { errors } = form.formState;
  const upload = (file: File) => uploadInviteFile(token, file);
  const setFile = (field: "registrationFile" | "licenceFile") => (fileId: string | undefined) =>
    form.setValue(field, fileId as string, { shouldValidate: Boolean(fileId) });

  return (
    <>
      <h1 className="portal-title">
        Welcome, <Accent>{invite.name}</Accent>
      </h1>
      <p className="mt-2 mb-8 text-muted-foreground">
        {invite.ownerName ? `${invite.ownerName}, send` : "Send"} us your company's details to start
        selling tickets on Felkings.
      </p>
      {invite.reason && (
        <p className="mb-6 flex gap-2.5 surface rounded-2xl px-5 py-4">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-text" />
          <span>
            <span className="font-medium">Please correct this:</span> {invite.reason}
          </span>
        </p>
      )}
      <form
        noValidate
        onSubmit={form.handleSubmit(onSubmit)}
        className="divide-y surface rounded-2xl"
      >
        <fieldset className="grid gap-5 p-6">
          <legend className="sr-only">Your company</legend>
          <p aria-hidden className="font-semibold">
            Your company
          </p>
          <TextField
            label="Legal name"
            autoComplete="organization"
            error={errors.legalName?.message}
            {...form.register("legalName")}
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="Registration number"
              error={errors.registrationNumber?.message}
              {...form.register("registrationNumber")}
            />
            <TextField
              label="Phone"
              type="tel"
              autoComplete="tel"
              error={errors.phone?.message}
              {...form.register("phone")}
            />
          </div>
          <TextField
            label="Office address"
            autoComplete="street-address"
            error={errors.address?.message}
            {...form.register("address")}
          />
        </fieldset>
        <fieldset className="grid gap-5 p-6">
          <legend className="sr-only">Documents</legend>
          <p aria-hidden className="font-semibold">
            Documents
          </p>
          <FileField
            label="Business registration"
            error={errors.registrationFile?.message}
            upload={upload}
            onChange={setFile("registrationFile")}
          />
          <FileField
            label="Operating licence"
            error={errors.licenceFile?.message}
            upload={upload}
            onChange={setFile("licenceFile")}
          />
          <TextField
            label="Licence expires on"
            type="date"
            error={errors.licenceExpiresOn?.message}
            {...form.register("licenceExpiresOn")}
          />
        </fieldset>
        <div className="grid gap-4 p-6">
          <FormError error={error} />
          <SubmitButton busy={busy} size="lg">
            Send for review
          </SubmitButton>
        </div>
      </form>
    </>
  );
}
