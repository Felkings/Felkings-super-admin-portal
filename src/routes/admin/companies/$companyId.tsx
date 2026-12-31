import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil, TriangleAlert } from "lucide-react";
import { type ReactNode, useState } from "react";
import { z } from "zod";
import { type Company, type CompanyAction, companyQuery } from "@/api/companies";
import { sampleInviteToken } from "@/api/invites";
import { can, useSession } from "@/auth";
import { Segmented } from "@/components/forms/segmented";
import { BackLink } from "@/components/layout/back-link";
import { Card } from "@/components/layout/card";
import { Page } from "@/components/layout/page";
import { RecordPage } from "@/components/layout/record-page";
import { Chip } from "@/components/status/chip";
import { Button } from "@/components/ui/button";
import { CompanyUsers } from "@/features/companies/company-users";
import { Documents } from "@/features/companies/documents";
import { EditCompanyDialog } from "@/features/companies/edit-company-dialog";
import { actionsFor, companyStatuses } from "@/features/companies/status";
import { StatusDialog } from "@/features/companies/status-dialog";
import { openingRecord } from "@/lib/opening";
import { formatPhone } from "@/lib/phone";

export const Route = createFileRoute("/admin/companies/$companyId")({
  validateSearch: z.object({ tab: z.enum(["users"]).optional().catch(undefined) }),
  beforeLoad: ({ context: { queryClient }, params, cause }) => {
    if (openingRecord("companies", cause))
      queryClient.prefetchQuery(companyQuery(params.companyId));
  },
  component: CompanyPage,
});

const actionLooks: Record<CompanyAction, { label: string; variant: "default" | "outline" }> = {
  approve: { label: "Approve", variant: "default" },
  reject: { label: "Reject", variant: "outline" },
  suspend: { label: "Suspend", variant: "outline" },
  reactivate: { label: "Reactivate", variant: "default" },
};

function CompanyPage() {
  const { companyId } = Route.useParams();
  return (
    <RecordPage title="Company" query={useQuery(companyQuery(companyId))}>
      {(company) => <CompanyDetails company={company} />}
    </RecordPage>
  );
}

function CompanyDetails({ company }: { company: Company }) {
  const inviteToken = sampleInviteToken(company);
  const user = useSession();
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [action, setAction] = useState<CompanyAction>();
  const [editing, setEditing] = useState(false);
  const canEdit = can(user, "companies.manage");

  return (
    <Page
      title={company.name}
      above={<BackLink to="/admin/companies">All companies</BackLink>}
      description={<Chip {...companyStatuses[company.status]} />}
      actions={
        canEdit && (
          <>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil /> Edit
            </Button>
            {actionsFor(company.status)
              .toReversed()
              .map((key) => (
                <Button key={key} variant={actionLooks[key].variant} onClick={() => setAction(key)}>
                  {actionLooks[key].label}
                </Button>
              ))}
          </>
        )
      }
    >
      {company.statusReason && (
        <p className="mb-4 flex gap-2.5 surface rounded-2xl px-5 py-4">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
          <span>
            <span className="font-medium">{companyStatuses[company.status].label}:</span>{" "}
            {company.statusReason}
          </span>
        </p>
      )}
      {canEdit && (company.status === "invited" || company.status === "rejected") && (
        <p className="mb-4 surface rounded-2xl px-5 py-4 text-muted-foreground">
          Waiting for {company.owner?.name ?? "the owner"} to send the company's details.
          {inviteToken && (
            <>
              {" "}
              Sample data only:{" "}
              <Link
                to="/invite/$token"
                params={{ token: inviteToken }}
                className="font-medium text-primary-text hover:underline"
              >
                open the link from the email
              </Link>
              .
            </>
          )}
        </p>
      )}

      <div className="mb-4 w-fit">
        <Segmented
          label="Section"
          value={tab ?? "details"}
          options={[
            { value: "details", label: "Details" },
            { value: "users", label: "Users" },
          ]}
          onChange={(next) =>
            navigate({ search: { tab: next === "users" ? next : undefined }, replace: true })
          }
        />
      </div>

      {tab === "users" ? (
        <CompanyUsers company={company} canEdit={canEdit} />
      ) : (
        <Overview company={company} canEdit={canEdit} />
      )}

      {action && (
        <StatusDialog company={company} action={action} onClose={() => setAction(undefined)} />
      )}
      {editing && <EditCompanyDialog company={company} onClose={() => setEditing(false)} />}
    </Page>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="mt-1 break-words font-medium">{children || "Not provided"}</dd>
    </div>
  );
}

const count = new Intl.NumberFormat("en-GH");

function Overview({ company, canEdit }: { company: Company; canEdit: boolean }) {
  const { counts, owner } = company;
  // The server may send the rate to support agents too. They don't see money.
  const commission = can(useSession(), "commission") ? company.commission : undefined;
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[1fr_20rem]">
      <div className="grid min-w-0 gap-4">
        <Card title="Company details">
          <dl className="grid gap-5 p-5 sm:grid-cols-2">
            <Fact label="Legal name">{company.legalName}</Fact>
            <Fact label="Registration number">{company.registrationNumber}</Fact>
            <Fact label="Phone">{company.phone && formatPhone(company.phone)}</Fact>
            <Fact label="Email">{company.email}</Fact>
            <Fact label="Address">{company.address}</Fact>
            <Fact label="About">{company.about}</Fact>
          </dl>
        </Card>
        <Card title="Documents">
          <Documents company={company} canEdit={canEdit} />
        </Card>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
        {counts && (
          <Card title="Activity">
            <dl className="divide-y">
              {[
                ["Buses", counts.buses],
                ["Drivers and staff", counts.crew],
                ["Upcoming trips", counts.upcomingTrips],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between px-5 py-3.5">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-semibold tabular-nums">{count.format(Number(value))}</dd>
                </div>
              ))}
            </dl>
          </Card>
        )}
        <Card title="Owner">
          <dl className="grid gap-5 p-5">
            <Fact label="Name">{owner?.name}</Fact>
            <Fact label="Email">{owner?.email}</Fact>
            {commission && (
              <Fact label="Commission">
                {commission.percent === undefined
                  ? "Platform default"
                  : `${commission.percent}%${commission.usesDefault ? " (platform default)" : ""}`}
              </Fact>
            )}
          </dl>
        </Card>
      </div>
    </div>
  );
}
