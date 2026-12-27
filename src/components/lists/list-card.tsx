import { cn } from "cn";
import type { ReactNode } from "react";
import { errorText } from "@/components/forms/form-error";
import { type Column, DataTable } from "@/components/lists/data-table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface ListCardProps<Row> {
  caption: string;
  query: { error: unknown; refetch: () => unknown; isPlaceholderData: boolean };
  /** Undefined while loading for the first time. */
  rows: Row[] | undefined;
  columns: Column<Row>[];
  rowKey: (row: Row) => string;
  /** What to say when there are no rows. */
  empty: ReactNode;
  /** Usually a Pager. */
  footer?: ReactNode;
}

/** A table in a card, with its loading, empty and error states. */
export function ListCard<Row>({ query, rows, empty, footer, ...table }: ListCardProps<Row>) {
  return (
    <div
      aria-busy={query.isPlaceholderData}
      className={cn(
        "transition-opacity max-sm:overflow-hidden max-sm:rounded-2xl max-sm:surface",
        query.isPlaceholderData && "opacity-60",
      )}
    >
      {rows ? (
        rows.length > 0 ? (
          <>
            <DataTable rows={rows} {...table} />
            {footer}
          </>
        ) : (
          <div className="rounded-2xl bg-muted px-6 py-20 text-center text-muted-foreground">
            {empty}
          </div>
        )
      ) : query.error ? (
        <div role="alert" className="rounded-2xl bg-muted px-6 py-20 text-center">
          <p className="mb-5 text-muted-foreground">{errorText(query.error)}</p>
          <Button variant="outline" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <output aria-label="Loading" className="grid gap-5 p-5">
          {[1, 2, 3, 4, 5, 6].map((row) => (
            <Skeleton key={row} className="h-6" />
          ))}
        </output>
      )}
    </div>
  );
}
