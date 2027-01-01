import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { allCompaniesQuery } from "@/api/companies";
import {
  type Payout,
  payoutsQuery,
  preparePayout,
  type Settlement,
  settlementsQuery,
} from "@/api/finance";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { CompanyFilter } from "@/components/filters/company-filter";
import { DateRange } from "@/components/filters/date-range";
import { FilterBar } from "@/components/filters/filter-bar";
import { FilterSelect } from "@/components/filters/filter-select";
import { Page } from "@/components/layout/page";
import type { Column } from "@/components/lists/data-table";
import { ExportMenu } from "@/components/lists/export-menu";
import { ListCard } from "@/components/lists/list-card";
import { Pager } from "@/components/lists/pager";
import { rowLink, textLink } from "@/components/lists/row-link";
import { Chip } from "@/components/status/chip";
import { Button } from "@/components/ui/button";
import { payoutStatuses, periodText } from "@/features/money/words";
import { formatDate, lastWeek } from "@/lib/dates";
import { useIdempotencyKey } from "@/lib/idempotency";
import { listSearch } from "@/lib/list-search";
import { formatMoney } from "@/lib/money";
import { opening } from "@/lib/opening";

const pageSearch = z.object({
  trail: listSearch.trail,
  company: z.string().optional().catch(undefined),
  status: z.enum(["scheduled", "completed"]).optional().catch(undefined),
  /** The dates companies are paid for. The last full week unless chosen. */
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
});

const datesOf = ({ from, to }: z.infer<typeof pageSearch>) => {
  const week = lastWeek();
  return { from: from ?? week.from, to: to ?? week.to };
};
/** To link to a payout that's already prepared instead of offering it again. */
const preparedQuery = (search: z.infer<typeof pageSearch>) =>
  payoutsQuery({ ...datesOf(search), limit: 100 });
const pageQuery = ({ trail, company, status }: z.infer<typeof pageSearch>) =>
  payoutsQuery({ companyId: company, status, cursor: trail?.at(-1) });

export const Route = createFileRoute("/admin/payouts/")({
  validateSearch: pageSearch,
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("payouts", cause)) return;
    queryClient.prefetchQuery(pageQuery(search));
    queryClient.prefetchQuery(settlementsQuery(datesOf(search)));
    queryClient.prefetchQuery(preparedQuery(search));
    queryClient.prefetchQuery(allCompaniesQuery);
  },
  component: PayoutsPage,
});

function PayoutsPage() {
  return (
    <Page
      title="Payouts"
      description="What companies have earned. Send the money from the bank first, then mark it as paid here."
    >
      <div className="grid gap-10">
        <Owed />
        <History />
      </div>
    </Page>
  );
}

function Owed() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { from, to } = datesOf(search);
  const settlements = useQuery({
    ...settlementsQuery({ from, to }),
    placeholderData: keepPreviousData,
  });
  const prepared = useQuery(preparedQuery(search)).data?.items;
  const [preparing, setPreparing] = useState<Settlement>();

  const columns: Column<Settlement>[] = [
    {
      header: "Company",
      cell: (row) => <span className="font-medium">{row.company.name}</span>,
    },
    { header: "Tickets sold", numeric: true, cell: (row) => formatMoney(row.gross) },
    { header: "Refunds", numeric: true, cell: (row) => formatMoney(row.refunds) },
    { header: "Our share", numeric: true, cell: (row) => formatMoney(row.commission) },
    {
      header: "Still owed",
      numeric: true,
      cell: (row) => <span className="font-semibold">{formatMoney(row.balance)}</span>,
    },
    {
      header: "Next step",
      numeric: true,
      cell: (row) => {
        const payout = prepared?.find(
          (entry) =>
            entry.company.id === row.company.id &&
            entry.periodFrom === from &&
            entry.periodTo === to,
        );
        if (payout) {
          return (
            <Link
              to="/admin/payouts/$payoutId"
              params={{ payoutId: payout.id }}
              className={textLink}
            >
              {payout.status === "completed" ? "Paid" : "Ready to send"}
              <span className="sr-only"> for {row.company.name}</span>
            </Link>
          );
        }
        if (row.balance.amount <= 0) {
          return <span className="text-muted-foreground">Nothing to pay</span>;
        }
        if (!row.verified) {
          return <span className="text-muted-foreground">No checked account yet</span>;
        }
        return (
          <Button variant="outline" size="sm" onClick={() => setPreparing(row)}>
            Prepare payout<span className="sr-only"> for {row.company.name}</span>
          </Button>
        );
      },
    },
  ];

  return (
    <section aria-labelledby="owed">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="owed" className="font-semibold text-lg">
          Owed for {periodText(from, to)}
        </h2>
        <div className="flex max-w-full flex-wrap gap-2.5">
          <DateRange
            from={from}
            to={to}
            onChange={(change) =>
              navigate({ search: { ...search, from, to, ...change }, replace: true })
            }
          />
          <ExportMenu path="/admin/settlements" filters={{ from, to }} name="owed-to-companies" />
        </div>
      </div>
      <ListCard
        caption="Owed to companies"
        query={settlements}
        rows={settlements.data?.items}
        columns={columns}
        rowKey={(row) => row.company.id}
        empty="No company sold tickets on these dates."
      />
      {preparing && (
        <PrepareDialog
          settlement={preparing}
          from={from}
          to={to}
          onClose={() => setPreparing(undefined)}
        />
      )}
    </section>
  );
}

