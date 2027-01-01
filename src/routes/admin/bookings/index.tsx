import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { type Booking, bookingStatus, bookingsQuery } from "@/api/bookings";
import { allCompaniesQuery } from "@/api/companies";
import { CompanyFilter } from "@/components/filters/company-filter";
import { FilterBar } from "@/components/filters/filter-bar";
import { FilterSelect } from "@/components/filters/filter-select";
import { Page } from "@/components/layout/page";
import type { Column } from "@/components/lists/data-table";
import { ListCard } from "@/components/lists/list-card";
import { Pager } from "@/components/lists/pager";
import { rowLink } from "@/components/lists/row-link";
import { BookingStatus } from "@/components/status/booking-status";
import { refundWords } from "@/features/bookings/words";
import { routeName } from "@/features/trips/trip";
import { formatDate } from "@/lib/dates";
import { listSearch } from "@/lib/list-search";
import { formatMoney } from "@/lib/money";
import { opening } from "@/lib/opening";

const pageSearch = z.object({
  ...listSearch,
  company: z.string().optional().catch(undefined),
  status: bookingStatus.optional().catch(undefined),
  /** Only this trip's bookings. */
  trip: z.string().optional().catch(undefined),
});

const pageQuery = ({ trail, search, status, company, trip }: z.infer<typeof pageSearch>) =>
  bookingsQuery({ search, status, companyId: company, tripId: trip, cursor: trail?.at(-1) });

export const Route = createFileRoute("/admin/bookings/")({
  validateSearch: pageSearch,
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("bookings", cause)) return;
    queryClient.prefetchQuery(pageQuery(search));
    queryClient.prefetchQuery(allCompaniesQuery);
  },
  component: BookingsPage,
});

const columns: Column<Booking>[] = [
  {
    header: "Customer",
    cell: (row) => (
      <span>
        <Link to="/admin/bookings/$bookingId" params={{ bookingId: row.id }} className={rowLink}>
          {row.customer.name}
        </Link>
        <span className="block text-muted-foreground text-xs">{row.reference}</span>
      </span>
    ),
  },
  {
    header: "Trip",
    cell: ({ trip, company }) => (
      <span>
        {routeName(trip.route)}
        <span className="block text-muted-foreground text-xs">{company.name}</span>
      </span>
    ),
  },
  { header: "Leaves", cell: (row) => formatDate(row.trip.departsAt, "time") },
  {
    header: "Status",
    cell: (row) => (
      <span>
        <BookingStatus status={row.status} />
        {refundWords[row.refundStatus] && (
          <span className="mt-1 block text-muted-foreground text-xs">
            {refundWords[row.refundStatus]}
          </span>
        )}
      </span>
    ),
  },
];
const price: Column<Booking> = {
  header: "Price",
  numeric: true,
  cell: ({ total }) => total && formatMoney(total),
};

function BookingsPage() {
  const search = Route.useSearch();
  const { trail = [], ...filters } = search;
  const navigate = Route.useNavigate();
  const filtered = Object.values(filters).some(Boolean);
  const query = useQuery({
    ...pageQuery(search),
    placeholderData: keepPreviousData,
  });
  const rows = query.data?.items;
  const filter = (change: Partial<typeof filters>) =>
    navigate({ search: { ...filters, ...change }, replace: true });

  return (
    <Page
      title="Bookings"
      description={
        filters.trip && rows?.[0]
          ? `Only ${routeName(rows[0].trip.route)}, ${formatDate(rows[0].trip.departsAt, "time")}.`
          : "Find a customer's booking and help them with it."
      }
    >
      <FilterBar onClear={filtered ? () => navigate({ search: {} }) : undefined}>
        <CompanyFilter value={filters.company} onChange={(company) => filter({ company })} />
        <FilterSelect
          label="Status"
          all="Any status"
          value={filters.status}
          onChange={(status) => filter({ status })}
          options={[
            { value: "pending_payment", label: "Not paid yet" },
            { value: "confirmed", label: "Confirmed" },
            { value: "completed", label: "Completed" },
            { value: "missed", label: "Missed" },
            { value: "cancelled", label: "Cancelled" },
          ]}
        />
      </FilterBar>
      <ListCard
        caption="Bookings"
        query={query}
        rows={rows}
        columns={rows?.some((row) => row.total) ? [...columns, price] : columns}
        rowKey={(row) => row.id}
        empty={
          filtered ? "No bookings match. Check the reference or phone number." : "No bookings yet."
        }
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
