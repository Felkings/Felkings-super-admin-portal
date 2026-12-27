import { Input } from "@/components/ui/input";
import { today } from "@/lib/dates";

interface DateRangeProps {
  from: string | undefined;
  to: string | undefined;
  onChange: (change: { from?: string; to?: string }) => void;
}

/** Two dates, both included. An emptied field reports undefined. */
export function DateRange({ from, to, onChange }: DateRangeProps) {
  return (
    <span className="inline-flex max-w-full items-center gap-2">
      <Input
        type="date"
        aria-label="From"
        className="w-auto min-w-0 rounded-full border-transparent bg-muted px-4 dark:bg-muted"
        max={to ?? today()}
        value={from ?? ""}
        onChange={(event) => onChange({ from: event.target.value || undefined })}
      />
      <span className="text-muted-foreground">to</span>
      <Input
        type="date"
        aria-label="To"
        className="w-auto min-w-0 rounded-full border-transparent bg-muted px-4 dark:bg-muted"
        min={from}
        max={today()}
        value={to ?? ""}
        onChange={(event) => onChange({ to: event.target.value || undefined })}
      />
    </span>
  );
}