interface PrepareDialogProps {
  settlement: Settlement;
  from: string;
  to: string;
  onClose: () => void;
}

function PrepareDialog({ settlement, from, to, onClose }: PrepareDialogProps) {
  const { company, balance } = settlement;
  const keyFor = useIdempotencyKey();
  return (
    <ConfirmDialog
      confirmation={{
        title: `Prepare a payout for ${company.name}?`,
        text: `About ${formatMoney(balance)} for ${periodText(from, to)}. The server works out the exact amount, only from trips that have ended. No money is sent yet.`,
        submitLabel: "Prepare payout",
        run: () => {
          const body = { companyId: company.id, periodFrom: from, periodTo: to };
          return preparePayout(body, keyFor(body));
        },
        done: `The payout for ${company.name} is ready to send.`,
      }}
      refresh={["payouts"]}
      onClose={onClose}
    />
  );
}

const columns: Column<Payout>[] = [
  {
    header: "Company",
    cell: (payout) => (
      <Link to="/admin/payouts/$payoutId" params={{ payoutId: payout.id }} className={rowLink}>
        {payout.company.name}
      </Link>
    ),
  },
  { header: "For", cell: (payout) => periodText(payout.periodFrom, payout.periodTo) },
  {
    header: "Status",
    cell: (payout) => (
      <span>
        <Chip {...payoutStatuses[payout.status]} />
        {payout.paidAt && (
          <span className="mt-1 block text-muted-foreground text-xs">
            {formatDate(payout.paidAt)}
          </span>
        )}
      </span>
    ),
  },
  {
    header: "Amount",
    numeric: true,
    cell: (payout) => <span className="font-medium">{formatMoney(payout.net)}</span>,
  },
];

function History() {
  const { trail = [], ...search } = Route.useSearch();
  const navigate = Route.useNavigate();
  const filters = { companyId: search.company, status: search.status };
  const query = useQuery({
    ...pageQuery({ trail, ...search }),
    placeholderData: keepPreviousData,
  });
  const filtered = Boolean(search.company || search.status);
  const filter = (change: Partial<typeof search>) =>
    navigate({ search: { ...search, ...change }, replace: true, resetScroll: false });

  return (
    <section aria-labelledby="history">
      <h2 id="history" className="mb-4 font-semibold text-lg">
        All payouts
      </h2>
      <FilterBar
        onClear={filtered ? () => filter({ company: undefined, status: undefined }) : undefined}
      >
        <CompanyFilter value={search.company} onChange={(company) => filter({ company })} />
        <FilterSelect
          label="Status"
          all="Any status"
          value={search.status}
          onChange={(status) => filter({ status })}
          options={[
            { value: "scheduled", label: "To send" },
            { value: "completed", label: "Paid" },
          ]}
        />
        <ExportMenu path="/admin/payouts" filters={filters} name="payouts" />
      </FilterBar>
      <ListCard
        caption="All payouts"
        query={query}
        rows={query.data?.items}
        columns={columns}
        rowKey={(payout) => payout.id}
        empty={filtered ? "No payouts match." : "No payouts yet."}
        footer={
          query.data && (
            <Pager
              total={query.data.total}
              trail={trail}
              nextCursor={query.data.nextCursor ?? undefined}
              onChange={(next) =>
                navigate({ search: { ...search, trail: next }, resetScroll: false })
              }
            />
          )
        }
      />
    </section>
  );
}
