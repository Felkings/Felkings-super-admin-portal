import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { type CSSProperties, Suspense, useState } from "react";
import { recentBookingsQuery } from "@/api/bookings";
import { type Dashboard, dashboardQuery } from "@/api/dashboard";
import { payoutsToSendQuery } from "@/api/finance";
import { expiredBusesQuery } from "@/api/fleet";
import { topRowsQuery } from "@/api/reports";
import { tripsToCheckQuery, tripsUnderWayQuery } from "@/api/trips";
import { can, useSession } from "@/auth";
import { errorText } from "@/components/forms/form-error";
import { Accent } from "@/components/layout/accent";
import { Page } from "@/components/layout/page";
import { DataTable } from "@/components/lists/data-table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Attention } from "@/features/dashboard/attention";
import { Breakdown } from "@/features/dashboard/breakdown";
import { loadTrendChart, TrendChart } from "@/features/dashboard/lazy-trend-chart";
import { metrics, metricsIn, metricValue } from "@/features/dashboard/metrics";
import { OnTheRoad } from "@/features/dashboard/on-the-road";
import {
  change,
  dashboardSearch,
  greeting,
  type Metric,
  type Period,
  periodFor,
  previousPeriod,
} from "@/features/dashboard/period";
import { PeriodPicker } from "@/features/dashboard/period-picker";
import { RecentBookings } from "@/features/dashboard/recent-bookings";
import { formatDate, today } from "@/lib/dates";
import { opening } from "@/lib/opening";

/** The figures to compare with. Those days are over, so they hardly change. */
const earlierQuery = (period: Period) => ({
  ...dashboardQuery(previousPeriod(period)),
  staleTime: 5 * 60_000,
});

export const Route = createFileRoute("/admin/")({
  validateSearch: dashboardSearch,
  // Everything at once, instead of each part asking when it appears.
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("dashboard", cause)) return;
    const period = periodFor(search);
    queryClient.prefetchQuery(dashboardQuery(period));
    queryClient.prefetchQuery(earlierQuery(period));
    queryClient.prefetchQuery(tripsToCheckQuery(today()));
    queryClient.prefetchQuery(tripsUnderWayQuery);
    queryClient.prefetchQuery(expiredBusesQuery);
    queryClient.prefetchQuery(recentBookingsQuery);
    if (opening("payouts", cause)) queryClient.prefetchQuery(payoutsToSendQuery);
    if (opening("reports", cause)) queryClient.prefetchQuery(topRowsQuery("revenue", period));
    loadTrendChart();
  },
  component: HomePage,
});

