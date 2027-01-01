import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { allCompaniesQuery } from "@/api/companies";
import { type Transaction, transactionsQuery } from "@/api/finance";
import { CompanyFilter, useCompanyName } from "@/components/filters/company-filter";
import { DateRange } from "@/components/filters/date-range";
import { FilterBar } from "@/components/filters/filter-bar";
import { FilterSelect } from "@/components/filters/filter-select";
import { SearchField } from "@/components/filters/search-field";
import { Page } from "@/components/layout/page";
import type { Column } from "@/components/lists/data-table";
import { ExportMenu } from "@/components/lists/export-menu";
import { ListCard } from "@/components/lists/list-card";
import { Pager } from "@/components/lists/pager";
import { textLink } from "@/components/lists/row-link";
import { Chip } from "@/components/status/chip";
import { paymentMethod } from "@/features/bookings/words";
import { paymentStatuses } from "@/features/money/words";
import { formatDate } from "@/lib/dates";
import { listSearch } from "@/lib/list-search";
import { formatMoney } from "@/lib/money";
import { opening } from "@/lib/opening";

const methods = ["mtn_momo", "telecel_cash", "at_money", "card"] as const;

const pageSearch = z.object({
  ...listSearch,
  company: z.string().optional().catch(undefined),
  status: z.enum(["success", "pending", "failed"]).optional().catch(undefined),
  method: z.enum(methods).optional().catch(undefined),
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
});

const pageQuery = ({ trail, company, ...rest }: z.infer<typeof pageSearch>) =>
  transactionsQuery({ ...rest, companyId: company, cursor: trail?.at(-1) });

export const Route = createFileRoute("/admin/transactions")({
  validateSearch: pageSearch,
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("transactions", cause)) return;
    queryClient.prefetchQuery(pageQuery(search));
    queryClient.prefetchQuery(allCompaniesQuery);
  },
  component: PaymentsPage,
});

function PaymentsPage() {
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
  const filtered = Object.values(filters).some(Boolean);
  const filter = (change: Partial<typeof filters>) =>
    navigate({ search: { ...filters, ...change }, replace: true });

  const columns: Column<Transaction>[] = [
    {
      header: "Customer",
      cell: (payment) => (
        <span>
          <span className="block font-medium">{payment.customer.name}</span>
          <span className="block text-muted-foreground text-xs">{payment.reference}</span>
        </span>
      ),
    },
    {
      header: "Booking",
      cell: ({ bookings }) =>
        bookings.length ? (
          <span className="grid gap-1">
            {bookings.map((booking) => (
              <Link
                key={booking.id}
                to="/admin/bookings/$bookingId"
                params={{ bookingId: booking.id }}
                className={textLink}
              >
                {companyName(booking.companyId)}
              </Link>
            ))}
          </span>
        ) : (
          <span className="text-muted-foreground">None</span>
        ),
    },
    {
      header: "Paid with",
      cell: (payment) => (
        <span>
          {payment.method ? paymentMethod(payment.method) : "Not paid yet"}
          <span className="block text-muted-foreground text-xs">
            {formatDate(payment.createdAt, "time")}
          </span>
        </span>
      ),
    },
    { header: "Status", cell: (payment) => <Chip {...paymentStatuses[payment.status]} /> },
    {
      header: "Amount",
      numeric: true,
      cell: ({ amount, paystackFee }) => (
        <span>
          <span className="block font-medium">{formatMoney(amount)}</span>
          {paystackFee && (
            <span className="block text-muted-foreground text-xs">
              {formatMoney(paystackFee)} to Paystack
            </span>
          )}
        </span>
      ),
    },
  ];

  return (
    <Page
      title="Payments"
      description="Every payment customers made, from Paystack's records."
      actions={<ExportMenu path="/admin/transactions" filters={params} name="payments" />}
    >
      <FilterBar onClear={filtered ? () => navigate({ search: {} }) : undefined}>
        <SearchField
          label="Payment or booking reference"
          value={filters.search ?? ""}
          onChange={(search) => filter({ search: search || undefined })}
        />
        <CompanyFilter value={company} onChange={(next) => filter({ company: next })} />
        <FilterSelect
          label="Paid with"
          all="Any method"
          value={filters.method}
          onChange={(method) => filter({ method })}
          options={methods.map((value) => ({ value, label: paymentMethod(value) }))}
        />
        <FilterSelect
          label="Status"
          all="Any status"
          value={filters.status}
          onChange={(status) => filter({ status })}
          options={[
            { value: "success", label: "Paid" },
            { value: "pending", label: "Waiting" },
            { value: "failed", label: "Failed" },
          ]}
        />
        <DateRange from={filters.from} to={filters.to} onChange={filter} />
      </FilterBar>
      <ListCard
        caption="Payments"
        query={query}
        rows={query.data?.items}
        columns={columns}
        rowKey={(payment) => payment.id}
        empty={filtered ? "No payments match." : "No payments yet."}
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
    </Page>
  );
}
