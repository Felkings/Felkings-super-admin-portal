// Companies, invitations, staff users, locations and files. Rules follow docs/portal-api.md.
import { HttpResponse, http } from "msw";
import { baseUrl } from "@/api/client";
import type {
  Company,
  CompanyAction,
  CompanyStatus,
  DocumentInput,
  NewCompany,
} from "@/api/companies";
import type { StaffChange, StaffUser } from "@/api/staff";
import type { Station, StationInput } from "@/api/stations";
import { changeSample, readSample, type Sample, type SampleCompany } from "./sample";
import { json, missing, problem, type Tools } from "./tools";

const done = () => new HttpResponse(null, { status: 204 });
const expired = () => problem(410, "link_expired", "This link has expired or was already used.");

/** The statuses a company can come from to get this one. */
const results: Record<CompanyAction, CompanyStatus> = {
  approve: "active",
  reject: "rejected",
  suspend: "suspended",
  reactivate: "active",
};
const moves: Partial<Record<CompanyStatus, CompanyStatus[]>> = {
  active: ["pending_review", "suspended"],
  rejected: ["pending_review"],
  suspended: ["active"],
};

/** A refused change. Throwing it inside changeSample keeps the sample as it was. */
class Refused {
  constructor(readonly reply: Response) {}
}

