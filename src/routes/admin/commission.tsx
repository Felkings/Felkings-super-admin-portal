import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { allCompaniesQuery } from "@/api/companies";
import { commissionQuery, setCompanyCommission, setDefaultCommission } from "@/api/finance";
import { type Confirmation, ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { TextField } from "@/components/forms/text-field";
import { Page } from "@/components/layout/page";
import { RecordPage } from "@/components/layout/record-page";
import type { Column } from "@/components/lists/data-table";
import { ListCard } from "@/components/lists/list-card";
import { RowMenu } from "@/components/lists/row-menu";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { percentage } from "@/features/money/words";
import { opening } from "@/lib/opening";

export const Route = createFileRoute("/admin/commission")({
  beforeLoad: ({ context: { queryClient }, cause }) => {
    if (!opening("commission", cause)) return;
    queryClient.prefetchQuery(commissionQuery);
    queryClient.prefetchQuery(allCompaniesQuery);
  },
  component: CommissionPage,
});

interface Rate {
  id: string;
  name: string;
  percent: number;
  own: boolean;
}
/** No company means the platform's own rate. */
type Editing = { company?: Rate; percent: number };

function CommissionPage() {
  const query = useQuery(commissionQuery);
  const companies = useQuery(allCompaniesQuery);
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Editing>();
  const [confirmation, setConfirmation] = useState<Confirmation>();

  return (
    <RecordPage title="Commission" query={query}>
      {({ defaultPercent, overrides }) => {
        const own = new Map(overrides.map((entry) => [entry.companyId, entry.percent]));
        const rates = companies.data?.items
          .filter(({ status }) => status === "active" || status === "suspended")
          .map(({ id, name }): Rate => {
            const percent = own.get(id);
            return { id, name, percent: percent ?? defaultPercent, own: percent !== undefined };
          });
        const columns: Column<Rate>[] = [
          { header: "Company", cell: (rate) => <span className="font-medium">{rate.name}</span> },
          { header: "Our share", cell: (rate) => `${rate.percent}%` },
          {
            header: "Rate",
            cell: (rate) =>
              rate.own ? (
                <span className="font-medium">Its own rate</span>
              ) : (
                <span className="text-muted-foreground">Same as everyone</span>
              ),
          },
          {
            header: "Actions",
            hideHeader: true,
            numeric: true,
            cell: (rate) => (
              <RowMenu label={`Actions for ${rate.name}`}>
                <DropdownMenuItem
                  onSelect={() => setEditing({ company: rate, percent: rate.percent })}
                >
                  Change rate
                </DropdownMenuItem>
                {rate.own && (
                  <DropdownMenuItem
                    onSelect={() =>
                      setConfirmation({
                        title: `Put ${rate.name} back on ${defaultPercent}%?`,
                        text: "New bookings use the rate everyone has. Earlier bookings keep theirs.",
                        submitLabel: "Use everyone's rate",
                        run: async () => {
                          await setCompanyCommission(rate.id, { usesDefault: true });
                          queryClient.invalidateQueries({ queryKey: ["companies"] });
                        },
                        done: `${rate.name} is back on ${defaultPercent}%.`,
                      })
                    }
                  >
                    Use everyone's rate
                  </DropdownMenuItem>
                )}
              </RowMenu>
            ),
          },
        ];
        return (
          <Page
            title="Commission"
            description="What the platform keeps from each booking. A change only affects new bookings."
          >
            <section
              aria-label="Everyone's rate"
              className="mb-5 flex flex-wrap items-center justify-between gap-4 surface rounded-2xl p-5"
            >
              <div>
                <p className="text-muted-foreground">Everyone's rate</p>
                <p className="mt-1 font-bold text-4xl tabular-nums tracking-[-0.035em]">
                  {defaultPercent}%
                </p>
                <p className="mt-2 text-muted-foreground">
                  From a GH₵100.00 ticket, we keep GH₵{defaultPercent.toFixed(2)}.
                </p>
              </div>
              <Button onClick={() => setEditing({ percent: defaultPercent })}>Change rate</Button>
            </section>
            <ListCard
              caption="Rates by company"
              query={companies}
              rows={rates}
              columns={columns}
              rowKey={(rate) => rate.id}
              empty="No active companies yet."
            />
            {editing && <RateDialog {...editing} onClose={() => setEditing(undefined)} />}
            {confirmation && (
              <ConfirmDialog
                confirmation={confirmation}
                refresh={["commission"]}
                onClose={() => setConfirmation(undefined)}
              />
            )}
          </Page>
        );
      }}
    </RecordPage>
  );
}

const rateForm = z.object({
  percent: z
    .string()
    .refine((text) => percentage(text) !== undefined, "Enter a number from 0 to 100, such as 7.5."),
});

function RateDialog({ company, percent, onClose }: Editing & { onClose: () => void }) {
  const queryClient = useQueryClient();
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(rateForm),
    defaultValues: { percent: String(percent) },
  });
  const save = useMutation({
    mutationFn: async (values: z.infer<typeof rateForm>) => {
      const next = percentage(values.percent) ?? percent;
      if (company) await setCompanyCommission(company.id, { percent: next });
      else await setDefaultCommission(next);
    },
    onSuccess: () => {
      toast.success("The new rate is saved.");
      onClose();
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["commission"] });
      queryClient.invalidateQueries({ queryKey: ["companies"] });
    },
  });
  return (
    <FormDialog
      title={company ? `Rate for ${company.name}` : "Everyone's rate"}
      description={
        company
          ? "Only new bookings with this company use it."
          : "New bookings use it, except with companies that have their own rate."
      }
      submitLabel="Save rate"
      busy={save.isPending}
      error={save.error}
      onSubmit={handleSubmit((values) => save.mutate(values))}
      onClose={onClose}
    >
      <TextField
        label="Our share, in percent"
        inputMode="decimal"
        autoComplete="off"
        error={formState.errors.percent?.message}
        {...register("percent")}
      />
    </FormDialog>
  );
}
