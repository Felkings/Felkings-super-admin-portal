import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { can, useSession } from "@/auth";
import { FilterBar } from "@/components/filters/filter-bar";
import { FilterSelect } from "@/components/filters/filter-select";
import { SearchField } from "@/components/filters/search-field";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { AddCompanyDialog } from "@/features/companies/add-company-dialog";
import { CompanyList } from "@/features/companies/company-list";
import { listSearch } from "@/lib/list-search";

const status = z.enum(["invited", "pending_review", "active", "rejected", "suspended"]);

export const Route = createFileRoute("/admin/companies/")({
  validateSearch: z.object({ ...listSearch, status: status.optional().catch(undefined) }),
  component: CompaniesPage,
});

function CompaniesPage() {
  const user = useSession();
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const [adding, setAdding] = useState(false);
  const filtered = Boolean(filters.search || filters.status);

  return (
    <Page
      title="Companies"
      description="Every bus company on the platform."
      actions={
        can(user, "companies.manage") && (
          <Button onClick={() => setAdding(true)}>
            <Plus /> Add company
          </Button>
        )
      }
    >
      <FilterBar onClear={filtered ? () => navigate({ search: {} }) : undefined}>
        <SearchField
          label="Search by company or owner"
          value={filters.search ?? ""}
          onChange={(search) =>
            navigate({
              search: { status: filters.status, search: search || undefined },
              replace: true,
            })
          }
        />
        <FilterSelect
          label="Status"
          all="Any status"
          value={filters.status}
          onChange={(next) =>
            navigate({ search: { search: filters.search, status: next }, replace: true })
          }
          options={[
            { value: "active", label: "Active" },
            { value: "pending_review", label: "To review" },
            { value: "invited", label: "Invited" },
            { value: "suspended", label: "Suspended" },
            { value: "rejected", label: "Rejected" },
          ]}
        />
      </FilterBar>
      <CompanyList
        filters={{ search: filters.search, status: filters.status }}
        trail={filters.trail ?? []}
        onTrail={(trail) => navigate({ search: { ...filters, trail } })}
        empty={
          filtered
            ? "No companies match."
            : "No companies yet. Add the first one to start selling tickets."
        }
      />
      {adding && <AddCompanyDialog onClose={() => setAdding(false)} />}
    </Page>
  );
}
