import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { cn } from "cn";
import { EyeOff, Star } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { allCompaniesQuery } from "@/api/companies";
import { changeReview, type Review, reviewsQuery } from "@/api/reviews";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { ReasonDialog } from "@/components/dialogs/reason-dialog";
import { CompanyFilter } from "@/components/filters/company-filter";
import { FilterBar } from "@/components/filters/filter-bar";
import { FilterSelect } from "@/components/filters/filter-select";
import { SearchField } from "@/components/filters/search-field";
import { errorText } from "@/components/forms/form-error";
import { Page } from "@/components/layout/page";
import { Pager } from "@/components/lists/pager";
import { textLink } from "@/components/lists/row-link";
import { Chip } from "@/components/status/chip";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/dates";
import { listSearch } from "@/lib/list-search";
import { opening } from "@/lib/opening";

const starChoices = ["5", "4", "3", "2", "1"] as const;

const pageSearch = z.object({
  ...listSearch,
  company: z.string().optional().catch(undefined),
  stars: z.int().min(1).max(5).optional().catch(undefined),
  status: z.enum(["visible", "hidden"]).optional().catch(undefined),
});

const pageQuery = ({ trail, company, ...rest }: z.infer<typeof pageSearch>) =>
  reviewsQuery({ ...rest, companyId: company, cursor: trail?.at(-1) });

export const Route = createFileRoute("/admin/reviews")({
  validateSearch: pageSearch,
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("reviews", cause)) return;
    queryClient.prefetchQuery(pageQuery(search));
    queryClient.prefetchQuery(allCompaniesQuery);
  },
  component: ReviewsPage,
});

function ReviewsPage() {
  const search = Route.useSearch();
  const { trail = [], ...filters } = search;
  const navigate = Route.useNavigate();
  const query = useQuery({
    ...pageQuery(search),
    placeholderData: keepPreviousData,
  });
  const [hiding, setHiding] = useState<Review>();
  const [showing, setShowing] = useState<Review>();
  const filtered = Object.values(filters).some(Boolean);
  const filter = (change: Partial<typeof filters>) =>
    navigate({ search: { ...filters, ...change }, replace: true });

  return (
    <Page
      title="Reviews"
      description="What passengers say. Hide a review only when it's abusive, not because it's negative."
    >
      <FilterBar onClear={filtered ? () => navigate({ search: {} }) : undefined}>
        <SearchField
          label="Search the words or a name"
          value={filters.search ?? ""}
          onChange={(search) => filter({ search: search || undefined })}
        />
        <CompanyFilter value={filters.company} onChange={(next) => filter({ company: next })} />
        <FilterSelect
          label="Stars"
          all="Any stars"
          value={
            filters.stars ? (String(filters.stars) as (typeof starChoices)[number]) : undefined
          }
          onChange={(stars) => filter({ stars: stars && Number(stars) })}
          options={starChoices.map((value) => ({
            value,
            label: value === "1" ? "1 star" : `${value} stars`,
          }))}
        />
        <FilterSelect
          label="Shown or hidden"
          all="Shown and hidden"
          value={filters.status}
          onChange={(status) => filter({ status })}
          options={[
            { value: "visible", label: "Shown" },
            { value: "hidden", label: "Hidden" },
          ]}
        />
      </FilterBar>

      {query.data ? (
        <div
          aria-busy={query.isPlaceholderData}
          className={cn(
            "overflow-hidden surface rounded-2xl transition-opacity",
            query.isPlaceholderData && "opacity-60",
          )}
        >
          {query.data.items.length === 0 ? (
            <p className="px-6 py-16 text-center text-muted-foreground">
              {filtered ? "No reviews match." : "No reviews yet."}
            </p>
          ) : (
            <>
              <ul className="divide-y">
                {query.data.items.map((review) => (
                  <ReviewRow
                    key={review.id}
                    review={review}
                    onHide={() => setHiding(review)}
                    onShow={() => setShowing(review)}
                  />
                ))}
              </ul>
              <Pager
                total={query.data.total}
                trail={trail}
                nextCursor={query.data.nextCursor ?? undefined}
                onChange={(next) => navigate({ search: { ...filters, trail: next } })}
              />
            </>
          )}
        </div>
      ) : query.error ? (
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

      {hiding && (
        <ReasonDialog
          title="Hide this review?"
          text="Nobody sees it in the app any more, and it stops counting towards the average."
          submitLabel="Hide review"
          hint="Saved in the activity log."
          run={(reason) => changeReview(hiding.id, { status: "hidden", reason })}
          done="The review is hidden."
          refresh={["reviews"]}
          onClose={() => setHiding(undefined)}
        />
      )}
      {showing && (
        <ConfirmDialog
          confirmation={{
            title: "Show this review again?",
            text: "Everyone can read it in the app, and it counts towards the average.",
            submitLabel: "Show review",
            run: () => changeReview(showing.id, { status: "visible" }),
            done: "The review is back.",
          }}
          refresh={["reviews"]}
          onClose={() => setShowing(undefined)}
        />
      )}
    </Page>
  );
}

interface ReviewRowProps {
  review: Review;
  onHide: () => void;
  onShow: () => void;
}

function ReviewRow({ review, onHide, onShow }: ReviewRowProps) {
  const hidden = review.status === "hidden";
  return (
    <li className="flex flex-wrap items-start gap-x-6 gap-y-3 px-5 py-5">
      <div className="min-w-0 flex-1 basis-72">
        <div className="flex flex-wrap items-center gap-3">
          <Stars count={review.trip} />
          <span className="font-medium">{review.customerName}</span>
          {hidden && <Chip icon={EyeOff} label="Hidden" />}
        </div>
        <p className={cn("mt-2 text-[0.9375rem]", !review.comment && "text-muted-foreground")}>
          {review.comment ?? "No comment, only stars."}
        </p>
        <p className="mt-2 text-muted-foreground text-xs">
          <Link to="/admin/trips/$tripId" params={{ tripId: review.tripId }} className={textLink}>
            {review.route}
          </Link>{" "}
          with {review.company.name}
          {review.driver && `, driven by ${review.driver.name}`} · {formatDate(review.createdAt)}
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={hidden ? onShow : onHide}>
        {hidden ? "Show" : "Hide"}
        <span className="sr-only"> the review by {review.customerName}</span>
      </Button>
    </li>
  );
}

function Stars({ count }: { count: number }) {
  return (
    <span className="flex gap-0.5">
      <span className="sr-only">{count} out of 5 stars</span>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          aria-hidden
          className={cn("size-4", star <= count ? "fill-primary text-primary" : "text-input")}
        />
      ))}
    </span>
  );
}