function HomePage() {
  const user = useSession();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const period = periodFor(search);

  const current = useQuery({ ...dashboardQuery(period), placeholderData: keepPreviousData });
  const previous = useQuery(earlierQuery(period));
  const available = current.data ? metricsIn(current.data) : [];
  const selected =
    search.metric && available.includes(search.metric)
      ? search.metric
      : (available[0] ?? "bookings");

  return (
    <Page
      title="Home"
      heading={
        <>
          {greeting()}, <Accent>{user?.name.split(" ")[0]}</Accent>
        </>
      }
      description={`Here's how all companies did from ${formatDate(period.from)} to ${formatDate(period.to)}. Sales are counted by the day customers paid.`}
      actions={
        <PeriodPicker
          search={search}
          period={period}
          onChange={(next) =>
            navigate({ search: { metric: search.metric, ...next }, replace: true })
          }
        />
      }
    >
      <div className="grid gap-5">
        {current.data ? (
          <div
            aria-busy={current.isPlaceholderData}
            className={cn(
              "grid gap-5 transition-opacity",
              current.isPlaceholderData && "opacity-60",
            )}
          >
            <div className="grid gap-5">
              <Overview
                dashboard={current.data}
                before={previous.data}
                available={available}
                selected={selected}
                period={period}
                onSelect={(metric) =>
                  navigate({ search: { ...search, metric }, replace: true, resetScroll: false })
                }
              />
              <div className="rise [animation-delay:60ms]">
                <Attention user={user} />
              </div>
            </div>
          </div>
        ) : current.error ? (
          <div role="alert" className="rounded-2xl bg-muted px-6 py-20 text-center">
            <p className="font-medium">These figures couldn't load</p>
            <p className="mt-1 mb-5 text-muted-foreground">{errorText(current.error)}</p>
            <Button variant="outline" onClick={() => current.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <output aria-label="Loading">
            <Skeleton className="h-[29rem] rounded-3xl" />
          </output>
        )}
        <div
          className={cn(
            "rise grid gap-5 [animation-delay:120ms]",
            can(user, "reports") && "xl:grid-cols-[1fr_21rem]",
          )}
        >
          <OnTheRoad />
          {can(user, "reports") && (
            <Breakdown title="Top companies" report="revenue" period={period} />
          )}
        </div>
        <div className="rise [animation-delay:200ms]">
          <RecentBookings />
        </div>
      </div>
    </Page>
  );
}

interface OverviewProps {
  dashboard: Dashboard;
  before: Dashboard | undefined;
  available: Metric[];
  selected: Metric;
  period: Period;
  onSelect: (metric: Metric) => void;
}

/** The headline figures over their chart, in one black panel. Choosing a figure draws it. */
function Overview({ dashboard, before, available, selected, period, onSelect }: OverviewProps) {
  const [table, setTable] = useState(false);
  const { label, format } = metrics[selected];
  const title = `${label} by ${period.groupBy}`;

  return (
    <section
      aria-label="Figures"
      // Always dark, in both themes, with the brand's own orange.
      style={{ "--card": "#0a0a0a", "--primary": "#ff6b00" } as CSSProperties}
      className="dark min-w-0 overflow-hidden rounded-3xl bg-[#0a0a0a] text-foreground"
    >
      <div
        className={cn(
          "grid grid-cols-2 gap-1 p-2 sm:p-3",
          available.length > 2 && "md:grid-cols-4",
        )}
      >
        {available.map((key) => {
          const value = metricValue(dashboard, key) ?? 0;
          const active = key === selected;
          const headline = metrics[key].formatHeadline(value);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(key)}
              className={cn(
                "min-w-0 rounded-2xl p-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:p-4",
                active ? "bg-white/10" : "hover:bg-white/5",
              )}
            >
              <span className="flex items-center gap-2 text-muted-foreground">
                <span
                  aria-hidden
                  className={cn("size-2 rounded-full", active ? "bg-primary" : "bg-white/25")}
                />
                {metrics[key].label}
              </span>
              <span
                title={metrics[key].format(value)}
                className={cn(
                  "mt-2.5 block truncate font-[650] tabular-nums leading-8 tracking-[-0.045em]",
                  headline.length > 11
                    ? "text-lg xl:text-2xl"
                    : "text-[1.375rem] xl:text-[1.75rem]",
                )}
              >
                {headline}
              </span>
              <Change value={change(value, before && metricValue(before, key))} />
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-4 px-5 pt-3 sm:px-7">
        <h2 className="font-medium">{title}</h2>
        <Button variant="ghost" size="sm" onClick={() => setTable(!table)}>
          {table ? "Show chart" : "Show numbers"}
        </Button>
      </div>
      <div className="h-72 px-2 pt-2 pb-4 sm:px-4">
        {dashboard.chart.length === 0 ? (
          <p className="grid h-full place-items-center text-muted-foreground">
            Nothing happened in this period.
          </p>
        ) : table ? (
          // biome-ignore lint/a11y/noNoninteractiveTabindex: lets the keyboard scroll the table.
          <section aria-label={title} tabIndex={0} className="h-full overflow-y-auto">
            <DataTable
              caption={title}
              columns={[
                {
                  header: { day: "Day", week: "Week starting", month: "Month" }[period.groupBy],
                  cell: (point) =>
                    formatDate(point.date, period.groupBy === "month" ? "month" : "weekday"),
                },
                {
                  header: label,
                  numeric: true,
                  cell: (point) => format(metricValue(point, selected) ?? 0),
                },
              ]}
              rows={dashboard.chart.toReversed()}
              rowKey={(point) => point.date}
            />
          </section>
        ) : (
          <Suspense fallback={<Skeleton className="size-full" />}>
            <TrendChart
              data={dashboard.chart.map((point) => ({
                date: point.date,
                value: metricValue(point, selected) ?? 0,
              }))}
              groupBy={period.groupBy}
              {...metrics[selected]}
            />
          </Suspense>
        )}
      </div>
    </section>
  );
}

const percent = new Intl.NumberFormat("en-GH", { style: "percent", maximumFractionDigits: 1 });

function Change({ value }: { value: number | undefined }) {
  if (value === undefined) {
    return <span className="mt-2 block text-muted-foreground text-xs">Nothing to compare yet</span>;
  }
  const Icon = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus;
  return (
    <span className="mt-2 flex items-center gap-1 text-muted-foreground text-xs">
      <Icon aria-hidden className="size-3.5 shrink-0" />
      <span>
        <span className="font-medium text-foreground">{percent.format(Math.abs(value))}</span>{" "}
        {value < 0 ? "less" : "more"}
        <span className="max-xl:sr-only"> than before</span>
      </span>
    </span>
  );
}
