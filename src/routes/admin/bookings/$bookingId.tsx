import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Phone } from "lucide-react";
import { useState } from "react";
import { type BookingDetails, bookingQuery } from "@/api/bookings";
import { BackLink } from "@/components/layout/back-link";
import { Card, Facts } from "@/components/layout/card";
import { Page } from "@/components/layout/page";
import { RecordPage } from "@/components/layout/record-page";
import { textLink } from "@/components/lists/row-link";
import { BookingStatus } from "@/components/status/booking-status";
import { Button } from "@/components/ui/button";
import { CancelDialog } from "@/features/bookings/cancel-dialog";
import { MoveDialog, PassengerDialog, TravelledDialog } from "@/features/bookings/override-dialogs";
import {
  type BookingAction,
  bookingActions,
  byWhom,
  eventName,
  paymentMethod,
  refundWords,
} from "@/features/bookings/words";
import { routeName } from "@/features/trips/trip";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { openingRecord } from "@/lib/opening";
import { formatPhone } from "@/lib/phone";

export const Route = createFileRoute("/admin/bookings/$bookingId")({
  beforeLoad: ({ context: { queryClient }, params, cause }) => {
    if (openingRecord("bookings", cause)) queryClient.prefetchQuery(bookingQuery(params.bookingId));
  },
  component: BookingPage,
});

const actionNames: Record<BookingAction, string> = {
  cancel: "Cancel booking",
  move: "Move to another trip",
  travelled: "Mark as travelled",
  passenger: "Correct passenger",
};
const dialogs = {
  cancel: CancelDialog,
  move: MoveDialog,
  travelled: TravelledDialog,
  passenger: PassengerDialog,
};

function BookingPage() {
  const { bookingId } = Route.useParams();
  return (
    <RecordPage title="Booking" query={useQuery(bookingQuery(bookingId))}>
      {(booking) => <BookingView key={booking.id} booking={booking} />}
    </RecordPage>
  );
}

function BookingView({ booking }: { booking: BookingDetails }) {
  const [action, setAction] = useState<BookingAction>();
  const actions = bookingActions(booking);
  const Dialog = action && dialogs[action];
  const { customer, trip, refunds } = booking;

  return (
    <Page
      title={customer.name}
      above={<BackLink to="/admin/bookings">Bookings</BackLink>}
      description={
        <span className="flex flex-wrap items-center gap-2.5">
          <BookingStatus status={booking.status} />
          <span className="font-medium text-foreground">{booking.reference}</span>
          {refundWords[booking.refundStatus]}
        </span>
      }
      actions={
        <Button asChild>
          <a href={`tel:${customer.phone}`}>
            <Phone /> Call customer
          </a>
        </Button>
      }
    >
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_20rem]">
        <div className="grid min-w-0 gap-5">
          <Card
            title={routeName(trip.route)}
            end={
              <Link to="/admin/trips/$tripId" params={{ tripId: trip.id }} className={textLink}>
                See trip
              </Link>
            }
          >
            <Facts
              className="sm:grid-cols-3"
              facts={[
                ["Leaves", formatDate(trip.departsAt, "time")],
                ["Company", booking.company.name],
                ["Gets on at", booking.boardingPoint],
              ]}
            />
            {booking.otherLegId && (
              <p className="border-t px-5 py-4">
                This is one half of a round trip.{" "}
                <Link
                  to="/admin/bookings/$bookingId"
                  params={{ bookingId: booking.otherLegId }}
                  className={textLink}
                >
                  See the other half
                </Link>
              </p>
            )}
          </Card>
          <Card title={booking.passengers.length === 1 ? "Passenger" : "Passengers"}>
            <ul className="divide-y border-t">
              {booking.passengers.map((passenger) => (
                <li
                  key={`${passenger.name} ${passenger.seatId}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <span>
                    <span className="block font-medium">{passenger.name}</span>
                    <span className="block text-muted-foreground text-xs">
                      {formatPhone(passenger.phone)}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-medium">
                      {passenger.seatId ? `Seat ${passenger.seatId}` : "Free seating"}
                    </span>
                    <span className="block text-muted-foreground text-xs">
                      {booking.status !== "pending_payment" &&
                        (passenger.boarded ? "Boarded" : "Not boarded")}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="What happened">
            <ol className="px-5 pt-1 pb-5">
              {booking.history.toReversed().map((entry, index) => (
                <li
                  key={`${entry.at} ${entry.event}`}
                  className="relative pb-5 pl-6 last:pb-0 not-last:before:absolute not-last:before:top-3 not-last:before:bottom-0 not-last:before:left-[0.3125rem] not-last:before:w-0.5 not-last:before:bg-border"
                >
                  <span
                    aria-hidden
                    className={`absolute top-1 left-0 size-3 rounded-full ${index === 0 ? "bg-primary" : "bg-border"}`}
                  />
                  <p className="font-medium">{eventName(entry.event)}</p>
                  <p className="text-muted-foreground text-xs">
                    {formatDate(entry.at, "time")}, by {byWhom(entry.by)}
                  </p>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="grid min-w-0 gap-5">
          {actions.length > 0 && (
            <Card title="Help this customer">
              <ul className="grid gap-2 px-5 pt-1 pb-5">
                {actions.toReversed().map((key) => (
                  <li key={key}>
                    <Button
                      variant="outline"
                      className={`w-full justify-between ${key === "cancel" ? "text-destructive hover:text-destructive" : ""}`}
                      onClick={() => setAction(key)}
                    >
                      {actionNames[key]} <ArrowRight />
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card title="Payment">
            <Facts
              facts={[
                ...(booking.total
                  ? ([
                      [
                        booking.status === "pending_payment" ? "To pay" : "Paid",
                        formatMoney(booking.total),
                      ],
                    ] as [string, string][])
                  : []),
                ["How", booking.paymentMethod && paymentMethod(booking.paymentMethod)],
                ["When", booking.paidAt && formatDate(booking.paidAt, "time")],
                ...(booking.commission
                  ? ([["Our commission", formatMoney(booking.commission)]] as [string, string][])
                  : []),
                ...refunds.map((refund): [string, string] => [
                  refundWords[refund.status] ?? "Refund",
                  `${refund.amount ? `${formatMoney(refund.amount)}, ` : ""}${formatDate(refund.createdAt)}`,
                ]),
              ]}
            />
          </Card>
          <Card
            title="Customer"
            end={
              customer.id && (
                <Link
                  to="/admin/customers/$customerId"
                  params={{ customerId: customer.id }}
                  className={textLink}
                >
                  See customer
                </Link>
              )
            }
          >
            <Facts
              facts={[
                ["Name", customer.name],
                ["Phone", formatPhone(customer.phone)],
              ]}
            />
          </Card>
        </div>
      </div>
      {Dialog && <Dialog booking={booking} onClose={() => setAction(undefined)} />}
    </Page>
  );
}
