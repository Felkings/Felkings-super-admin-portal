import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { completePayout, type PayoutDetails, payoutQuery } from "@/api/finance";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { TextField } from "@/components/forms/text-field";
import { BackLink } from "@/components/layout/back-link";
import { Card, Facts } from "@/components/layout/card";
import { Page } from "@/components/layout/page";
import { RecordPage } from "@/components/layout/record-page";
import { type Column, DataTable } from "@/components/lists/data-table";
import { ExportMenu } from "@/components/lists/export-menu";
import { rowLink } from "@/components/lists/row-link";
import { Chip } from "@/components/status/chip";
import { Button } from "@/components/ui/button";
import { payoutStatuses, periodText } from "@/features/money/words";
import { formatDate, today } from "@/lib/dates";
import { useIdempotencyKey } from "@/lib/idempotency";
import { formatMoney } from "@/lib/money";
import { openingRecord } from "@/lib/opening";

export const Route = createFileRoute("/admin/payouts/$payoutId")({
  beforeLoad: ({ context: { queryClient }, params, cause }) => {
    if (openingRecord("payouts", cause)) queryClient.prefetchQuery(payoutQuery(params.payoutId));
  },
  component: PayoutPage,
});

function PayoutPage() {
  const { payoutId } = Route.useParams();
  return (
    <RecordPage title="Payout" query={useQuery(payoutQuery(payoutId))}>
      {(payout) => <PayoutView payout={payout} />}
    </RecordPage>
  );
}

const columns: Column<PayoutDetails["lines"][number]>[] = [
  {
    header: "Booking",
    cell: (line) => (
      <Link
        to="/admin/bookings/$bookingId"
        params={{ bookingId: line.bookingId }}
        className={rowLink}
      >
        {line.reference}
      </Link>
    ),
  },
  { header: "Ticket price", numeric: true, cell: (line) => formatMoney(line.gross) },
  { header: "Our share", numeric: true, cell: (line) => formatMoney(line.commission) },
];

function PayoutView({ payout }: { payout: PayoutDetails }) {
  const [completing, setCompleting] = useState(false);
  const { company, status, gross, refunds, commission, net } = payout;
  const paid = status === "completed";
  const period = periodText(payout.periodFrom, payout.periodTo);

  return (
    <Page
      title={company?.name ?? "Payout"}
      above={<BackLink to="/admin/payouts">Payouts</BackLink>}
      description={
        <span className="flex flex-wrap items-center gap-2.5">
          <Chip {...payoutStatuses[status]} /> For {period}
        </span>
      }
      actions={
        <>
          <ExportMenu
            path={`/admin/payouts/${payout.id}`}
            filters={{}}
            name={`payout-${company?.id ?? payout.id}-${payout.periodTo}`}
          />
          {!paid && <Button onClick={() => setCompleting(true)}>Mark as paid</Button>}
        </>
      }
    >
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_20rem]">
        <Card title="Bookings in this payout" className="max-lg:order-2">
          <DataTable
            caption="Bookings in this payout"
            columns={columns}
            rows={payout.lines}
            rowKey={(line) => line.bookingId}
          />
        </Card>
        <div className="grid min-w-0 gap-5">
          <Card title={paid ? "What we paid" : "What to pay"}>
            <dl className="grid gap-3 px-5 pt-1 pb-6 tabular-nums">
              <Line label="Tickets sold" value={formatMoney(gross)} />
              <Line label="Refunds" value={`− ${formatMoney(refunds)}`} />
              <Line label="Our share" value={`− ${formatMoney(commission)}`} />
              <div className="flex items-baseline justify-between gap-4 border-t pt-4">
                <dt className="font-medium">Company gets</dt>
                <dd className="font-bold text-xl tracking-tight">{formatMoney(net)}</dd>
              </div>
            </dl>
          </Card>
          {paid && (
            <Card title="Transfer">
              <Facts
                facts={[
                  ["Paid on", payout.paidAt && formatDate(payout.paidAt)],
                  ["Bank reference", payout.bankReference],
                ]}
              />
            </Card>
          )}
        </div>
      </div>
      {completing && <CompleteDialog payout={payout} onClose={() => setCompleting(false)} />}
    </Page>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

const completeForm = z.object({
  paidOn: z.iso
    .date("Choose the day you sent it.")
    .refine((date) => date <= today(), "This day hasn't come yet."),
  bankReference: z.string().trim().min(1, "Enter the reference from the bank."),
});

function CompleteDialog({ payout, onClose }: { payout: PayoutDetails; onClose: () => void }) {
  const queryClient = useQueryClient();
  const keyFor = useIdempotencyKey();
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(completeForm),
    defaultValues: { paidOn: today(), bankReference: "" },
  });
  const save = useMutation({
    mutationFn: ({ paidOn, bankReference }: z.infer<typeof completeForm>) => {
      // Ghana's time is UTC, so midnight there is never in the future.
      const body = { paidAt: `${paidOn}T00:00:00Z`, bankReference };
      return completePayout(payout.id, body, keyFor(body));
    },
    onSuccess: () => {
      toast.success(`${payout.company?.name ?? "the company"} is marked as paid.`);
      onClose();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["payouts"] }),
  });
  const { errors } = formState;
  return (
    <FormDialog
      title={`Did you send ${formatMoney(payout.net)}?`}
      description={`Only do this after the transfer to ${payout.company?.name ?? "the company"}. It sends no money, tells the company it's paid, and can't be undone.`}
      submitLabel="Mark as paid"
      busy={save.isPending}
      error={save.error}
      onSubmit={handleSubmit((values) => save.mutate(values))}
      onClose={onClose}
    >
      <TextField
        label="Day you sent it"
        type="date"
        max={today()}
        error={errors.paidOn?.message}
        {...register("paidOn")}
      />
      <TextField
        label="Bank reference"
        autoComplete="off"
        hint="From the bank's receipt, such as TRF-204037."
        error={errors.bankReference?.message}
        {...register("bankReference")}
      />
    </FormDialog>
  );
}
