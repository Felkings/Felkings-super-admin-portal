import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { GroupBy } from "@/api/dashboard";
import { formatDate } from "@/lib/dates";

export function pointLabel(date: string, groupBy: GroupBy) {
  if (groupBy === "month") return formatDate(date, "month");
  return groupBy === "week" ? `Week of ${formatDate(date)}` : formatDate(date, "weekday");
}

interface TrendChartProps {
  data: { date: string; value: number }[];
  label: string;
  groupBy: GroupBy;
  format: (value: number) => string;
  /** For the axis. */
  formatShort: (value: number) => string;
}

export default function TrendChart({ data, label, groupBy, format, formatShort }: TrendChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="trend" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.32} />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="date"
          tickFormatter={(date) => formatDate(date, groupBy === "month" ? "month" : "short")}
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          tickMargin={10}
          minTickGap={40}
          interval="equidistantPreserveStart"
        />
        <YAxis
          tickFormatter={formatShort}
          tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          width={72}
          tickCount={5}
          allowDecimals={false}
        />
        <Tooltip
          cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as TrendChartProps["data"][number] | undefined;
            if (!active || !point) return null;
            return (
              <div className="rounded-lg border bg-popover px-3 py-2 shadow-lg">
                <p className="font-semibold tabular-nums">{format(point.value)}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-muted-foreground text-xs">
                  <span className="h-0.5 w-3 rounded-full bg-primary" />
                  {label} · {pointLabel(point.date, groupBy)}
                </p>
              </div>
            );
          }}
        />
        <Area
          dataKey="value"
          type="monotone"
          stroke="var(--primary)"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="url(#trend)"
          activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2 }}
          // Drawn once, when it appears or the figure changes.
          isAnimationActive={!matchMedia("(prefers-reduced-motion: reduce)").matches}
          animationDuration={700}
          animationEasing="ease-out"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
