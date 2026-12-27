import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { useState } from "react";
import { type Alert, alertsQuery, markAlertsRead } from "@/api/activity";
import { can, type User } from "@/auth";
import { errorText } from "@/components/forms/form-error";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { targetLink } from "@/features/activity/words";
import { formatDate } from "@/lib/dates";
import { findNavPage } from "./navigation";

/** The bell in the header. */
export function Alerts({ user }: { user: User }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const alerts = useQuery(alertsQuery);
  const read = useMutation({
    mutationFn: markAlertsRead,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["alerts"] }),
  });
  const unread = alerts.data?.unreadCount ?? 0;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={unread ? `Alerts, ${unread} new` : "Alerts"}
        >
          <Bell className="size-5" />
          {unread > 0 && (
            <span
              aria-hidden
              className="absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 font-semibold text-[0.625rem] text-primary-foreground tabular-nums"
            >
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="gap-0 p-0">
        <div className="flex min-h-16 items-center gap-3 border-b px-5 pr-12">
          <SheetTitle>Alerts</SheetTitle>
          {unread > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto"
              disabled={read.isPending}
              onClick={() => read.mutate(undefined)}
            >
              Mark all as read
            </Button>
          )}
        </div>
        <SheetDescription className="sr-only">
          Things that happened on the platform
        </SheetDescription>
        {alerts.data?.items.length ? (
          <ul className="divide-y overflow-y-auto">
            {alerts.data.items.map((alert) => (
              <li key={alert.id}>
                <AlertRow
                  alert={alert}
                  user={user}
                  onOpen={() => {
                    if (!alert.read) read.mutate([alert.id]);
                    setOpen(false);
                  }}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-16 text-center text-muted-foreground">
            {alerts.error ? errorText(alerts.error) : alerts.data ? "No alerts yet." : "Loading…"}
          </p>
        )}
      </SheetContent>
    </Sheet>
  );
}

function AlertRow({ alert, user, onOpen }: { alert: Alert; user: User; onOpen: () => void }) {
  const link = alert.target ? targetLink(alert.target) : undefined;
  const page = link?.to && findNavPage(link.to);
  const content = (
    <span className="flex gap-3 px-5 py-4">
      <span
        aria-hidden
        className={`mt-1.5 size-2 shrink-0 rounded-full ${alert.read ? "" : "bg-primary"}`}
      />
      <span className="min-w-0">
        <span className="block font-medium">
          {!alert.read && <span className="sr-only">New: </span>}
          {alert.title}
        </span>
        {alert.body && <span className="mt-0.5 block">{alert.body}</span>}
        <span className="mt-1 block text-muted-foreground text-xs">
          {formatDate(alert.createdAt, "time")}
        </span>
      </span>
    </span>
  );
  // Only pages this person may open.
  return link && page && can(user, page.path) ? (
    <Link
      {...link}
      onClick={onOpen}
      className="block outline-none transition-colors hover:bg-muted focus-visible:bg-muted"
    >
      {content}
    </Link>
  ) : (
    content
  );
}
