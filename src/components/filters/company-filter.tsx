import { useQuery } from "@tanstack/react-query";
import { companiesQuery } from "@/api/companies";
import { FilterSelect } from "@/components/filters/filter-select";

const allCompanies = { ...companiesQuery({ limit: 100 }), staleTime: 60_000 };

/** For records that carry only a company's id. */
export function useCompanyName() {
  const companies = useQuery(allCompanies).data?.items;
  return (id: string) => companies?.find((company) => company.id === id)?.name ?? id;
}

interface CompanyFilterProps {
  value: string | undefined;
  onChange: (companyId: string | undefined) => void;
}

/** Companies that have, or had, trips. */
export function CompanyFilter({ value, onChange }: CompanyFilterProps) {
  const companies = useQuery(allCompanies).data?.items;
  return (
    <FilterSelect
      label="Company"
      all="All companies"
      value={value}
      onChange={onChange}
      options={(companies ?? [])
        .filter(({ status }) => status === "active" || status === "suspended")
        .map(({ id, name }) => ({ value: id, label: name }))}
    />
  );
}
