import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { type StaffUser, staffQuery, updateStaff } from "@/api/staff";
import { useSession } from "@/auth";
import { type Confirmation, ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { Page } from "@/components/layout/page";
import type { Column } from "@/components/lists/data-table";
import { ListCard } from "@/components/lists/list-card";
import { RowMenu } from "@/components/lists/row-menu";
import { UserStatus } from "@/components/status/user-status";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { lastLogin } from "@/features/staff/last-login";
import { StaffDialog } from "@/features/staff/staff-dialog";
import { opening } from "@/lib/opening";

export const Route = createFileRoute("/admin/staff")({
  beforeLoad: ({ context: { queryClient }, cause }) => {
    if (!opening("staff", cause)) return;
    queryClient.prefetchQuery(staffQuery);
  },
  component: StaffPage,
});

const confirmations = {
  resendInvite: (user: StaffUser): Confirmation => ({
    title: `Send ${user.name} a new invitation?`,
    text: `We'll email ${user.email} a new link to set a password.`,
    submitLabel: "Send invitation",
    run: () => updateStaff(user.id, { resendInvite: true }),
    done: `A new invitation was sent to ${user.email}.`,
  }),
  resetTwoFactor: (user: StaffUser): Confirmation => ({
    title: `Reset ${user.name}'s two-factor login?`,
    text: "For a lost phone. Make sure it's really them asking: until they set it up again, their password alone logs them in.",
    submitLabel: "Reset two-factor",
    destructive: true,
    run: () => updateStaff(user.id, { resetTwoFactor: true }),
    done: `${user.name}'s two-factor login was reset.`,
  }),
  deactivate: (user: StaffUser): Confirmation => ({
    title: `Deactivate ${user.name}?`,
    text: "They're logged out now and can't log in until reactivated. Their past actions stay in the activity log.",
    submitLabel: "Deactivate user",
    destructive: true,
    run: () => updateStaff(user.id, { status: "inactive" }),
    done: `${user.name} was deactivated.`,
  }),
  reactivate: (user: StaffUser): Confirmation => ({
    title: `Reactivate ${user.name}?`,
    text: "They can log in again with the same role.",
    submitLabel: "Reactivate user",
    run: () => updateStaff(user.id, { status: "active" }),
    done: `${user.name} is active again.`,
  }),
};

function StaffPage() {
  const me = useSession();
  const query = useQuery(staffQuery);
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const [editing, setEditing] = useState<StaffUser | "new">();

  const columns: Column<StaffUser>[] = [
    {
      header: "Name",
      cell: (user) => (
        <>
          <span className="block font-medium">
            {user.name}
            {user.id === me?.id && (
              <span className="font-normal text-muted-foreground"> (you)</span>
            )}
          </span>
          <span className="block text-muted-foreground text-xs">{user.email}</span>
        </>
      ),
    },
    {
      header: "Role",
      cell: (user) => (user.role === "super_admin" ? "Super admin" : "Support agent"),
    },
    { header: "Status", cell: (user) => <UserStatus status={user.status} /> },
    { header: "Two-factor", cell: (user) => (user.twoFactorEnabled ? "On" : "Off") },
    {
      header: "Last login",
      cell: (user) => lastLogin(user),
    },
    {
      header: "Actions",
      hideHeader: true,
      numeric: true,
      cell: (user) => {
        const ask = (key: keyof typeof confirmations) => () =>
          setConfirmation(confirmations[key](user));
        return (
          // Your own name and two-factor are under My account; nobody locks themselves out here.
          user.id !== me?.id && (
            <RowMenu label={`Actions for ${user.name}`}>
              <DropdownMenuItem onSelect={() => setEditing(user)}>Edit</DropdownMenuItem>
              {user.status === "invited" && (
                <DropdownMenuItem onSelect={ask("resendInvite")}>
                  Send the invitation again
                </DropdownMenuItem>
              )}
              {user.twoFactorEnabled && (
                <DropdownMenuItem onSelect={ask("resetTwoFactor")}>
                  Reset two-factor
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onSelect={ask(user.status === "inactive" ? "reactivate" : "deactivate")}
              >
                {user.status === "inactive" ? "Reactivate" : "Deactivate"}
              </DropdownMenuItem>
            </RowMenu>
          )
        );
      },
    },
  ];

  return (
    <Page
      title="Staff users"
      description="People who work for the platform and can log in here."
      actions={
        <Button onClick={() => setEditing("new")}>
          <Plus /> Add staff user
        </Button>
      }
    >
      <ListCard
        caption="Staff users"
        query={query}
        rows={query.data}
        columns={columns}
        rowKey={(user) => user.id}
        empty="No staff users yet."
      />
      {editing && (
        <StaffDialog
          user={editing === "new" ? undefined : editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {confirmation && (
        <ConfirmDialog
          confirmation={confirmation}
          refresh={["staff"]}
          onClose={() => setConfirmation(undefined)}
        />
      )}
    </Page>
  );
}