export function createCompanies(tools: Tools) {
  const { guard, isAdmin, list, is, has } = tools;
  const admin = `${baseUrl}/admin`;
  const checked = (documents: DocumentInput[]) =>
    documents.map((document) => ({ ...document, state: "valid" as const }));

  /** A change by a super admin. */
  async function change<Body>(
    request: Request,
    apply: (sample: Sample, body: Body) => object | undefined,
    status = 200,
  ) {
    const refused = guard(request, true);
    if (refused) return refused;
    const body = (await request.json()) as Body;
    try {
      const result = changeSample((sample) => {
        const found = apply(sample, body);
        if (!found) throw new Refused(missing());
        return found;
      });
      return json(result, { status });
    } catch (error) {
      if (error instanceof Refused) return error.reply;
      throw error;
    }
  }
  const refuse = (status: number, code: string, message: string): never => {
    throw new Refused(problem(status, code, message));
  };
  const show = ({ commission, ...company }: SampleCompany, seesMoney: boolean) =>
    seesMoney ? { ...company, commission } : company;

  const invited = (sample: Sample, token: unknown) =>
    sample.companies.find(
      ({ id, status }) =>
        `sample-${id}` === token && (status === "invited" || status === "rejected"),
    );
  async function store(request: Request) {
    const form = await request.formData();
    const file = form.get("file") as File;
    return changeSample((sample) => {
      const id = `fil_${sample.nextId++}`;
      sample.files[id] = { name: file.name, purpose: String(form.get("purpose")) };
      return json({ id, originalName: file.name, purpose: form.get("purpose") }, { status: 201 });
    });
  }

  return [
    list(
      "companies",
      () => readSample().companies,
      (company, param) =>
        is(param("status"), company.status) &&
        has(param("search"), company.name, company.owner.name, company.owner.email),
      show,
    ),
    http.get<{ id: string }>(`${admin}/companies/:id`, ({ request, params }) => {
      const company = readSample().companies.find(({ id }) => id === params.id);
      return guard(request) ?? (company ? json(show(company, isAdmin(request))) : missing());
    }),
    http.post(`${admin}/companies`, ({ request }) =>
      change<NewCompany>(
        request,
        (sample, input) => {
          if (sample.companies.some(({ owner }) => owner.email === input.ownerEmail)) {
            refuse(409, "email_in_use", "Someone already uses that email address.");
          }
          const id = `company-${sample.nextId++}`;
          const company = {
            id,
            name: input.name,
            phone: input.ownerPhone,
            status: input.invite ? "invited" : "pending_review",
            statusReason: null,
            owner: { id: `${id}-owner`, name: input.ownerName, email: input.ownerEmail },
            documents: [],
            commission: { percent: 8, usesDefault: true },
            counts: { buses: 0, crew: 0, upcomingTrips: 0 },
          } as unknown as SampleCompany;
          sample.companies.unshift(company);
          return company;
        },
        201,
      ),
    ),
    http.patch<{ id: string }>(`${admin}/companies/:id`, ({ request, params }) =>
      change<Partial<Company> & { documents?: DocumentInput[] }>(
        request,
        (sample, { documents, ...profile }) => {
          const company = sample.companies.find(({ id }) => id === params.id);
          return (
            company &&
            Object.assign(company, profile, documents && { documents: checked(documents) })
          );
        },
      ),
    ),
    http.post<{ id: string }>(`${admin}/companies/:id/status`, ({ request, params }) =>
      change<{ action: CompanyAction; reason?: string }>(request, (sample, input) => {
        const status = results[input.action];
        const company = sample.companies.find(({ id }) => id === params.id);
        if (!company) return;
        if (!moves[status]?.includes(company.status)) {
          refuse(409, "status_changed", "Someone else already changed this company.");
        }
        if (company.status === "pending_review" && status === "active") {
          sample.companyUsers.push({
            ...company.owner,
            companyId: company.id,
            role: "company_owner",
            status: "invited",
          } as Sample["companyUsers"][number]);
        }
        return Object.assign(company, {
          status,
          statusReason: input.reason ?? null,
        });
      }),
    ),
    http.get<{ id: string }>(
      `${admin}/companies/:id/users`,
      ({ request, params }) =>
        guard(request) ??
        json({
          items: readSample().companyUsers.filter(({ companyId }) => companyId === params.id),
        }),
    ),
    http.patch<{ id: string; userId: string }>(
      `${admin}/companies/:id/users/:userId`,
      ({ request, params }) =>
        change<{ status?: "active" | "inactive"; sendPasswordReset?: true }>(
          request,
          (sample, { status }) => {
            const users = sample.companyUsers.filter(({ companyId }) => companyId === params.id);
            const user = users.find(({ id }) => id === params.userId);
            const owners = users.filter(
              ({ role, status }) => role === "company_owner" && status === "active",
            );
            if (status === "inactive" && owners.length === 1 && owners[0] === user) {
              refuse(409, "last_owner", "A company must keep one active owner.");
            }
            return user && Object.assign(user, status && { status });
          },
        ),
    ),

    http.get(`${baseUrl}/company-invites/:token`, ({ params }) => {
      const company = invited(readSample(), params.token);
      if (!company) return expired();
      const { name, owner, legalName, registrationNumber, phone, address, statusReason } = company;
      return json({
        name,
        ownerName: owner.name,
        ownerEmail: owner.email,
        legalName,
        registrationNumber,
        phone,
        address,
        reason: statusReason,
      });
    }),
    http.post(`${baseUrl}/company-invites/:token/files`, ({ request, params }) =>
      invited(readSample(), params.token) ? store(request) : expired(),
    ),
    http.post(`${baseUrl}/company-invites/:token/submit`, async ({ request, params }) => {
      const { documents, ...details } = (await request.json()) as { documents: DocumentInput[] };
      return changeSample((sample) => {
        const company = invited(sample, params.token);
        if (!company) return expired();
        Object.assign(company, details, {
          documents: checked(documents),
          status: "pending_review",
          statusReason: null,
        });
        return done();
      });
    }),

    http.post(`${baseUrl}/portal/files`, ({ request }) => guard(request) ?? store(request)),
    http.get<{ id: string }>(`${baseUrl}/portal/files/:id`, ({ request, params }) => {
      const refused = guard(request);
      if (refused) return refused;
      const name = readSample().files[params.id]?.name ?? params.id;
      const file = new Blob([`Sample document: ${name}`], { type: "text/plain" });
      return json({
        url: URL.createObjectURL(file),
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
      });
    }),

    http.get(
      `${admin}/users`,
      ({ request }) => guard(request, true) ?? json({ items: readSample().staff }),
    ),
    http.post(`${admin}/users`, ({ request }) =>
      change<Pick<StaffUser, "name" | "email" | "role">>(
        request,
        (sample, input) => {
          if (sample.staff.some(({ email }) => email === input.email)) {
            refuse(409, "email_in_use", "Someone already uses that email address.");
          }
          const user = {
            ...input,
            id: `pu_new_${sample.nextId++}`,
            status: "invited",
            twoFactorEnabled: false,
            lastLoginAt: null,
          } as StaffUser;
          sample.staff.push(user);
          return user;
        },
        201,
      ),
    ),
    http.patch<{ id: string }>(`${admin}/users/:id`, ({ request, params }) =>
      change<StaffChange>(request, (sample, { resetTwoFactor, resendInvite: _, ...input }) => {
        const user = sample.staff.find(({ id }) => id === params.id);
        if (!user) return;
        Object.assign(user, input, resetTwoFactor && { twoFactorEnabled: false });
        if (
          !sample.staff.some(({ role, status }) => role === "super_admin" && status === "active")
        ) {
          refuse(409, "last_super_admin", "One active super admin must always remain.");
        }
        return user;
      }),
    ),

    http.get(`${admin}/stations`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      return (
        guard(request, true) ??
        json({
          items: readSample().stations.filter(
            (station) =>
              is(params.get("status") ?? "", station.status) &&
              has(params.get("search") ?? "", station.city, station.name),
          ),
        })
      );
    }),
    http.post(`${admin}/stations`, ({ request }) =>
      change<StationInput>(
        request,
        (sample, input) => {
          const station = {
            ...input,
            id: `station-${sample.nextId++}`,
            routes: 0,
            status: "active" as const,
          };
          sample.stations.push(station);
          return station;
        },
        201,
      ),
    ),
    http.patch<{ id: string }>(`${admin}/stations/:id`, ({ request, params }) =>
      change<Partial<Station>>(request, (sample, input) => {
        const station = sample.stations.find(({ id }) => id === params.id);
        if (!station) return;
        if (input.status === "inactive" && station.routes > 0) {
          refuse(
            409,
            "station_in_use",
            `${station.routes} active routes use this station, so it can't be hidden.`,
          );
        }
        return Object.assign(station, input);
      }),
    ),
  ];
}
