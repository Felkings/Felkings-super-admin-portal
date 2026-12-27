import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { Page } from "@/components/layout/page";
import { CompanyList } from "@/features/companies/company-list";
import { listSearch } from "@/lib/list-search";

export const Route = createFileRoute("/admin/approvals")({
  validateSearch: z.object({ trail: listSearch.trail }),
  component: ApprovalsPage,
});

function ApprovalsPage() {
  const { trail = [] } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <Page
      title="Approvals"
      description="Companies that sent their details and are waiting for a decision."
    >
      <CompanyList
        filters={{ status: "pending_review" }}
        trail={trail}
        onTrail={(next) => navigate({ search: { trail: next } })}
        empty="Nothing to review. New companies appear here when they send their details."
      />
    </Page>
  );
}
