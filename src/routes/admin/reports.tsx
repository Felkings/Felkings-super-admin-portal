import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import { Suspense } from "react";
import { z } from "zod";
import { allCompaniesQuery } from "@/api/companies";
import { type Report, reportQuery } from "@/api/reports";
import { CompanyFilter } from "@/components/filters/company-filter";
import { FilterBar } from "@/components/filters/filter-bar";
import { FilterSelect } from "@/components/filters/filter-select";
import { Segmented } from "@/components/forms/segmented";
import { Card } from "@/components/layout/card";
import { Page } from "@/components/layout/page";
import type { Column } from "@/components/lists/data-table";
import { ExportMenu } from "@/components/lists/export-menu";
import { ListCard } from "@/components/lists/list-card";
import { Skeleton } from "@/components/ui/skeleton";
import { loadTrendChart, TrendChart } from "@/features/dashboard/lazy-trend-chart";
import { dashboardSearch, periodFor } from "@/features/dashboard/period";
import { PeriodPicker } from "@/features/dashboard/period-picker";
import {
  formatValue,
  type Grouping,
  groupingFor,
  groupNames,
  numberOf,
  reports,
  timeGroups,
  values,
} from "@/features/reports/reports";
import { formatDate } from "@/lib/dates";
import { opening } from "@/lib/opening";

const names = ["revenue", "commission", "top-routes", "occupancy", "user-growth"] as const;

const pageSearch = dashboardSearch.omit({ metric: true }).extend({
  report: z.enum(names).optional().catch(undefined),
  by: z.enum(["day", "week", "month", "company", "route"]).optional().catch(undefined),
  company: z.string().optional().catch(undefined),
});

/** What the address asks for, with the defaults filled in. */
function asked(search: z.infer<typeof pageSearch>) {
  const { report: name = "revenue", by, company } = search;
  const period = periodFor(search);
  const groupBy = groupingFor(name, by, period.groupBy);
  const companyId = reports[name].byCompany ? company : undefined;
  return {
    name,
    period,
    groupBy,
    filters: { from: period.from, to: period.to, groupBy, companyId },
  };
}
function pageQuery(search: z.infer<typeof pageSearch>) {
  const { name, filters } = asked(search);
  return reportQuery(name, filters);
}

export const Route = createFileRoute("/admin/reports")({
  validateSearch: pageSearch,
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("reports", cause)) return;
    queryClient.prefetchQuery(pageQuery(search));
    loadTrendChart();
    queryClient.prefetchQuery(allCompaniesQuery);
  },
  component: ReportsPage,
});

type Row = Report["rows"][number];

function ReportsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { by, company } = search;
  const { name, period, groupBy, filters } = asked(search);
  const info = reports[name];
  const timed = groupBy !== undefined && timeGroups.includes(groupBy);
  const query = useQuery({
    ...pageQuery(search),
    // Another report's rows have other values, so only keep the same report on screen.
    placeholderData: (previous, last) =>
      last?.queryKey[2] === name ? keepPreviousData(previous) : undefined,
  });
  const { data } = query;
  const main = info.values[0] ?? "revenue";
  // A percent fills its bar at 100. Anything else is compared with the biggest row.
  const most =
    values[main].kind === "percent"
      ? 100
      : Math.max(1, ...(data?.rows ?? []).map((row) => numberOf(row, main)));

  const columns: Column<Row>[] = [
    {
      header: timed
        ? { day: "Day", week: "Week starting", month: "Month" }[groupBy as "day" | "week" | "month"]
        : groupBy === "company"
          ? "Company"
          : "Route",
      cell: (row) =>
        timed ? (
          formatDate(row.key, groupBy === "month" ? "month" : "weekday")
        ) : (
          <span className="block w-full min-w-40 max-w-72">
            <span className="block font-medium">{row.label}</span>
            <span aria-hidden className="mt-1.5 block h-1.5 rounded-full bg-muted">
              <span
                className="grow-bar block h-full rounded-full bg-primary"
                style={{ width: `${(numberOf(row, main) / most) * 100}%` }}
              />
            </span>
          </span>
        ),
    },
    ...info.values.map(
      (key, index): Column<Row> => ({
        header: values[key].label,
        numeric: true,
        cell: (row) => (
          <span className={cn(index === 0 && "font-medium")}>
            {formatValue(key, numberOf(row, key))}
          </span>
        ),
      }),
    ),
  ];

  return (
    <Page
      title="Reports"
      description={`${info.description} ${formatDate(period.from)} to ${formatDate(period.to)}.`}
      actions={
        <ExportMenu
          path={`/admin/reports/${name}`}
          filters={filters}
          name={`${name}-${period.from}-to-${period.to}`}
        />
      }
    >
      <div className="mb-4 w-fit max-w-full">
        <Segmented
          label="Report"
          value={name}
          options={names.map((value) => ({ value, label: reports[value].label }))}
          onChange={(report) => navigate({ search: { ...search, report }, replace: true })}
        />
      </div>
      <FilterBar>
        {info.groups.length > 0 && groupBy && (
          <FilterSelect
            label="Group"
            all={groupNames[info.groups[0] as Grouping]}
            value={groupBy === info.groups[0] ? undefined : groupBy}
            options={info.groups.slice(1).map((value) => ({ value, label: groupNames[value] }))}
            onChange={(next) =>
              navigate({ search: { ...search, by: next ?? info.groups[0] }, replace: true })
            }
          />
        )}
        {info.byCompany && (
          <CompanyFilter
            value={company}
            onChange={(next) => navigate({ search: { ...search, company: next }, replace: true })}
          />
        )}
        <PeriodPicker
          search={search}
          period={period}
          onChange={(next) =>
            navigate({ search: { report: search.report, by, company, ...next }, replace: true })
          }
        />
      </FilterBar>

      <div className="grid gap-5">
        {data && (
          <dl
            className={cn(
              "grid grid-cols-2 gap-3 sm:gap-5",
              info.values.length > 2 && "lg:grid-cols-3",
            )}
          >
            {info.values.map((key) => (
              <div
                key={key}
                className="min-w-0 surface rounded-2xl p-4 max-sm:first:col-span-2 max-sm:even:last:col-span-2 sm:p-5"
              >
                <dt className="text-muted-foreground">{values[key].label}</dt>
                <dd className="mt-2 truncate font-bold text-xl tabular-nums tracking-[-0.035em] sm:text-[1.75rem] sm:leading-9">
                  {formatValue(key, numberOf(data.totals, key))}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {timed && data && data.rows.length > 1 && (
          <Card title={`${values[main].label} ${groupNames[groupBy].toLowerCase()}`}>
            <div className="h-72 px-3 pt-1 pb-3">
              <Suspense fallback={<Skeleton className="size-full" />}>
                <TrendChart
                  data={data.rows.map((row) => ({ date: row.key, value: numberOf(row, main) }))}
                  label={values[main].label}
                  groupBy={groupBy as "day" | "week" | "month"}
                  format={(value) => formatValue(main, value)}
                  formatShort={(value) => formatValue(main, value, true)}
                />
              </Suspense>
            </div>
          </Card>
        )}
        <ListCard
          caption={`${info.label} report`}
          query={query}
          rows={data && (timed ? data.rows.toReversed() : data.rows)}
          columns={columns}
          rowKey={(row) => row.key}
          empty="Nothing happened on these dates."
        />
      </div>
    </Page>
  );
}
