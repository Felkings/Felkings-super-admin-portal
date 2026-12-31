import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { type Company, type CompanyFilters, companiesQuery } from "@/api/companies";
import type { Column } from "@/components/lists/data-table";
import { ListCard } from "@/components/lists/list-card";
import { Pager } from "@/components/lists/pager";
import { Chip } from "@/components/status/chip";
import { companyStatuses } from "./status";

const count = new Intl.NumberFormat("en-GH");

export function CompanyMark({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-lg bg-foreground font-semibold text-background text-xs uppercase"
    >
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0])
        .join("")}
    </span>
  );
}

const columns: Column<Company>[] = [
  {
    header: "Company",
    cell: (company) => (
      <span className="flex items-center gap-3">
        <CompanyMark name={company.name} />
        {/* The link covers the whole row. */}
        <Link
          to="/admin/companies/$companyId"
          params={{ companyId: company.id }}
          className="font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
        >
          {company.name}
        </Link>
      </span>
    ),
  },
  {
    header: "Owner",
    cell: ({ owner, email }) =>
      owner ? (
        <span>
          <span className="block">{owner.name}</span>
          <span className="block text-muted-foreground text-xs">{owner.email}</span>
        </span>
      ) : (
        email || "Not known"
      ),
  },
  { header: "Status", cell: ({ status }) => <Chip {...companyStatuses[status]} /> },
  {
    header: "Buses",
    numeric: true,
    cell: ({ counts }) => (counts ? count.format(counts.buses) : "–"),
  },
  {
    header: "Upcoming trips",
    numeric: true,
    cell: ({ counts }) => (counts ? count.format(counts.upcomingTrips) : "–"),
  },
];

interface CompanyListProps {
  filters: Omit<CompanyFilters, "cursor">;
  trail: string[];
  onTrail: (trail: string[]) => void;
  empty: ReactNode;
}

export function CompanyList({ filters, trail, onTrail, empty }: CompanyListProps) {
  const query = useQuery({
    ...companiesQuery({ ...filters, limit: 10, cursor: trail.at(-1) }),
    placeholderData: keepPreviousData,
  });
  return (
    <ListCard
      caption="Companies"
      query={query}
      rows={query.data?.items}
      columns={columns}
      rowKey={(company) => company.id}
      empty={empty}
      footer={
        query.data && (
          <Pager
            total={query.data.total}
            trail={trail}
            nextCursor={query.data.nextCursor ?? undefined}
            onChange={onTrail}
          />
        )
      }
    />
  );
}
