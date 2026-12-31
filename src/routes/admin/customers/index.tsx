import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { type Customer, customersQuery } from "@/api/customers";
import { FilterBar } from "@/components/filters/filter-bar";
import { FilterSelect } from "@/components/filters/filter-select";
import { SearchField } from "@/components/filters/search-field";
import { Page } from "@/components/layout/page";
import type { Column } from "@/components/lists/data-table";
import { ListCard } from "@/components/lists/list-card";
import { Pager } from "@/components/lists/pager";
import { rowLink } from "@/components/lists/row-link";
import { CustomerStatusChip } from "@/features/customers/customer";
import { formatDate } from "@/lib/dates";
import { listSearch } from "@/lib/list-search";
import { opening } from "@/lib/opening";
import { formatPhone } from "@/lib/phone";

const pageSearch = z.object({
  ...listSearch,
  status: z.enum(["active", "suspended", "blocked"]).optional().catch(undefined),
});

const pageQuery = ({ trail, ...filters }: z.infer<typeof pageSearch>) =>
  customersQuery({ ...filters, cursor: trail?.at(-1) });

export const Route = createFileRoute("/admin/customers/")({
  validateSearch: pageSearch,
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("customers", cause)) return;
    queryClient.prefetchQuery(pageQuery(search));
  },
  component: CustomersPage,
});

const columns: Column<Customer>[] = [
  {
    header: "Customer",
    cell: (customer) => (
      <span>
        <Link
          to="/admin/customers/$customerId"
          params={{ customerId: customer.id }}
          className={rowLink}
        >
          {customer.name}
        </Link>
        <span className="block text-muted-foreground text-xs">{formatPhone(customer.phone)}</span>
      </span>
    ),
  },
  { header: "Joined", cell: (customer) => formatDate(customer.createdAt) },
  { header: "Status", cell: (customer) => <CustomerStatusChip status={customer.status} /> },
  { header: "Bookings", numeric: true, cell: (customer) => customer.bookings },
];

function CustomersPage() {
  const search = Route.useSearch();
  const { trail = [], ...filters } = search;
  const navigate = Route.useNavigate();
  const filtered = Boolean(filters.search || filters.status);
  const query = useQuery({
    ...pageQuery(search),
    placeholderData: keepPreviousData,
  });
  const filter = (change: Partial<typeof filters>) =>
    navigate({ search: { ...filters, ...change }, replace: true });

  return (
    <Page title="Customers" description="Everyone with an account in the app.">
      <FilterBar onClear={filtered ? () => navigate({ search: {} }) : undefined}>
        <SearchField
          label="Name, phone or email"
          value={filters.search ?? ""}
          onChange={(search) => filter({ search: search || undefined })}
        />
        <FilterSelect
          label="Status"
          all="Any status"
          value={filters.status}
          onChange={(status) => filter({ status })}
          options={[
            { value: "active", label: "Active" },
            { value: "suspended", label: "Paused" },
            { value: "blocked", label: "Blocked" },
          ]}
        />
      </FilterBar>
      <ListCard
        caption="Customers"
        query={query}
        rows={query.data?.items}
        columns={columns}
        rowKey={(customer) => customer.id}
        empty={filtered ? "No customers match." : "No customers yet."}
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
