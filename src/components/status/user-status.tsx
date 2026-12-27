import { CircleCheck, CirclePause, Mail } from "lucide-react";
import type { StaffUser } from "@/api/staff";
import { Chip } from "@/components/status/chip";

const looks = {
  invited: { label: "Invited", icon: Mail },
  active: { label: "Active", icon: CircleCheck },
  inactive: { label: "Inactive", icon: CirclePause, tone: "stopped" },
} as const;

export function UserStatus({ status }: { status: StaffUser["status"] }) {
  return <Chip {...looks[status]} />;
}
