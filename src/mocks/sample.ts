// Sample companies, staff and locations. Changes are kept until the browser tab closes.
import type { Company } from "@/api/companies";
import type { StaffUser } from "@/api/staff";
import type { Station } from "@/api/stations";

/** Samples have everything the portal can show. */
export type SampleCompany = Company &
  Required<Pick<Company, "owner" | "documents" | "commission" | "counts">>;
type SampleStation = Station & { routes: number };

interface CompanyUser extends StaffUser {
  companyId: string;
}

export interface Sample {
  companies: SampleCompany[];
  companyUsers: CompanyUser[];
  staff: StaffUser[];
  stations: SampleStation[];
  files: Record<string, { name: string; purpose: string }>;
  nextId: number;
}

type Seed = [id: string, name: string, owner: string, status: Company["status"], buses: number];

const seeds: Seed[] = [
  ["vip", "VIP Jeoun Transport", "Ama Owusu", "active", 42],
  ["stc", "Intercity STC", "Kwame Asante", "active", 58],
  ["2m", "2M Express", "Yaw Darko", "active", 23],
  ["oa", "O.A. Travel & Tours", "Abena Sarpong", "active", 17],
  ["golden", "Golden Coast Travel", "Efua Ansah", "pending_review", 0],
  ["savannah", "Savannah Lines", "Ibrahim Alhassan", "pending_review", 0],
  ["volta", "Volta Link Coaches", "Selorm Agbeko", "invited", 0],
  ["ashanti", "Ashanti Star Transport", "Kojo Frimpong", "rejected", 0],
  ["northern", "Northern Rider", "Fati Mahama", "suspended", 9],
  ["coastal", "Coastal Shuttle", "Nana Quaye", "invited", 0],
  ["sunrise", "Sunrise Coaches", "Akosua Boadu", "suspended", 6],
  ["unity", "Unity Transport", "Daniel Tetteh", "rejected", 0],
];

const reasons: Partial<Record<Company["status"], string>> = {
  rejected: "The business registration document can't be read.",
  suspended: "Operating licence expired.",
};

function company([id, name, owner, status, buses]: Seed): SampleCompany {
  const filled = status !== "invited";
  return {
    id,
    name,
    status,
    statusReason: reasons[status] ?? null,
    owner: { id: `${id}-owner`, name: owner, email: `owner@${id}.example` },
    phone: "+233301234567",
    ...(filled && {
      legalName: `${name} Ltd`,
      registrationNumber: `CS${String(100000000 + buses * 7919 + name.length).slice(0, 9)}`,
      email: `info@${id}.example`,
      address: "Ring Road Central, Accra",
      about: "Long-distance coaches across Ghana.",
    }),
    documents: filled
      ? [
          { type: "business_registration", fileId: `${id}-registration`, state: "valid" },
          {
            type: "operating_licence",
            fileId: `${id}-licence`,
            expiresOn: status === "suspended" ? "2026-11-30" : "2027-12-31",
            state: status === "suspended" ? "expired" : "valid",
          },
        ]
      : [],
    commission: { percent: id === "stc" ? 7.5 : 8, usesDefault: id !== "stc" },
    counts: { buses, crew: buses * 2 + (buses && 3), upcomingTrips: buses * 6 },
  };
}

function seed(): Sample {
  const companies = seeds.map(company);
  return {
    companies,
    companyUsers: companies.flatMap(({ id, status, owner }) =>
      status === "active" || status === "suspended"
        ? [
            {
              ...owner,
              companyId: id,
              role: "company_owner" as const,
              status: "active" as const,
              lastLoginAt: "2026-12-26T08:12:00Z",
            },
            {
              id: `${id}-staff`,
              companyId: id,
              name: "Kofi Mensah",
              email: `kofi@${id}.example`,
              role: "company_staff" as const,
              status: "active" as const,
              lastLoginAt: "2026-12-24T16:40:00Z",
            },
          ]
        : [],
    ),
    staff: [
      staff("pu_1", "Esi Boateng", "admin", "super_admin", "active", false),
      staff("pu_3", "Ama Owusu", "secure", "super_admin", "active", true),
      staff("pu_2", "Kofi Mensah", "support", "support_agent", "active", false),
      staff("pu_4", "Adjoa Nyarko", "adjoa", "support_agent", "invited", false),
      staff("pu_5", "Kwesi Appiah", "kwesi", "support_agent", "inactive", false),
    ],
    stations: [
      ["accra", "Accra", "Circle", 5.5711, -0.2131, 14],
      ["kumasi", "Kumasi", "Asafo", 6.6884, -1.6163, 12],
      ["takoradi", "Takoradi", "Main station", 4.8965, -1.7554, 5],
      ["cape-coast", "Cape Coast", "Pedu Junction", 5.1315, -1.2795, 4],
      ["tamale", "Tamale", "Main station", 9.4008, -0.8393, 6],
      ["sunyani", "Sunyani", "Main station", 7.3349, -2.3123, 3],
      ["ho", "Ho", "Main station", 6.6119, 0.4703, 0],
    ].map(([id, city, name, latitude, longitude, routes]) => ({
      id,
      city,
      name,
      latitude,
      longitude,
      routes,
      status: "active",
    })) as SampleStation[],
    files: {},
    nextId: 1,
  };
}

function staff(
  id: string,
  name: string,
  mailbox: string,
  role: StaffUser["role"],
  status: StaffUser["status"],
  twoFactorEnabled: boolean,
): StaffUser {
  return {
    id,
    name,
    email: `${mailbox}@felkings.test`,
    role,
    status,
    twoFactorEnabled,
    lastLoginAt: status === "invited" ? null : "2026-12-27T09:05:00Z",
  };
}

const KEY = "felkings.sample-data";

export function readSample(): Sample {
  const saved = sessionStorage.getItem(KEY);
  return saved ? JSON.parse(saved) : seed();
}

/** Runs a change and keeps it, unless the change throws. */
export function changeSample<Result>(change: (sample: Sample) => Result): Result {
  const sample = readSample();
  const result = change(sample);
  sessionStorage.setItem(KEY, JSON.stringify(sample));
  return result;
}
