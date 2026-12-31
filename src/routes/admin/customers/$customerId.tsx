import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Phone } from "lucide-react";
import { useState } from "react";
import { type CustomerDetails, changeCustomerStatus, customerQuery } from "@/api/customers";
import { can, useSession } from "@/auth";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { BackLink } from "@/components/layout/back-link";
import { Card, Facts } from "@/components/layout/card";
import { Page } from "@/components/layout/page";
import { RecordPage } from "@/components/layout/record-page";
import { type Column, DataTable } from "@/components/lists/data-table";
import { rowLink } from "@/components/lists/row-link";
import { BookingStatus } from "@/components/status/booking-status";
import { Button } from "@/components/ui/button";
import { BlockDialog, CustomerStatusChip } from "@/features/customers/customer";
import { routeName } from "@/features/trips/trip";
import { formatDate } from "@/lib/dates";
import { openingRecord } from "@/lib/opening";
import { formatPhone } from "@/lib/phone";

export const Route = createFileRoute("/admin/customers/$customerId")({
  beforeLoad: ({ context: { queryClient }, params, cause }) => {
    if (openingRecord("customers", cause))
      queryClient.prefetchQuery(customerQuery(params.customerId));
  },
  component: CustomerPage,
});

function CustomerPage() {
  const { customerId } = Route.useParams();
  return (
    <RecordPage title="Customer" query={useQuery(customerQuery(customerId))}>
      {(customer) => <CustomerView customer={customer} />}
    </RecordPage>
  );
}

const columns: Column<CustomerDetails["recentBookings"][number]>[] = [
  {
    header: "Trip",
    cell: (row) => (
      <span>
        <Link to="/admin/bookings/$bookingId" params={{ bookingId: row.id }} className={rowLink}>
          {routeName(row.trip.route)}
        </Link>
        <span className="block text-muted-foreground text-xs">{row.reference}</span>
      </span>
    ),
  },
  { header: "Company", cell: (row) => row.company.name },
  { header: "Leaves", cell: (row) => formatDate(row.trip.departsAt, "time") },
  { header: "Status", cell: (row) => <BookingStatus status={row.status} /> },
];

function CustomerView({ customer }: { customer: CustomerDetails }) {
  const [open, setOpen] = useState<"block" | "allow">();
  const { status, statusReason, until } = customer;
  const close = () => setOpen(undefined);

  return (
    <Page
      title={customer.name}
      above={<BackLink to="/admin/customers">Customers</BackLink>}
      description={<CustomerStatusChip status={status} />}
      actions={
        <>
          {can(useSession(), "customers.block") &&
            (status === "active" ? (
              <Button variant="outline" onClick={() => setOpen("block")}>
                Stop from booking
              </Button>
            ) : (
              <Button variant="outline" onClick={() => setOpen("allow")}>
                Allow again
              </Button>
            ))}
          <Button asChild>
            <a href={`tel:${customer.phone}`}>
              <Phone /> Call customer
            </a>
          </Button>
        </>
      }
    >
      {status !== "active" && (
        <p className="mb-5 surface rounded-2xl px-5 py-4">
          <span className="font-medium">
            {status === "blocked" ? "Can't use the app." : "Can't use the app for now."}
          </span>{" "}
          {statusReason && `${statusReason}.`} {until && `Until ${formatDate(until)}.`}
        </p>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_20rem]">
        <Card title="Latest bookings">
          {customer.recentBookings.length ? (
            <DataTable
              caption="Latest bookings"
              columns={columns}
              rows={customer.recentBookings}
              rowKey={(row) => row.id}
            />
          ) : (
            <p className="px-5 pt-1 pb-6 text-muted-foreground">No bookings yet.</p>
          )}
        </Card>
        <Card title="Details">
          <Facts
            facts={[
              ["Phone", formatPhone(customer.phone)],
              ["Email", customer.email],
              ["Joined", formatDate(customer.createdAt)],
              ["Bookings", String(customer.bookings)],
            ]}
          />
        </Card>
      </div>
      {open === "block" && <BlockDialog customer={customer} onClose={close} />}
      {open === "allow" && (
        <ConfirmDialog
          confirmation={{
            title: `Allow ${customer.name} again?`,
            text: "They can log in and book straight away.",
            submitLabel: "Allow again",
            run: () => changeCustomerStatus(customer.id, { status: "active" }),
            done: `${customer.name} can use the app again.`,
          }}
          refresh={["customers"]}
          onClose={close}
        />
      )}
    </Page>
  );
}
