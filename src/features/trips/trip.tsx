import { CheckCheck, CircleX, Clock, Navigation } from "lucide-react";
import type { TripStatus as Status, Trip } from "@/api/trips";
import { Chip } from "@/components/status/chip";

export const routeName = ({ origin, destination }: { origin: string; destination: string }) =>
  `${origin} to ${destination}`;

export const tripStatuses = {
  scheduled: { label: "Upcoming", icon: Clock },
  in_progress: { label: "On the road", icon: Navigation, tone: "attention" },
  completed: { label: "Arrived", icon: CheckCheck },
  cancelled: { label: "Cancelled", icon: CircleX, tone: "stopped" },
} as const;

export const TripStatus = ({ status }: { status: Status }) => <Chip {...tripStatuses[status]} />;

/** What someone should look at, in words. Only for trips that can still change. */
export function tripProblems(
  trip: Pick<Trip, "status" | "bus" | "driver" | "openReports">,
): string[] {
  if (trip.status === "completed" || trip.status === "cancelled") return [];
  return [
    !trip.bus && "No bus yet",
    !trip.driver && "No driver yet",
    trip.openReports > 0 && "Driver's report to answer",
  ].filter((problem) => problem !== false);
}

/** 60 gives "1 h late", 95 gives "1 h 35 min late". Zero means back on time. */
export function lateness(minutes: number) {
  if (minutes <= 0) return "On time again";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${[hours && `${hours} h`, rest && `${rest} min`].filter(Boolean).join(" ")} late`;
}
