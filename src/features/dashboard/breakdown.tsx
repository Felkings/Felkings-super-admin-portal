import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { topRowsQuery } from "@/api/reports";
import { textLink } from "@/components/lists/row-link";
import { formatMoneyWhole } from "@/lib/money";
import { Panel } from "./panel";
import type { Period } from "./period";

interface BreakdownProps {
  title: string;
  report: "revenue" | "top-routes";
  period: Period;
}

/** The biggest companies or routes, as bars measured against the first. */
export function Breakdown({ title, report, period }: BreakdownProps) {
  const query = useQuery({ ...topRowsQuery(report, period), placeholderData: keepPreviousData });

  return (
    <Panel
      title={title}
      query={query}
      end={
        <Link to="/admin/reports" className={textLink}>
          See reports
        </Link>
      }
    >
      {(rows) => {
        const most = Math.max(1, ...rows.map((row) => row.revenue.amount));
        return rows.length === 0 ? (
          <p className="px-5 pb-6 text-muted-foreground">Nothing in this period.</p>
        ) : (
          <ol className="grid gap-4 px-5 pt-1 pb-6">
            {rows.map((row) => (
              <li key={row.key}>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="truncate">{row.label}</span>
                  <span className="shrink-0 tabular-nums">
                    <span className="font-medium">{formatMoneyWhole(row.revenue)}</span>
                  </span>
                </div>
                <div aria-hidden className="mt-2 h-1.5 rounded-full bg-muted">
                  <div
                    className="grow-bar h-full rounded-full bg-primary"
                    style={{ width: `${(row.revenue.amount / most) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ol>
        );
      }}
    </Panel>
  );
}
