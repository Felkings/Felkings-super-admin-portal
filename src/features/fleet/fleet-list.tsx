import { CircleCheck, CirclePause, CircleX } from "lucide-react";
import { type ReactNode, useState } from "react";
import { z } from "zod";
import type { FleetStatus, Suspension } from "@/api/fleet";
import { can, useSession } from "@/auth";
import { type Confirmation, ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { ReasonDialog } from "@/components/dialogs/reason-dialog";
import { CompanyFilter } from "@/components/filters/company-filter";
import { FilterBar } from "@/components/filters/filter-bar";
import { FilterSelect } from "@/components/filters/filter-select";
import { SearchField } from "@/components/filters/search-field";
import type { Column } from "@/components/lists/data-table";
import { ListCard } from "@/components/lists/list-card";
import { Pager } from "@/components/lists/pager";
import { RowMenu } from "@/components/lists/row-menu";
import { Chip } from "@/components/status/chip";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { listSearch } from "@/lib/list-search";
import { paperFilters } from "./documents";

export const fleetSearch = {
  ...listSearch,
  company: z.string().optional().catch(undefined),
  status: z.enum(["active", "inactive", "suspended"]).optional().catch(undefined),
  documents: z.enum(["valid", "expiring", "expired", "missing"]).optional().catch(undefined),
};
type Filters = Omit<z.infer<z.ZodObject<typeof fleetSearch>>, "trail">;

const statuses = {
  active: { label: "Active", icon: CircleCheck },
  inactive: { label: "Not in use", icon: CirclePause },
  suspended: { label: "Suspended", icon: CircleX, tone: "stopped" },
} as const;

interface Item {
  id: string;
  company: { name: string };
  status: FleetStatus;
  statusReason?: string | null;
}

interface FleetListProps<Row extends Item, Search extends Filters> {
  caption: string;
  searchLabel: string;
  filters: Search;
  trail: string[];
  onChange: (search: Search & { trail?: string[] }, replace: boolean) => void;
  query: {
    data?: { items: Row[]; total: number; nextCursor?: string | null };
    error: unknown;
    refetch: () => unknown;
    isPlaceholderData: boolean;
  };
  columns: Column<Row>[];
  name: (row: Row) => string;
  /** What suspending does, for this kind of thing. */
  consequence: string;
  suspend: (id: string, body: Suspension) => Promise<unknown>;
  refresh: string;
  children?: ReactNode;
}

/** Buses, and drivers and staff: the same list with the same actions. */
export function FleetList<Row extends Item, Search extends Filters>({
  caption,
  searchLabel,
  filters,
  trail,
  onChange,
  query,
  columns,
  name,
  consequence,
  suspend,
  refresh,
  children,
}: FleetListProps<Row, Search>) {
  const canSuspend = can(useSession(), "buses.suspend");
  const [suspending, setSuspending] = useState<Row>();
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const filtered = Object.values(filters).some(Boolean);
  const filter = (change: Filters) => onChange({ ...filters, ...change }, true);

  const all: Column<Row>[] = [
    ...columns,
    {
      header: "Status",
      cell: (row) => (
        <span>
          <Chip {...statuses[row.status]} />
          {row.statusReason && (
            <span className="mt-1 block max-w-56 whitespace-normal text-muted-foreground text-xs">
              {row.statusReason}
            </span>
          )}
        </span>
      ),
    },
    ...(canSuspend
      ? [
          {
            header: "Actions",
            hideHeader: true,
            numeric: true,
            cell: (row: Row) =>
              row.status !== "inactive" && (
                <RowMenu label={`Actions for ${name(row)}`}>
                  {row.status === "suspended" ? (
                    <DropdownMenuItem
                      onSelect={() =>
                        setConfirmation({
                          title: `Lift the suspension of ${name(row)}?`,
                          text: `${row.company.name} can use it for trips again.`,
                          submitLabel: "Lift suspension",
                          run: () => suspend(row.id, { suspended: false }),
                          done: `${name(row)} is active again.`,
                        })
                      }
                    >
                      Lift suspension
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem onSelect={() => setSuspending(row)}>Suspend</DropdownMenuItem>
                  )}
                </RowMenu>
              ),
          },
        ]
      : []),
  ];

  return (
    <>
      <FilterBar onClear={filtered ? () => onChange({} as Search, true) : undefined}>
        <SearchField
          label={searchLabel}
          value={filters.search ?? ""}
          onChange={(search) => filter({ search: search || undefined })}
        />
        <CompanyFilter value={filters.company} onChange={(company) => filter({ company })} />
        {children}
        <FilterSelect
          label="Papers"
          all="Any papers"
          value={filters.documents}
          onChange={(documents) => filter({ documents })}
          options={paperFilters}
        />
        <FilterSelect
          label="Status"
          all="Any status"
          value={filters.status}
          onChange={(status) => filter({ status })}
          options={(Object.keys(statuses) as FleetStatus[]).map((value) => ({
            value,
            label: statuses[value].label,
          }))}
        />
      </FilterBar>
      <ListCard
        caption={caption}
        query={query}
        rows={query.data?.items}
        columns={all}
        rowKey={(row) => row.id}
        empty={filtered ? "Nothing matches." : "Companies haven't added any yet."}
        footer={
          query.data && (
            <Pager
              total={query.data.total}
              trail={trail}
              nextCursor={query.data.nextCursor ?? undefined}
              onChange={(next) => onChange({ ...filters, trail: next }, false)}
            />
          )
        }
      />
      {suspending && (
        <ReasonDialog
          title={`Suspend ${name(suspending)}?`}
          text={consequence}
          submitLabel="Suspend"
          hint={`${suspending.company.name} sees this.`}
          run={(reason) => suspend(suspending.id, { suspended: true, reason })}
          done={`${name(suspending)} was suspended.`}
          refresh={[refresh]}
          onClose={() => setSuspending(undefined)}
        />
      )}
      {confirmation && (
        <ConfirmDialog
          confirmation={confirmation}
          refresh={[refresh]}
          onClose={() => setConfirmation(undefined)}
        />
      )}
    </>
  );
}
