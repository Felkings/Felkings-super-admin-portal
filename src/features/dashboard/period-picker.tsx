import { DateRange } from "@/components/filters/date-range";
import { FilterSelect } from "@/components/filters/filter-select";
import type { DashboardSearch, Period } from "./period";

interface PeriodPickerProps {
  search: DashboardSearch;
  period: Period;
  onChange: (search: Pick<DashboardSearch, "range" | "from" | "to">) => void;
}

export function PeriodPicker({ search, period, onChange }: PeriodPickerProps) {
  const { from, to } = period;
  const range = search.range === "30d" ? undefined : search.range;

  return (
    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
      {range === "custom" && (
        <DateRange
          from={from}
          to={to}
          onChange={(change) =>
            // An emptied date keeps its last value.
            onChange({ range, from: change.from ?? from, to: change.to ?? to })
          }
        />
      )}
      <FilterSelect
        label="Period"
        all="Last 30 days"
        value={range}
        options={[
          { value: "7d", label: "Last 7 days" },
          { value: "90d", label: "Last 90 days" },
          { value: "12m", label: "Last 12 months" },
          { value: "custom", label: "Choose dates" },
        ]}
        onChange={(next) =>
          // Custom starts from the dates on screen.
          onChange(next === "custom" ? { range: next, from, to } : { range: next })
        }
      />
    </div>
  );
}
