import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { type Booking, recentBookingsQuery } from "@/api/bookings";
import { type Column, DataTable } from "@/components/lists/data-table";
import { rowLink, textLink } from "@/components/lists/row-link";
import { BookingStatus } from "@/components/status/booking-status";
import { routeName } from "@/features/trips/trip";
import { Panel } from "./panel";

const columns: Column<Booking>[] = [
  {
    header: "Customer",
    cell: (row) => (
      <span>
        <Link to="/admin/bookings/$bookingId" params={{ bookingId: row.id }} className={rowLink}>
          {row.customer.name}
        </Link>
        <span className="block text-muted-foreground text-xs">{row.reference}</span>
      </span>
    ),
  },
  {
    header: "Trip",
    cell: ({ trip, company }) => (
      <span>
        {routeName(trip.route)}
        <span className="block text-muted-foreground text-xs">{company.name}</span>
      </span>
    ),
  },
  { header: "Status", cell: (row) => <BookingStatus status={row.status} /> },
];

export function RecentBookings() {
  const query = useQuery(recentBookingsQuery);
  return (
    <Panel
      title="Latest bookings"
      query={query}
      end={
        <Link to="/admin/bookings" className={textLink}>
          See all
        </Link>
      }
    >
      {(rows) => (
        <DataTable
          caption="Latest bookings"
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
        />
      )}
    </Panel>
  );
}
