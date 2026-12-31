import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { companyListQuery } from "@/api/companies";
import { Page } from "@/components/layout/page";
import { CompanyList } from "@/features/companies/company-list";
import { listSearch } from "@/lib/list-search";
import { opening } from "@/lib/opening";

const pageSearch = z.object({ trail: listSearch.trail });

const pageQuery = ({ trail }: z.infer<typeof pageSearch>) =>
  companyListQuery({ status: "pending_review", cursor: trail?.at(-1) });

export const Route = createFileRoute("/admin/approvals")({
  validateSearch: pageSearch,
  beforeLoad: ({ context: { queryClient }, search, cause }) => {
    if (!opening("approvals", cause)) return;
    queryClient.prefetchQuery(pageQuery(search));
  },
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
