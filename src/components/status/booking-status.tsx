import { CheckCheck, CircleCheck, CircleX, Clock, Hourglass } from "lucide-react";
import type { BookingStatus as Status } from "@/api/bookings";
import { Chip } from "@/components/status/chip";

const looks = {
  pending_payment: { label: "Not paid yet", icon: Hourglass },
  confirmed: { label: "Confirmed", icon: CircleCheck },
  completed: { label: "Completed", icon: CheckCheck },
  missed: { label: "Missed", icon: Clock },
  cancelled: { label: "Cancelled", icon: CircleX, tone: "stopped" },
} as const;

export function BookingStatus({ status }: { status: Status }) {
  return <Chip {...looks[status]} />;
}
