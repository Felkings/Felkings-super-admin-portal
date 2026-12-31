import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { allCompaniesQuery } from "@/api/companies";
import { type CrewMember, crewQuery, suspendCrew } from "@/api/fleet";
import { FilterSelect } from "@/components/filters/filter-select";
import { Page } from "@/components/layout/page";
import type { Column } from "@/components/lists/data-table";
import { Papers } from "@/features/fleet/documents";
import { FleetList } from "@/features/fleet/fleet-list";
import { fleetSearch } from "@/features/fleet/search";
import { opening } from "@/lib/opening";
import { formatPhone } from "@/lib/phone";

const pageSearch = z.object({
  ...fleetSearch,
  role: z.enum(["driver", "staff"]).optional().catch(undefined),
});

const pageQuery = ({ trail, company, ...rest }: z.infer<typeof pageSearch>) =>
  crewQuery({ ...rest, companyId: company, cursor: trail?.at(-1) });

export const Route = createFileRoute("/admin/crew")({
  validateSearch: pageSearch,
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("crew", cause)) return;
    queryClient.prefetchQuery(pageQuery(search));
    queryClient.prefetchQuery(allCompaniesQuery);
  },
  component: CrewPage,
});

const columns: Column<CrewMember>[] = [
  {
    header: "Name",
    cell: (member) => (
      <span>
        <span className="block font-medium">{member.name}</span>
        <span className="block text-muted-foreground text-xs">{member.company.name}</span>
      </span>
    ),
  },
  {
    header: "Job",
    cell: (member) => (member.role === "driver" ? "Driver" : "Boarding staff"),
  },
  { header: "Phone", cell: (member) => formatPhone(member.phone) },
  {
    header: "Papers",
    cell: (member) => (
      <Papers
        documents={member.documents}
        needed={member.role === "driver" ? ["licence", "id"] : ["id"]}
      />
    ),
  },
];

function CrewPage() {
  const search = Route.useSearch();
  const { trail = [], ...filters } = search;
  const navigate = Route.useNavigate();
  const query = useQuery({
    ...pageQuery(search),
    placeholderData: keepPreviousData,
  });
  return (
    <Page
      title="Drivers and staff"
      description="Everyone who drives or checks tickets, at every company."
    >
      <FleetList
        caption="Drivers and staff"
        searchLabel="Search by name or phone"
        filters={filters}
        trail={trail}
        onChange={(search, replace) => navigate({ search, replace })}
        query={query}
        columns={columns}
        name={(member) => member.name}
        consequence="They lose access to the driver's side of the app right now, and the company can't undo it."
        suspend={suspendCrew}
        refresh="crew"
      >
        <FilterSelect
          label="Job"
          all="Any job"
          value={filters.role}
          onChange={(role) => navigate({ search: { ...filters, role }, replace: true })}
          options={[
            { value: "driver", label: "Drivers" },
            { value: "staff", label: "Boarding staff" },
          ]}
        />
      </FleetList>
    </Page>
  );
}
