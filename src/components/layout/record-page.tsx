import type { ReactNode } from "react";
import { ApiError } from "@/api/client";
import { errorText } from "@/components/forms/form-error";
import { NotFound } from "@/components/layout/messages";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface RecordPageProps<Item> {
  /** Shown while loading. */
  title: string;
  query: { data: Item | undefined; error: unknown; refetch: () => unknown };
  children: (item: Item) => ReactNode;
}

/** One record's page: loading, missing, failed, or its content. */
export function RecordPage<Item>({ title, query, children }: RecordPageProps<Item>) {
  if (query.data !== undefined) return children(query.data);
  if (query.error instanceof ApiError && query.error.status === 404) return <NotFound />;
  return (
    <Page title={title}>
      {query.error ? (
        <div role="alert" className="surface rounded-2xl px-6 py-16 text-center">
          <p className="mb-5 text-muted-foreground">{errorText(query.error)}</p>
          <Button variant="outline" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <output aria-label="Loading">
          <Skeleton className="h-96 rounded-xl" />
        </output>
      )}
    </Page>
  );
}
