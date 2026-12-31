import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CircleCheck, EyeOff, MapPin, Plus } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { type Station, stationsQuery, updateStation } from "@/api/stations";
import { type Confirmation, ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { SearchField } from "@/components/filters/search-field";
import { Segmented } from "@/components/forms/segmented";
import { Page } from "@/components/layout/page";
import type { Column } from "@/components/lists/data-table";
import { ListCard } from "@/components/lists/list-card";
import { RowMenu } from "@/components/lists/row-menu";
import { Chip } from "@/components/status/chip";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { mapLink, placed } from "@/features/stations/coordinates";
import { StationDialog } from "@/features/stations/station-dialog";
import { listSearch } from "@/lib/list-search";
import { opening } from "@/lib/opening";

const pageSearch = z.object({
  search: listSearch.search,
  status: z.enum(["active", "inactive"]).optional().catch(undefined),
});

const pageQuery = (filters: z.infer<typeof pageSearch>) => stationsQuery(filters);

export const Route = createFileRoute("/admin/stations")({
  validateSearch: pageSearch,
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("stations", cause)) return;
    queryClient.prefetchQuery(pageQuery(search));
  },
  component: StationsPage,
});

function hideOrShow(station: Station): Confirmation {
  const place = `${station.city}, ${station.name}`;
  return station.status === "active"
    ? {
        title: `Hide ${place}?`,
        text: "Customers won't find it in search, and companies can't use it for new routes.",
        submitLabel: "Hide station",
        destructive: true,
        run: () => updateStation(station.id, { status: "inactive" }),
        done: `${place} is hidden.`,
      }
    : {
        title: `Show ${place} again?`,
        text: "Customers can find it in search, and companies can use it for routes.",
        submitLabel: "Show station",
        run: () => updateStation(station.id, { status: "active" }),
        done: `${place} is back in search.`,
      };
}

function StationsPage() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const query = useQuery({ ...pageQuery(filters), placeholderData: keepPreviousData });
  const [editing, setEditing] = useState<Station | "new">();
  const [confirmation, setConfirmation] = useState<Confirmation>();

  const columns: Column<Station>[] = [
    { header: "City", cell: (station) => <span className="font-medium">{station.city}</span> },
    { header: "Station", cell: (station) => station.name },
    {
      header: "Map",
      cell: (station) =>
        placed(station) ? (
          <a
            href={mapLink(station)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-sm text-primary-text outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            <MapPin aria-hidden className="size-4" />
            {station.latitude.toFixed(4)}, {station.longitude.toFixed(4)}
          </a>
        ) : (
          <span className="text-muted-foreground">Not set</span>
        ),
    },
    {
      header: "Status",
      cell: (station) =>
        station.status === "active" ? (
          <Chip icon={CircleCheck} label="In search" />
        ) : (
          <Chip icon={EyeOff} label="Hidden" />
        ),
    },
    { header: "Routes", numeric: true, cell: (station) => station.routes ?? "–" },
    {
      header: "Actions",
      hideHeader: true,
      numeric: true,
      cell: (station) => (
        <RowMenu label={`Actions for ${station.city}, ${station.name}`}>
          <DropdownMenuItem onSelect={() => setEditing(station)}>Edit</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setConfirmation(hideOrShow(station))}>
            {station.status === "active" ? "Hide" : "Show again"}
          </DropdownMenuItem>
        </RowMenu>
      ),
    },
  ];

  return (
    <Page
      title="Locations"
      description="The cities and stations customers search and companies build routes from."
      actions={
        <Button onClick={() => setEditing("new")}>
          <Plus /> Add station
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchField
          label="Search by city or station"
          value={filters.search ?? ""}
          onChange={(search) =>
            navigate({ search: { ...filters, search: search || undefined }, replace: true })
          }
        />
        <Segmented
          label="Status"
          value={filters.status ?? "all"}
          onChange={(next) =>
            navigate({
              search: { ...filters, status: next === "all" ? undefined : next },
              replace: true,
            })
          }
          options={[
            { value: "all", label: "All" },
            { value: "active", label: "In search" },
            { value: "inactive", label: "Hidden" },
          ]}
        />
      </div>
      <ListCard
        caption="Stations"
        query={query}
        rows={query.data}
        columns={columns}
        rowKey={(station) => station.id}
        empty={
          filters.search || filters.status
            ? "No stations match."
            : "No stations yet. Add the first one so companies can create routes."
        }
      />
      {editing && (
        <StationDialog
          station={editing === "new" ? undefined : editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {confirmation && (
        <ConfirmDialog
          confirmation={confirmation}
          refresh={["stations"]}
          onClose={() => setConfirmation(undefined)}
        />
      )}
    </Page>
  );
}
