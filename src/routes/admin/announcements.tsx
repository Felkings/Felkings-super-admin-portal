import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Ban, CircleCheck, CircleX, Clock, Plus, Send } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { type Announcement, announcementsQuery, cancelAnnouncement } from "@/api/announcements";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { useCompanyName } from "@/components/filters/company-filter";
import { Page } from "@/components/layout/page";
import type { Column } from "@/components/lists/data-table";
import { ListCard } from "@/components/lists/list-card";
import { Pager } from "@/components/lists/pager";
import { Chip } from "@/components/status/chip";
import { Button } from "@/components/ui/button";
import {
  audienceNames,
  NewAnnouncementDialog,
} from "@/features/announcements/new-announcement-dialog";
import { sentence } from "@/features/bookings/words";
import { formatDate } from "@/lib/dates";
import { useIdempotencyKey } from "@/lib/idempotency";
import { listSearch } from "@/lib/list-search";
import { opening } from "@/lib/opening";

const pageSearch = z.object({ trail: listSearch.trail });

const pageQuery = ({ trail }: z.infer<typeof pageSearch>) =>
  announcementsQuery({ cursor: trail?.at(-1) });

export const Route = createFileRoute("/admin/announcements")({
  validateSearch: pageSearch,
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("announcements", cause)) return;
    queryClient.prefetchQuery(pageQuery(search));
  },
  component: AnnouncementsPage,
});

const looks: Record<string, Parameters<typeof Chip>[0]> = {
  scheduled: { label: "Scheduled", icon: Clock, tone: "attention" },
  sending: { label: "Being sent", icon: Send },
  sent: { label: "Sent", icon: CircleCheck },
  cancelled: { label: "Cancelled", icon: Ban },
  failed: { label: "Failed", icon: CircleX, tone: "stopped" },
};
const count = new Intl.NumberFormat("en-GH");

function AnnouncementsPage() {
  const search = Route.useSearch();
  const { trail = [] } = search;
  const navigate = Route.useNavigate();
  const companyName = useCompanyName();
  const [writing, setWriting] = useState(false);
  const keyFor = useIdempotencyKey();
  const [cancelling, setCancelling] = useState<Announcement>();
  const query = useQuery({
    ...pageQuery(search),
    placeholderData: keepPreviousData,
  });

  const columns: Column<Announcement>[] = [
    {
      header: "Message",
      cell: (row) => (
        <span className="block max-w-lg whitespace-normal py-3 max-sm:py-0">
          <span className="block font-medium">{row.title}</span>
          <span className="mt-0.5 block text-muted-foreground">{row.body}</span>
        </span>
      ),
    },
    {
      header: "Sent to",
      cell: (row) => (
        <span>
          {audienceNames[row.audience]}
          <span className="block whitespace-normal text-muted-foreground text-xs">
            {row.companyIds.length > 0
              ? row.companyIds.map(companyName).join(", ")
              : row.audience !== "customers" && "All companies"}
          </span>
        </span>
      ),
    },
    {
      header: "Status",
      cell: (row) => (
        <Chip {...(looks[row.status] ?? { icon: Send, label: sentence(row.status) })} />
      ),
    },
    {
      header: "When",
      cell: (row) => (
        <span>
          {formatDate(row.sendAt ?? row.createdAt, "time")}
          <span className="block text-muted-foreground text-xs">by {row.createdBy}</span>
        </span>
      ),
    },
    {
      header: "People",
      numeric: true,
      cell: (row) =>
        row.status === "cancelled" ? (
          <span className="text-muted-foreground">Nobody</span>
        ) : row.recipients == null || row.status === "scheduled" ? (
          <span className="text-muted-foreground">Not yet</span>
        ) : (
          count.format(row.recipients)
        ),
    },
    {
      header: "Actions",
      hideHeader: true,
      numeric: true,
      cell: (row) =>
        row.status === "scheduled" && (
          <Button variant="outline" size="sm" onClick={() => setCancelling(row)}>
            Cancel<span className="sr-only"> {row.title}</span>
          </Button>
        ),
    },
  ];

  return (
    <Page
      title="Announcements"
      description="Messages to customers, drivers, boarding staff or bus companies."
      actions={
        <Button onClick={() => setWriting(true)}>
          <Plus /> New announcement
        </Button>
      }
    >
      <ListCard
        caption="Announcements"
        query={query}
        rows={query.data?.items}
        columns={columns}
        rowKey={(row) => row.id}
        empty="Nothing sent yet."
        footer={
          query.data && (
            <Pager
              total={query.data.total}
              trail={trail}
              nextCursor={query.data.nextCursor ?? undefined}
              onChange={(next) => navigate({ search: { trail: next } })}
            />
          )
        }
      />
      {cancelling && (
        <ConfirmDialog
          confirmation={{
            title: "Cancel this announcement?",
            text: `"${cancelling.title}" won't be sent to anyone. This can't be undone.`,
            submitLabel: "Cancel announcement",
            destructive: true,
            run: () => cancelAnnouncement(cancelling.id, keyFor(cancelling.id)),
            done: "The announcement is cancelled.",
          }}
          refresh={["announcements"]}
          onClose={() => setCancelling(undefined)}
        />
      )}
      {writing && <NewAnnouncementDialog onClose={() => setWriting(false)} />}
    </Page>
  );
}
