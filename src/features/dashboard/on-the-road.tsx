import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { BusFront } from "lucide-react";
import { type Trip, tripsQuery } from "@/api/trips";
import { textLink } from "@/components/lists/row-link";
import { routeName } from "@/features/trips/trip";
import { addDays, formatDate, today } from "@/lib/dates";
import { Panel } from "./panel";
import { progress } from "./progress";

const query = tripsQuery({ status: "in_progress", limit: 4 });

/** Trips under way, each drawn on its route. */
export function OnTheRoad() {
  const trips = useQuery({ ...query, refetchInterval: 60_000 });
  return (
    <Panel
      title="On the road now"
      query={trips}
      end={
        <Link to="/admin/trips" search={{ status: "in_progress" }} className={textLink}>
          {trips.data ? `See all ${trips.data.total}` : "See all"}
        </Link>
      }
    >
      {({ items }) =>
        items.length === 0 ? (
          <>
            <p className="px-5 pt-1 pb-4 text-muted-foreground">No bus is on the road right now.</p>
            <LeavingNext />
          </>
        ) : (
          <>
            <ul className="px-2 pb-2">
              {items.map((trip) => (
                <li key={trip.id}>
                  <RoadTrip trip={trip} />
                </li>
              ))}
            </ul>
            {items.length < 3 && <LeavingNext />}
          </>
        )
      }
    </Panel>
  );
}

/** Fills a quiet day with what comes next. */
function LeavingNext() {
  const from = today();
  const { data } = useQuery(
    tripsQuery({ status: "scheduled", from, to: addDays(from, 1), limit: 100 }),
  );
  const next = data?.items
    .toSorted((a, b) => Date.parse(a.departsAt) - Date.parse(b.departsAt))
    .slice(0, 3);
  if (!next?.length) return null;
  return (
    <section aria-label="Leaving next" className="border-t px-2 pt-4 pb-2">
      <h3 className="px-3 pb-1 text-muted-foreground text-xs">Leaving next</h3>
      <ul>
        {next.map((trip) => (
          <li key={trip.id}>
            <Link
              to="/admin/trips/$tripId"
              params={{ tripId: trip.id }}
              className="flex items-center justify-between gap-4 rounded-xl px-3 py-2.5 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="min-w-0 truncate">
                <span className="font-medium">{routeName(trip.route)}</span>
                <span className="text-muted-foreground max-sm:hidden">
                  {" "}
                  with {trip.company.name}
                </span>
              </span>
              <span className="shrink-0 text-muted-foreground tabular-nums">
                {formatDate(trip.departsAt, "time")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RoadTrip({ trip }: { trip: Trip }) {
  const done = `${progress(trip) * 100}%`;
  return (
    <Link
      to="/admin/trips/$tripId"
      params={{ tripId: trip.id }}
      className="block rounded-xl px-3 py-3.5 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex items-baseline justify-between gap-4">
        <span className="font-medium">{trip.route.origin}</span>
        <span className="truncate text-muted-foreground text-xs">
          {trip.company.name}
          {trip.delay && (
            <span className="font-medium text-primary-text"> · {trip.delay.minutes} min late</span>
          )}
        </span>
        <span className="font-medium">
          <span className="sr-only">to </span>
          {trip.route.destination}
        </span>
      </span>
      <span aria-hidden className="relative my-2.5 block h-6">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-border" />
        <span
          className="absolute top-[calc(50%-1px)] left-0 h-0.5 grow-bar rounded-full bg-primary"
          style={{ width: done }}
        />
        <span className="absolute top-1/2 left-0 size-2 -translate-y-1/2 rounded-full bg-primary" />
        <span className="absolute top-1/2 right-0 size-2 -translate-y-1/2 rounded-full border-2 border-muted-foreground bg-card" />
        <span className="absolute inset-x-3 inset-y-0">
          <span
            className="absolute grid size-6 -translate-x-1/2 place-items-center rounded-full bg-primary text-black"
            style={{ left: done }}
          >
            <span className="absolute inset-0 animate-ping rounded-full bg-primary opacity-30 [animation-duration:2.4s]" />
            <BusFront className="relative size-3.5" />
          </span>
        </span>
      </span>
      <span className="flex justify-between gap-4 text-muted-foreground text-xs">
        <span>Left {formatDate(trip.startedAt ?? trip.departsAt, "time")}</span>
        {trip.arrivesAt && <span>Due {formatDate(trip.arrivesAt, "time")}</span>}
      </span>
    </Link>
  );
}
