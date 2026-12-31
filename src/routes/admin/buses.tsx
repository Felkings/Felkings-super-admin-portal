import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { allCompaniesQuery } from "@/api/companies";
import { type Bus, busesQuery, suspendBus } from "@/api/fleet";
import { Page } from "@/components/layout/page";
import type { Column } from "@/components/lists/data-table";
import { Papers } from "@/features/fleet/documents";
import { FleetList } from "@/features/fleet/fleet-list";
import { fleetSearch } from "@/features/fleet/search";
import { opening } from "@/lib/opening";

const pageSearch = z.object(fleetSearch);

const pageQuery = ({ trail, company, ...rest }: z.infer<typeof pageSearch>) =>
  busesQuery({ ...rest, companyId: company, cursor: trail?.at(-1) });

export const Route = createFileRoute("/admin/buses")({
  validateSearch: pageSearch,
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("buses", cause)) return;
    queryClient.prefetchQuery(pageQuery(search));
    queryClient.prefetchQuery(allCompaniesQuery);
  },
  component: BusesPage,
});

/** "VIP, 36 seats", or "Yutong ZK6122 2021" when that's all the server knows. */
function busKind({ busType, capacity, make, model, year }: Bus) {
  const kind = busType || [make, model, year].filter(Boolean).join(" ");
  return [kind, capacity && `${capacity} seats`].filter(Boolean).join(", ") || "Not known";
}

const columns: Column<Bus>[] = [
  {
    header: "Bus",
    cell: (bus) => (
      <span>
        <span className="block font-medium">{bus.registrationNumber}</span>
        <span className="block text-muted-foreground text-xs">{bus.company.name}</span>
      </span>
    ),
  },
  { header: "Type", cell: busKind },
  {
    header: "Papers",
    cell: (bus) => <Papers documents={bus.documents} needed={["insurance", "roadworthy"]} />,
  },
];

function BusesPage() {
  const search = Route.useSearch();
  const { trail = [], ...filters } = search;
  const navigate = Route.useNavigate();
  const query = useQuery({
    ...pageQuery(search),
    placeholderData: keepPreviousData,
  });
  return (
    <Page title="Buses" description="Every company's buses, and whether their papers are in order.">
      <FleetList
        caption="Buses"
        searchLabel="Search by number plate"
        filters={filters}
        trail={trail}
        onChange={(search, replace) => navigate({ search, replace })}
        query={query}
        columns={columns}
        name={(bus) => bus.registrationNumber}
        consequence="The company can't put it on new trips, and gets a warning on trips it's already on."
        suspend={suspendBus}
        refresh="buses"
      />
    </Page>
  );
}
