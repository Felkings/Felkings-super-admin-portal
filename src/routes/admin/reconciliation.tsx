import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import { CircleAlert, CircleCheck } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import type { Money } from "@/api/client";
import { type Difference, reconciliationQuery, resolveDifference } from "@/api/finance";
import { ReasonDialog } from "@/components/dialogs/reason-dialog";
import { DateRange } from "@/components/filters/date-range";
import { FilterBar } from "@/components/filters/filter-bar";
import { Page } from "@/components/layout/page";
import type { Column } from "@/components/lists/data-table";
import { ExportMenu } from "@/components/lists/export-menu";
import { ListCard } from "@/components/lists/list-card";
import { Chip } from "@/components/status/chip";
import { Button } from "@/components/ui/button";
import { differenceKinds } from "@/features/money/words";
import { addDays, formatDate, today } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { opening } from "@/lib/opening";

const pageSearch = z.object({
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
});

/** The last seven days unless chosen. */
function datesOf(search: z.infer<typeof pageSearch>) {
  const to = search.to ?? today();
  return { from: search.from ?? addDays(to, -6), to };
}
const pageQuery = (search: z.infer<typeof pageSearch>) => reconciliationQuery(datesOf(search));

export const Route = createFileRoute("/admin/reconciliation")({
  validateSearch: pageSearch,
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("reconciliation", cause)) return;
    queryClient.prefetchQuery(pageQuery(search));
  },
  component: ReconciliationPage,
});

const count = new Intl.NumberFormat("en-GH");
const amount = (value: Money | null) =>
  value ? formatMoney(value) : <span className="text-muted-foreground">Not there</span>;

function ReconciliationPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { from, to } = datesOf(search);
  const query = useQuery({
    ...pageQuery(search),
    placeholderData: keepPreviousData,
  });
  const [open, setOpen] = useState<Difference>();
  const { data } = query;
  const waiting = data?.differences.filter(({ status }) => status === "open").length ?? 0;
  const checked = Boolean(data?.checkedAt);
  const Icon = waiting || !checked ? CircleAlert : CircleCheck;

  const columns: Column<Difference>[] = [
    {
      header: "What's different",
      cell: (row) => (
        <span className="whitespace-normal">
          <span className="block font-medium">{differenceKinds[row.kind]}</span>
          <span className="block text-muted-foreground text-xs">{row.reference}</span>
        </span>
      ),
    },
    { header: "At Paystack", numeric: true, cell: (row) => amount(row.paystackAmount) },
    { header: "In our records", numeric: true, cell: (row) => amount(row.ourAmount) },
    {
      header: "Answer",
      cell: (row) =>
        row.status === "open" ? (
          <Button variant="outline" size="sm" onClick={() => setOpen(row)}>
            Explain<span className="sr-only"> {row.reference}</span>
          </Button>
        ) : (
          <span className="block max-w-72 whitespace-normal">
            <Chip icon={CircleCheck} label="Explained" />
            {row.note && (
              <span className="mt-1 block text-muted-foreground text-xs">{row.note}</span>
            )}
          </span>
        ),
    },
  ];

  return (
    <Page
      title="Reconciliation"
      description="Every night we compare our payments with Paystack's. Anything that doesn't match is here."
      actions={
        <ExportMenu path="/admin/reconciliation" filters={{ from, to }} name="reconciliation" />
      }
    >
      <FilterBar onClear={search.from || search.to ? () => navigate({ search: {} }) : undefined}>
        <DateRange
          from={from}
          to={to}
          onChange={(change) => navigate({ search: { from, to, ...change }, replace: true })}
        />
      </FilterBar>
      {data && (
        <p className="mb-4 flex items-center gap-3 surface rounded-2xl px-5 py-4">
          <Icon aria-hidden className={cn("size-5 shrink-0", waiting > 0 && "text-primary-text")} />
          <span>
            <span className="font-medium">
              {!checked
                ? "These dates haven't been checked yet."
                : waiting
                  ? `${waiting} ${waiting === 1 ? "difference needs" : "differences need"} an explanation.`
                  : "Everything matches or is explained."}
            </span>{" "}
            {checked && `${count.format(data.matched)} payments match.`}
            {data.checkedAt && ` Last checked ${formatDate(data.checkedAt, "time")}.`}
          </span>
        </p>
      )}
      <ListCard
        caption="Differences"
        query={query}
        rows={data?.differences}
        columns={columns}
        rowKey={(row) => row.id}
        empty={
          checked ? "No differences on these dates." : "Nothing to show until the check has run."
        }
      />
      {open && (
        <ReasonDialog
          title="What happened to this payment?"
          text={`${differenceKinds[open.kind]}: ${open.reference}. This only saves your answer. It doesn't move any money.`}
          submitLabel="Save answer"
          label="Your answer"
          missing="Write an answer."
          destructive={false}
          hint="For example: refunded in Paystack on 16 January."
          run={(note) => resolveDifference(open.id, note)}
          done="Your answer was saved."
          refresh={["reconciliation"]}
          onClose={() => setOpen(undefined)}
        />
      )}
    </Page>
  );
}
