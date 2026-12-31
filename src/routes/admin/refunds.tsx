import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { allCompaniesQuery } from "@/api/companies";
import { decideRefund, type Refund, refundsQuery } from "@/api/finance";
import { settingsQuery } from "@/api/settings";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { ReasonDialog } from "@/components/dialogs/reason-dialog";
import { CompanyFilter, useCompanyName } from "@/components/filters/company-filter";
import { DateRange } from "@/components/filters/date-range";
import { FilterBar } from "@/components/filters/filter-bar";
import { FilterSelect } from "@/components/filters/filter-select";
import { Page } from "@/components/layout/page";
import type { Column } from "@/components/lists/data-table";
import { ExportMenu } from "@/components/lists/export-menu";
import { ListCard } from "@/components/lists/list-card";
import { Pager } from "@/components/lists/pager";
import { textLink } from "@/components/lists/row-link";
import { Chip } from "@/components/status/chip";
import { Button } from "@/components/ui/button";
import { canRetry, refundReason, refundStatuses } from "@/features/money/words";
import { formatDate } from "@/lib/dates";
import { useIdempotencyKey } from "@/lib/idempotency";
import { listSearch } from "@/lib/list-search";
import { formatMoney } from "@/lib/money";
import { opening } from "@/lib/opening";

const pageSearch = z.object({
  trail: listSearch.trail,
  company: z.string().optional().catch(undefined),
  status: z.enum(["requested", "processing", "refunded", "rejected"]).optional().catch(undefined),
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
});

const pageQuery = ({ trail, company, ...rest }: z.infer<typeof pageSearch>) =>
  refundsQuery({ ...rest, companyId: company, cursor: trail?.at(-1) });

export const Route = createFileRoute("/admin/refunds")({
  validateSearch: pageSearch,
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("refunds", cause)) return;
    queryClient.prefetchQuery(pageQuery(search));
    queryClient.prefetchQuery(allCompaniesQuery);
    queryClient.prefetchQuery(settingsQuery);
  },
  component: RefundsPage,
});

type Decision = { refund: Refund; decision: "approve" | "reject" | "retry" };

function RefundsPage() {
  const search = Route.useSearch();
  const { trail = [], ...filters } = search;
  const navigate = Route.useNavigate();
  const companyName = useCompanyName();
  const { company, ...rest } = filters;
  const params = { ...rest, companyId: company };
  const query = useQuery({
    ...pageQuery(search),
    placeholderData: keepPreviousData,
  });
  // Approving is only for people here when the platform's settings say so.
  const approval = useQuery(settingsQuery).data?.refundApproval;
  const [open, setOpen] = useState<Decision>();
  const [resent, setResent] = useState<string[]>([]);
  const filtered = Object.values(filters).some(Boolean);
  const filter = (change: Partial<typeof filters>) =>
    navigate({ search: { ...filters, ...change }, replace: true });

  const columns: Column<Refund>[] = [
    {
      header: "Booking",
      cell: (refund) => (
        <span>
          <Link
            to="/admin/bookings/$bookingId"
            params={{ bookingId: refund.bookingId }}
            className={textLink}
          >
            {refund.reference}
          </Link>
          <span className="block text-muted-foreground text-xs">
            {companyName(refund.companyId)}
          </span>
        </span>
      ),
    },
    {
      header: "Why",
      cell: (refund) => (
        <span>
          {refundReason(refund.reason)}
          {refund.approvedBy && (
            <span className="block text-muted-foreground text-xs">
              Approved by {refund.approvedBy}
            </span>
          )}
        </span>
      ),
    },
    { header: "Date", cell: (refund) => formatDate(refund.createdAt, "time") },
    { header: "Status", cell: (refund) => <Chip {...refundStatuses[refund.status]} /> },
    {
      header: "Amount",
      numeric: true,
      cell: (refund) => <span className="font-medium">{formatMoney(refund.amount)}</span>,
    },
    {
      header: "What you can do",
      numeric: true,
      cell: (refund) => {
        if (refund.status === "requested" && approval === "platform") {
          return (
            <span className="inline-flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setOpen({ refund, decision: "reject" })}
              >
                Refuse
              </Button>
              <Button size="sm" onClick={() => setOpen({ refund, decision: "approve" })}>
                Approve
              </Button>
            </span>
          );
        }
        if (resent.includes(refund.id)) return "Sent again";
        return canRetry(refund) ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setOpen({ refund, decision: "retry" })}
          >
            Send again
          </Button>
        ) : (
          <span className="text-muted-foreground">Nothing to do</span>
        );
      },
    },
  ];

  return (
    <Page
      title="Refunds"
      description={
        approval === "automatic"
          ? "Refunds go out by themselves, by each company's rules. Send one again if it's stuck."
          : "Money going back to customers."
      }
      actions={<ExportMenu path="/admin/refunds" filters={params} name="refunds" />}
    >
      <FilterBar onClear={filtered ? () => navigate({ search: {} }) : undefined}>
        <CompanyFilter value={company} onChange={(next) => filter({ company: next })} />
        <FilterSelect
          label="Status"
          all="Any status"
          value={filters.status}
          onChange={(status) => filter({ status })}
          options={(Object.keys(refundStatuses) as Refund["status"][]).map((value) => ({
            value,
            label: refundStatuses[value].label,
          }))}
        />
        <DateRange from={filters.from} to={filters.to} onChange={filter} />
      </FilterBar>
      <ListCard
        caption="Refunds"
        query={query}
        rows={query.data?.items}
        columns={columns}
        rowKey={(refund) => refund.id}
        empty={filtered ? "No refunds match." : "No refunds yet."}
        footer={
          query.data && (
            <Pager
              total={query.data.total}
              trail={trail}
              nextCursor={query.data.nextCursor ?? undefined}
              onChange={(next) => navigate({ search: { ...filters, trail: next } })}
            />
          )
        }
      />
      {open && (
        <DecisionDialog
          {...open}
          onDone={() => open.decision === "retry" && setResent((ids) => [...ids, open.refund.id])}
          onClose={() => setOpen(undefined)}
        />
      )}
    </Page>
  );
}

function DecisionDialog({
  refund,
  decision,
  onDone,
  onClose,
}: Decision & { onDone: () => void; onClose: () => void }) {
  const keyFor = useIdempotencyKey();
  const amount = formatMoney(refund.amount);
  const run = async (note = "") => {
    const body = { decision, note };
    await decideRefund(refund.id, body, keyFor(body));
    onDone();
  };

  if (decision === "reject") {
    return (
      <ReasonDialog
        title={`Refuse the refund of ${amount}?`}
        text={`For booking ${refund.reference}.`}
        submitLabel="Refuse refund"
        hint="The customer sees this."
        run={run}
        done="The refund was refused."
        refresh={["refunds"]}
        onClose={onClose}
      />
    );
  }
  return (
    <ConfirmDialog
      confirmation={
        decision === "retry"
          ? {
              title: `Send ${amount} again?`,
              text: `For booking ${refund.reference}. We check with Paystack first, so the customer can't be paid twice.`,
              submitLabel: "Send again",
              run,
              done: "The refund was sent again.",
            }
          : {
              title: `Approve the refund of ${amount}?`,
              text: `The money goes back to the customer of booking ${refund.reference}.`,
              submitLabel: "Approve refund",
              run,
              done: "The refund is on its way.",
            }
      }
      refresh={["refunds"]}
      onClose={onClose}
    />
  );
}
