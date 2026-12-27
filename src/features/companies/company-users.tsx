import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { type Company, companyUsersQuery, updateCompanyUser } from "@/api/companies";
import type { StaffUser } from "@/api/staff";
import { type Confirmation, ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import type { Column } from "@/components/lists/data-table";
import { ListCard } from "@/components/lists/list-card";
import { RowMenu } from "@/components/lists/row-menu";
import { UserStatus } from "@/components/status/user-status";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { formatDate } from "@/lib/dates";

const columns: Column<StaffUser>[] = [
  {
    header: "Name",
    cell: (user) => (
      <>
        <span className="block font-medium">{user.name}</span>
        <span className="block text-muted-foreground text-xs">{user.email}</span>
      </>
    ),
  },
  { header: "Role", cell: (user) => (user.role === "company_owner" ? "Owner" : "Staff") },
  { header: "Status", cell: (user) => <UserStatus status={user.status} /> },
  {
    header: "Last login",
    cell: (user) => (user.lastLoginAt ? formatDate(user.lastLoginAt, "time") : "Never"),
  },
];

export function CompanyUsers({ company, canEdit }: { company: Company; canEdit: boolean }) {
  const query = useQuery(companyUsersQuery(company.id));
  const [confirmation, setConfirmation] = useState<Confirmation>();

  const askReset = (user: StaffUser) =>
    setConfirmation({
      title: `Reset ${user.name}'s password?`,
      text: `We'll email ${user.email} a link to set a new one. It works once, for 30 minutes.`,
      submitLabel: "Email a link",
      run: () => updateCompanyUser(company.id, user.id, { sendPasswordReset: true }),
      done: `A link was sent to ${user.email}.`,
    });
  const askStatus = (user: StaffUser) =>
    setConfirmation(
      user.status === "inactive"
        ? {
            title: `Reactivate ${user.name}?`,
            text: `They can log in to ${company.name} again.`,
            submitLabel: "Reactivate user",
            run: () => updateCompanyUser(company.id, user.id, { status: "active" }),
            done: `${user.name} is active again.`,
          }
        : {
            title: `Deactivate ${user.name}?`,
            text: `They're logged out now and can't log in to ${company.name} until reactivated.`,
            submitLabel: "Deactivate user",
            destructive: true,
            run: () => updateCompanyUser(company.id, user.id, { status: "inactive" }),
            done: `${user.name} was deactivated.`,
          },
    );

  return (
    <>
      <ListCard
        caption={`${company.name}'s users`}
        query={query}
        rows={query.data}
        rowKey={(user) => user.id}
        empty="No users yet. The owner gets a login when the company is approved."
        columns={
          canEdit
            ? [
                ...columns,
                {
                  header: "Actions",
                  hideHeader: true,
                  numeric: true,
                  cell: (user) => (
                    <RowMenu label={`Actions for ${user.name}`}>
                      <DropdownMenuItem onSelect={() => askReset(user)}>
                        Reset password
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => askStatus(user)}>
                        {user.status === "inactive" ? "Reactivate" : "Deactivate"}
                      </DropdownMenuItem>
                    </RowMenu>
                  ),
                },
              ]
            : columns
        }
      />
      {confirmation && (
        <ConfirmDialog
          confirmation={confirmation}
          refresh={["companies", "users", company.id]}
          onClose={() => setConfirmation(undefined)}
        />
      )}
    </>
  );
}
