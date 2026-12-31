import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { type ActivityEntry, activityParams, activityQuery } from "@/api/activity";
import { allCompaniesQuery } from "@/api/companies";
import { staffQuery } from "@/api/staff";
import { CompanyFilter } from "@/components/filters/company-filter";
import { DateRange } from "@/components/filters/date-range";
import { FilterBar } from "@/components/filters/filter-bar";
import { FilterSelect } from "@/components/filters/filter-select";
import { Page } from "@/components/layout/page";
import type { Column } from "@/components/lists/data-table";
import { ExportMenu } from "@/components/lists/export-menu";
import { ListCard } from "@/components/lists/list-card";
import { Pager } from "@/components/lists/pager";
import { textLink } from "@/components/lists/row-link";
import { actionName, changes, targetLink } from "@/features/activity/words";
import { sentence } from "@/features/bookings/words";
import { formatDate } from "@/lib/dates";
import { listSearch } from "@/lib/list-search";
import { opening } from "@/lib/opening";

const pageSearch = z.object({
  trail: listSearch.trail,
  user: z.string().optional().catch(undefined),
  company: z.string().optional().catch(undefined),
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
});

const paramsOf = ({ user, company, from, to }: z.infer<typeof pageSearch>) => ({
  userId: user,
  companyId: company,
  from,
  to,
});
const pageQuery = (search: z.infer<typeof pageSearch>) =>
  activityQuery({ ...paramsOf(search), cursor: search.trail?.at(-1) });

export const Route = createFileRoute("/admin/activity")({
  validateSearch: pageSearch,
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("activity", cause)) return;
    queryClient.prefetchQuery(pageQuery(search));
    queryClient.prefetchQuery(allCompaniesQuery);
    queryClient.prefetchQuery(staffQuery);
  },
  component: ActivityPage,
});

const columns: Column<ActivityEntry>[] = [
  {
    header: "Who",
    cell: ({ user }) => (
      <span>
        <span className="block font-medium">{user.name}</span>
        <span className="block text-muted-foreground text-xs">{sentence(user.role)}</span>
      </span>
    ),
  },
  {
    header: "Did what",
    cell: ({ action, target }) => {
      const link = target && targetLink(target);
      return link ? (
        <Link {...link} className={textLink}>
          {actionName(action)}
        </Link>
      ) : (
        actionName(action)
      );
    },
  },
  {
    header: "What changed",
    cell: (entry) => (
      <span className="block max-w-sm whitespace-normal py-3 max-sm:py-0">
        {changes(entry).map((change) => (
          <span key={change} className="block break-words">
            {change}
          </span>
        ))}
      </span>
    ),
  },
  { header: "When", cell: ({ at }) => formatDate(at, "time") },
];

function ActivityPage() {
  const search = Route.useSearch();
  const { trail = [], ...filters } = search;
  const navigate = Route.useNavigate();
  const staff = useQuery(staffQuery).data ?? [];
  const params = paramsOf(search);
  const query = useQuery({
    ...pageQuery(search),
    placeholderData: keepPreviousData,
  });
  const filtered = Object.values(filters).some(Boolean);
  const filter = (change: Partial<typeof filters>) =>
    navigate({ search: { ...filters, ...change }, replace: true });

  return (
    <Page
      title="Activity log"
      description="Everything staff changed. Nobody can edit or delete it."
      actions={
        <ExportMenu path="/admin/activity" filters={activityParams(params)} name="activity" />
      }
    >
      <FilterBar onClear={filtered ? () => navigate({ search: {} }) : undefined}>
        <FilterSelect
          label="Person"
          all="Everyone"
          value={filters.user}
          onChange={(user) => filter({ user })}
          options={staff.map(({ id, name }) => ({ value: id, label: name }))}
        />
        <CompanyFilter value={filters.company} onChange={(company) => filter({ company })} />
        <DateRange from={filters.from} to={filters.to} onChange={filter} />
      </FilterBar>
      <ListCard
        caption="Activity log"
        query={query}
        rows={query.data?.items}
        columns={columns}
        rowKey={(entry) => entry.id}
        empty={filtered ? "Nothing matches." : "Nothing has happened yet."}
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
