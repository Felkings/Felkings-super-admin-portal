import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, MapPin, TriangleAlert } from "lucide-react";
import { type TripDetails, tripQuery } from "@/api/trips";
import { BackLink } from "@/components/layout/back-link";
import { Card, Facts } from "@/components/layout/card";
import { Page } from "@/components/layout/page";
import { RecordPage } from "@/components/layout/record-page";
import { textLink } from "@/components/lists/row-link";
import { Button } from "@/components/ui/button";
import { mapLink } from "@/features/stations/coordinates";
import { lateness, routeName, TripStatus, tripProblems } from "@/features/trips/trip";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { openingRecord } from "@/lib/opening";
import { formatPhone } from "@/lib/phone";

export const Route = createFileRoute("/admin/trips/$tripId")({
  beforeLoad: ({ context: { queryClient }, params, cause }) => {
    if (openingRecord("trips", cause)) queryClient.prefetchQuery(tripQuery(params.tripId));
  },
  component: TripPage,
});

function TripPage() {
  const { tripId } = Route.useParams();
  return (
    <RecordPage title="Trip" query={useQuery(tripQuery(tripId))}>
      {(trip) => <TripView trip={trip} />}
    </RecordPage>
  );
}

const reportNames = { delay: "Delay", breakdown: "Breakdown", incident: "Incident" };

function TripView({ trip }: { trip: TripDetails }) {
  const problems = tripProblems(trip);
  return (
    <Page
      title={routeName(trip.route)}
      above={<BackLink to="/admin/trips">Trips</BackLink>}
      description={
        <span className="flex flex-wrap items-center gap-2.5">
          <TripStatus status={trip.status} /> {trip.company.name}
        </span>
      }
      actions={
        <Button asChild>
          <Link to="/admin/bookings" search={{ trip: trip.id }}>
            See its bookings
          </Link>
        </Button>
      }
    >
      {problems.length > 0 && (
        <p className="mb-5 flex gap-2.5 surface rounded-2xl px-5 py-4">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-text" />
          <span>
            <span className="font-medium">{problems.join(". ")}.</span> {trip.company.name} needs to
            fix this in its own dashboard.
          </span>
        </p>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_20rem]">
        <div className="grid min-w-0 gap-5">
          <Card title="Journey">
            <div className="flex items-center gap-4 px-5 pt-1 pb-6">
              <Stop label="Leaves" city={trip.route.origin} at={trip.departsAt} />
              <span className="flex flex-1 items-center text-primary">
                <span className="h-0.5 flex-1 rounded-full bg-primary/30" />
                <ArrowRight aria-hidden className="-ml-1 size-5" />
              </span>
              <Stop label="Arrives" city={trip.route.destination} at={trip.arrivesAt} />
            </div>
            {trip.delay && (
              <p className="border-t px-5 py-4">
                <span className="font-medium text-primary-text">
                  {lateness(trip.delay.minutes)}
                </span>
                {trip.delay.reason && `: ${trip.delay.reason}`}. It was due to leave at{" "}
                {formatDate(trip.delay.departsAt, "time")}.
              </p>
            )}
            {trip.autoClosed && (
              <p className="border-t px-5 py-4">
                <span className="font-medium">Closed automatically.</span> Nobody started this trip
                in the app, so it may not have run.
              </p>
            )}
            {trip.position && (
              <p className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-4">
                Last seen {formatDate(trip.position.updatedAt, "time")}
                <a
                  href={mapLink(trip.position)}
                  target="_blank"
                  rel="noreferrer"
                  className={`${textLink} inline-flex items-center gap-1.5`}
                >
                  <MapPin aria-hidden className="size-4" /> Open in Google Maps
                </a>
              </p>
            )}
          </Card>
          <Seats trip={trip} />
          {trip.reports.length > 0 && (
            <Card title="Driver's reports">
              <ul className="divide-y border-t">
                {trip.reports.map((report) => (
                  <li key={report.id} className="px-5 py-4">
                    <p className="font-medium">
                      {reportNames[report.kind]}
                      {report.status === "open" && (
                        <span className="text-primary-text"> · Waiting for an answer</span>
                      )}
                    </p>
                    {report.note && <p className="mt-1">{report.note}</p>}
                    <p className="mt-1 text-muted-foreground text-xs">
                      {report.reportedBy}, {formatDate(report.createdAt, "time")}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
        <Card title="Bus and crew">
          <Facts
            facts={[
              [
                "Bus",
                trip.bus
                  ? `${trip.bus.registrationNumber} (${trip.bus.busType})`
                  : "Not chosen yet",
              ],
              ["Driver", trip.driver?.name ?? "Not chosen yet"],
              [
                "Driver's phone",
                trip.driver && (
                  <a href={`tel:${trip.driver.phone}`} className={textLink}>
                    {formatPhone(trip.driver.phone)}
                  </a>
                ),
              ],
              ["Boarding staff", trip.staff.map(({ name }) => name).join(", ") || "None"],
              ["Fare", trip.fare && formatMoney(trip.fare)],
            ]}
          />
        </Card>
      </div>
    </Page>
  );
}

function Stop({ label, city, at }: { label: string; city: string; at: string | null | undefined }) {
  return (
    <div className="min-w-0">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="mt-1 font-semibold text-lg">{city}</p>
      <p className="text-muted-foreground">{at ? formatDate(at, "time") : "Time not known"}</p>
    </div>
  );
}

function Seats({ trip }: { trip: TripDetails }) {
  const { sold, held, blocked, capacity, boarded, status } = trip;
  const free = Math.max(0, (capacity ?? 0) - sold - held - blocked);
  return (
    <Card title="Seats">
      <div className="px-5 pt-1 pb-6">
        <p className="font-bold text-2xl tabular-nums tracking-tight">
          {sold}{" "}
          <span className="font-normal text-base text-muted-foreground">
            {capacity ? `of ${capacity} sold` : "sold"}
          </span>
        </p>
        <div aria-hidden className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted">
          <div
            className="grow-bar h-full rounded-full bg-primary"
            style={{ width: `${capacity ? Math.min(100, (sold / capacity) * 100) : 0}%` }}
          />
        </div>
        <p className="mt-3 text-muted-foreground">
          {capacity ? `${free} free` : "Free seats not known"}
          {held > 0 && `, ${held} being paid for`}
          {blocked > 0 && `, ${blocked} kept back by the company`}.
          {boarded !== undefined &&
            (status === "in_progress" || status === "completed") &&
            ` ${boarded} boarded.`}
        </p>
      </div>
    </Card>
  );
}
