import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { z } from "zod";
import { allCompaniesQuery } from "@/api/companies";
import { type Trip, tripsQuery } from "@/api/trips";
import { CompanyFilter } from "@/components/filters/company-filter";
import { FilterBar } from "@/components/filters/filter-bar";
import { FilterSelect } from "@/components/filters/filter-select";
import { Page } from "@/components/layout/page";
import type { Column } from "@/components/lists/data-table";
import { ListCard } from "@/components/lists/list-card";
import { Pager } from "@/components/lists/pager";
import { rowLink } from "@/components/lists/row-link";
import { Input } from "@/components/ui/input";
import { lateness, routeName, TripStatus, tripProblems } from "@/features/trips/trip";
import { formatDate, today } from "@/lib/dates";
import { listSearch } from "@/lib/list-search";
import { opening } from "@/lib/opening";

const pageSearch = z.object({
  trail: listSearch.trail,
  company: z.string().optional().catch(undefined),
  day: z.iso.date().optional().catch(undefined),
  status: z
    .enum(["scheduled", "in_progress", "completed", "cancelled"])
    .optional()
    .catch(undefined),
  attention: z.literal(true).optional().catch(undefined),
});

const pageQuery = ({ trail, company, day, status, attention }: z.infer<typeof pageSearch>) =>
  tripsQuery({
    companyId: company,
    // Without a day, start from today: finished trips are rarely what people came for.
    from: day ?? (status === "completed" || status === "cancelled" ? undefined : today()),
    to: day,
    status,
    needsAttention: attention,
    cursor: trail?.at(-1),
  });

export const Route = createFileRoute("/admin/trips/")({
  validateSearch: pageSearch,
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("trips", cause)) return;
    queryClient.prefetchQuery(pageQuery(search));
    queryClient.prefetchQuery(allCompaniesQuery);
  },
  component: TripsPage,
});

const columns: Column<Trip>[] = [
  {
    header: "Trip",
    cell: (trip) => (
      <span>
        <Link to="/admin/trips/$tripId" params={{ tripId: trip.id }} className={rowLink}>
          {routeName(trip.route)}
        </Link>
        <span className="block text-muted-foreground text-xs">{trip.company.name}</span>
      </span>
    ),
  },
  {
    header: "Leaves",
    cell: (trip) => (
      <span>
        {formatDate(trip.departsAt, "time")}
        {trip.delay && (
          <span className="block text-primary-text text-xs">{lateness(trip.delay.minutes)}</span>
        )}
      </span>
    ),
  },
  {
    header: "Seats sold",
    cell: (trip) => (trip.capacity ? `${trip.sold} of ${trip.capacity}` : trip.sold),
  },
  {
    header: "Status",
    cell: (trip) => {
      const [problem] = tripProblems(trip);
      return (
        <span className="inline-flex flex-wrap items-center gap-2 max-sm:justify-end">
          <TripStatus status={trip.status} />
          {problem && (
            <span className="inline-flex items-center gap-1 text-primary-text text-xs">
              <TriangleAlert aria-hidden className="size-3.5" /> {problem}
            </span>
          )}
        </span>
      );
    },
  },
];

function TripsPage() {
  const search = Route.useSearch();
  const { trail = [], company, day, status, attention } = search;
  const navigate = Route.useNavigate();
  const filters = { company, day, status, attention };
  const filtered = Object.values(filters).some(Boolean);
  const query = useQuery({
    ...pageQuery(search),
    placeholderData: keepPreviousData,
  });
  const filter = (change: Partial<typeof filters>) =>
    navigate({ search: { ...filters, ...change }, replace: true });

  return (
    <Page title="Trips" description="Today's trips and everything after. Pick a day to look back.">
      <FilterBar onClear={filtered ? () => navigate({ search: {} }) : undefined}>
        <Input
          type="date"
          aria-label="Day"
          className="w-auto bg-card font-medium"
          value={day ?? ""}
          onChange={(event) => filter({ day: event.target.value || undefined })}
        />
        <CompanyFilter value={company} onChange={(next) => filter({ company: next })} />
        <FilterSelect
          label="Status"
          all="Any status"
          value={attention ? "attention" : status}
          onChange={(next) =>
            next === "attention"
              ? filter({ attention: true, status: undefined })
              : filter({ attention: undefined, status: next })
          }
          options={[
            { value: "attention", label: "Needs a look" },
            { value: "scheduled", label: "Upcoming" },
            { value: "in_progress", label: "On the road" },
            { value: "completed", label: "Arrived" },
            { value: "cancelled", label: "Cancelled" },
          ]}
        />
      </FilterBar>
      <ListCard
        caption="Trips"
        query={query}
        rows={query.data?.items}
        columns={columns}
        rowKey={(trip) => trip.id}
        empty={filtered ? "No trips match." : "No trips yet."}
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
