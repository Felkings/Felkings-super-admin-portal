import type { ReactNode } from "react";
import { errorText } from "@/components/forms/form-error";
import { Card } from "@/components/layout/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface PanelProps<Data> {
  title: string;
  end?: ReactNode;
  className?: string;
  query: { data: Data | undefined; error: unknown; refetch: () => unknown };
  children: (data: Data) => ReactNode;
}

/** A card that loads, and can fail, on its own. */
export function Panel<Data>({ query, children, ...card }: PanelProps<Data>) {
  return (
    <Card {...card}>
      {query.data !== undefined ? (
        children(query.data)
      ) : query.error ? (
        <div role="alert" className="px-5 pb-6 text-muted-foreground">
          <p className="mb-3">{errorText(query.error)}</p>
          <Button variant="outline" size="sm" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <output aria-label="Loading" className="grid gap-4 px-5 pt-1 pb-6">
          {[1, 2, 3, 4].map((row) => (
            <Skeleton key={row} className="h-7" />
          ))}
        </output>
      )}
    </Card>
  );
}
