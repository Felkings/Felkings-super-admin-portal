// The backend's own shapes, from its OpenAPI file and its test server. The sample server mostly uses the contract's.
import { QueryClient } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";
import { samplePassword, session } from "@/auth";
import { createHandlers } from "@/mocks/handlers";
import { activityQuery } from "./activity";
import { cancelAnnouncement } from "./announcements";
import { bookingQuery, bookingsQuery } from "./bookings";
import {
  changeCompanyStatus,
  companiesQuery,
  companyQuery,
  updateCompany,
  updateCompanyUser,
} from "./companies";
import { customerQuery } from "./customers";
import {
  reconciliationQuery,
  setCompanyCommission,
  settlementsQuery,
  transactionsQuery,
} from "./finance";
import { busesQuery, crewQuery, suspendBus } from "./fleet";
import { submitInvite } from "./invites";
import { contentQuery, settingsQuery, updateFaqs, updateLegalText } from "./settings";
import { staffQuery, updateStaff } from "./staff";
import { createStation, stationsQuery } from "./stations";
import { tripQuery, tripsQuery } from "./trips";

const server = setupServer();
beforeAll(() => server.listen());
beforeEach(async () => {
  server.resetHandlers(...createHandlers());
  await session.login("admin@felkings.test", samplePassword);
});
afterEach(async () => {
  await session.logout().catch(() => undefined);
});
afterAll(() => server.close());

type Method = "get" | "post" | "put" | "patch";
/** Answers one address, and keeps what was sent to it. */
function answer(method: Method, path: string, reply: unknown, status = 200) {
  const sent: { url?: URL; body?: unknown } = {};
  server.use(
    http[method](`/v1${path}`, async ({ request }) => {
      sent.url = new URL(request.url);
      const text = await request.text();
      sent.body = text ? JSON.parse(text) : undefined;
      return status === 204
        ? new HttpResponse(null, { status })
        : HttpResponse.json(reply as object, { status });
    }),
  );
  return sent;
}
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const company = {
  id: "c1",
  name: "VIP",
  initials: "V",
  status: "active",
  statusReason: "",
  legalName: "VIP Ltd",
  registrationNumber: "CS1",
  phone: "+233301234567",
  email: "info@vip.example",
  address: "Accra",
  commissionPercent: "7.50",
  paystackSubaccountCode: "",
  ratingAverage: null,
  ratingCount: 0,
  createdAt: "2026-12-01T00:00:00Z",
};
const bus = {
  id: "b1",
  registration: "GT 1204-21",
  make: "Yutong",
  model: "ZK6122",
  year: 2021,
  status: "active",
  statusReason: "",
  companyId: "c1",
  companyName: "VIP",
  createdAt: "2026-12-01T00:00:00Z",
};

it("reads companies as a bare list, without owner, documents or counts", async () => {
  answer("get", "/admin/companies", [company, { ...company, id: "c2", commissionPercent: null }]);
  const page = await client().fetchQuery(companiesQuery({}));
  expect(page.total).toBe(2);
  expect(page.items[0]?.commission).toEqual({ percent: 7.5, usesDefault: false });
  expect(page.items[1]?.commission?.usesDefault).toBe(true);
  answer("get", "/admin/companies/c1", company);
  const one = await client().fetchQuery(companyQuery("c1"));
  expect(one.documents).toBeUndefined();
});

it("reads papers whose file the server has lost", async () => {
  const paper = { fileId: null, expiresOn: "2028-01-01", state: "valid" };
  answer("get", "/admin/companies/c1", {
    ...company,
    documents: [{ ...paper, type: "operating_licence" }],
  });
  expect((await client().fetchQuery(companyQuery("c1"))).documents?.[0]?.fileId).toBeNull();
  answer("get", "/admin/buses", {
    items: [{ ...bus, documents: [{ ...paper, type: "insurance" }] }],
    total: 1,
  });
  const buses = await client().fetchQuery(busesQuery({}));
  expect(buses.items[0]?.documents?.[0]?.state).toBe("valid");
});

it("sends a company's new status, commission and user action", async () => {
  const status = answer("post", "/admin/companies/c1/status", company);
  await changeCompanyStatus("c1", { action: "approve" });
  // The server refuses fields the contract doesn't list.
  expect(status.body).toEqual({ action: "approve" });
  const rate = answer("put", "/admin/companies/c1/commission", company);
  await setCompanyCommission("c1", { percent: 7.5 });
  expect(rate.body).toEqual({ percent: 7.5 });
  const action = answer("patch", "/admin/companies/c1/users/u1", {});
  await updateCompanyUser("c1", "u1", { status: "inactive" });
  expect(action.body).toEqual({ status: "inactive" });
});

it("says so when the server drops part of a change", async () => {
  answer("patch", "/admin/companies/c1", company);
  await expect(updateCompany("c1", { legalName: "New Ltd" })).rejects.toMatchObject({
    code: "not_saved",
  });
  await expect(
    updateCompany("c1", { documents: [{ type: "operating_licence", fileId: "f" }] }),
  ).rejects.toMatchObject({ code: "not_saved" });
  await expect(updateCompany("c1", { name: "VIP" })).resolves.toMatchObject({ name: "VIP" });
  answer("put", "/admin/buses/b1/suspension", { ...bus, status: "suspended" });
  await expect(suspendBus("b1", { suspended: false })).rejects.toMatchObject({ code: "not_saved" });
  // What the server really calls a suspended bus, also when asked to lift it.
  answer("put", "/admin/buses/b1/suspension", { ...bus, status: "maintenance" });
  await expect(suspendBus("b1", { suspended: false })).rejects.toMatchObject({ code: "not_saved" });
  await expect(suspendBus("b1", { suspended: true, reason: "Brakes" })).resolves.toMatchObject({
    company: { id: "c1", name: "VIP" },
  });
});

it("reads buses, and refuses results of an ignored filter", async () => {
  answer("get", "/admin/buses", { items: [bus], total: 1, next: "http://api/v1/x?cursor=abc" });
  const page = await client().fetchQuery(busesQuery({ search: "gt1204" }));
  expect(page.items[0]).toMatchObject({ registrationNumber: "GT 1204-21", company: { id: "c1" } });
  expect(page.nextCursor).toBe("abc");
  for (const filters of [{ search: "volvo" }, { documents: "expired" as const }]) {
    await expect(client().fetchQuery(busesQuery(filters))).rejects.toMatchObject({
      code: "not_filtered",
    });
  }
});

it("filters crew, and notices when the server doesn't", async () => {
  const member = {
    id: "w1",
    name: "Yaw Darko",
    phone: "+233241234567",
    role: "driver",
    status: "active",
    deactivationReason: "",
    companyId: "c1",
    companyName: "VIP",
  };
  const sent = answer("get", "/admin/crew", { items: [member], total: 1 });
  await client().fetchQuery(crewQuery({ status: "active", search: "024 123" }));
  await expect(client().fetchQuery(crewQuery({ status: "suspended" }))).rejects.toMatchObject({
    code: "not_filtered",
  });
  expect(sent.url?.searchParams.get("status")).toBe("suspended");
});

it("reads staff, and notices a role that wasn't saved", async () => {
  const person = {
    id: "p1",
    name: "Esi",
    email: "esi@example.com",
    role: "support_agent",
    status: "active",
    twoFactorEnabled: false,
    lastSeenAt: null,
    createdAt: "2026-12-01T00:00:00Z",
  };
  answer("get", "/admin/users", [person]);
  expect((await client().fetchQuery(staffQuery))[0]?.lastLoginAt).toBeNull();
  answer("patch", "/admin/users/p1", person);
  await expect(updateStaff("p1", { role: "super_admin" })).rejects.toMatchObject({
    code: "not_saved",
  });
});

it("reads and sends station positions as decimals in text", async () => {
  const station = {
    id: "accra-circle",
    slug: "accra-circle",
    name: "Circle",
    city: "Accra",
    region: "",
    address: "",
    latitude: "5.571100",
    longitude: null,
    status: "active",
    createdAt: "2026-12-01T00:00:00Z",
  };
  answer("get", "/admin/stations", { items: [station] });
  const [first] = await client().fetchQuery(stationsQuery({}));
  expect(first).toMatchObject({ latitude: 5.5711, longitude: null });
  const sent = answer("post", "/admin/stations", station);
  await createStation({ city: "Accra", name: "Circle", latitude: 5.57112345, longitude: -0.2131 });
  expect(sent.body).toMatchObject({ latitude: "5.571123", longitude: "-0.213100" });
});

it("treats unwritten terms as empty, and saves terms and FAQs at their own addresses", async () => {
  answer("get", "/admin/content", { terms: null, privacy: null, faqs: [] });
  const content = await client().fetchQuery(contentQuery);
  expect(content.terms).toEqual({ version: 0, body: "", updatedAt: null });
  const page = answer("put", "/admin/content/terms", {});
  await updateLegalText("terms", "Be kind.");
  expect(page.body).toEqual({ body: "Be kind." });
  const faqs = answer("put", "/admin/content/faqs", []);
  await updateFaqs([{ question: "Q", answer: "A", audience: "app" }]);
  expect(faqs.body).toEqual({ items: [{ question: "Q", answer: "A", audience: "app" }] });
});

it("reads settings the server hasn't filled in yet", async () => {
  answer("get", "/admin/settings", {
    seatHoldMinutes: 10,
    defaultPolicy: {},
    refundApproval: "automatic",
    payoutSchedule: {},
    support: {},
    paystackFeePercent: 1.95,
  });
  const settings = await client().fetchQuery(settingsQuery);
  expect(settings.defaultPolicy).toBeUndefined();
  expect(settings.support).toBeUndefined();
  expect(settings.paystackFeePercent).toBe(1.95);
});

it("reads the activity log, even with entries inside lists", async () => {
  const entry = {
    id: "a1",
    createdAt: "2026-12-01T00:00:00Z",
    actorType: "portal_user",
    actorId: "p1",
    actorName: "Esi",
    action: "bus.suspend",
    targetType: "Bus",
    targetId: "b1",
    ipAddress: null,
    companyId: null,
    extra: { reason: "Brakes" },
  };
  const sent = answer("get", "/admin/activity", { items: [[entry]], total: 1 });
  const page = await client().fetchQuery(activityQuery({ from: "2026-12-01" }));
  expect(page.items[0]).toMatchObject({
    user: { name: "Esi" },
    target: { type: "bus", id: "b1" },
    after: { reason: "Brakes" },
  });
  expect(sent.url?.searchParams.get("from")).toBe("2026-12-01");
  await expect(client().fetchQuery(activityQuery({ userId: "p2" }))).rejects.toMatchObject({
    code: "not_filtered",
  });
});

it("sends invitation details", async () => {
  const sent = answer("post", "/company-invites/t1", null, 204);
  await submitInvite("t1", {
    legalName: "VIP Ltd",
    registrationNumber: "CS1",
    phone: "+233301234567",
    address: "Accra",
    documents: [],
  });
  expect(sent.body).toMatchObject({ legalName: "VIP Ltd" });
});

it("logs in with only tokens after two-factor, and still refuses companies", async () => {
  await session.logout();
  answer("post", "/portal/auth/two-factor", { accessToken: "a", refreshToken: "r" });
  answer("get", "/portal/me", { id: "p9", name: "Ama", role: "super_admin" });
  await session.login("secure@felkings.test", samplePassword);
  await session.twoFactor("0b8f0a4e-1111-4222-8333-444455556666", "123456");
  expect(session.getUser()).toEqual({
    id: "p9",
    name: "Ama",
    role: "super_admin",
    email: "secure@felkings.test",
    twoFactorEnabled: true,
  });
  answer("post", "/portal/auth/logout", null, 204);
  await session.logout();
  answer("get", "/portal/me", { id: "p9", name: "Ama", role: "company_owner" });
  await session.login("secure@felkings.test", samplePassword);
  await expect(
    session.twoFactor("0b8f0a4e-1111-4222-8333-444455556666", "123456"),
  ).rejects.toMatchObject({ code: "portal_not_allowed" });
  expect(session.getUser()).toBeNull();
});

const ghs = (amount: number) => ({ amount, currency: "GHS" });
const unpaid = {
  id: "k1",
  reference: "ACC-KUM-7BVK",
  trip: {
    id: "t1",
    origin: "Accra",
    destination: "Kumasi",
    departsAt: "2027-01-03T08:00:00+00:00",
    busType: "Standard",
    status: "scheduled",
  },
  customer: { name: "John Doe", phone: "+233241234567" },
  passengers: [{ name: "John Doe", phone: "+233241234567", seatId: "1A" }],
  boardingPoint: { name: "Achimota" },
  status: "pending_payment",
  refundStatus: "none",
  total: ghs(11933),
  paymentMethod: null,
  paidAt: null,
  history: [{ at: "2026-12-31T13:16:25.426817+00:00", event: "created", by: "app_user" }],
  commission: ghs(1170),
  company: { id: "c1", name: "VIP" },
};

it("reads bookings, also before they're paid", async () => {
  answer("get", "/admin/bookings", { items: [unpaid], total: 1 });
  const page = await client().fetchQuery(bookingsQuery({}));
  expect(page.items[0]?.trip.route).toEqual({ origin: "Accra", destination: "Kumasi" });
  const sms = { channel: "sms", to: "+2332****567", template: "transactional", status: "sent" };
  const payment = { id: "x1", reference: "FK-1", amount: ghs(11933), status: "pending" };
  answer("get", "/admin/bookings/k1", { ...unpaid, payment, refunds: [], messagesSent: [sms] });
  const one = await client().fetchQuery(bookingQuery("k1"));
  expect(one).toMatchObject({ boardingPoint: "Achimota", status: "pending_payment" });
});

it("reads a late trip, where its bus was last seen, and the driver's report", async () => {
  const late = {
    id: "t1",
    company: { id: "c1", name: "VIP" },
    route: { id: "r1", origin: "Accra", destination: "Kumasi" },
    departsAt: "2027-01-02T08:30:00Z",
    timetableDepartsAt: "2027-01-02T08:00:00Z",
    status: "in_progress",
    staff: [],
    sold: 1,
    held: 0,
    blocked: 0,
    openReports: 1,
    delay: { minutes: 30, reason: "Traffic" },
    position: { latitude: 5.5, longitude: -0.2, recordedAt: "2027-01-02T09:00:00.496000Z" },
  };
  answer("get", "/admin/trips", { items: [late], total: 1 });
  const expected = {
    delay: { minutes: 30, departsAt: "2027-01-02T08:00:00Z" },
    position: { updatedAt: "2027-01-02T09:00:00.496000Z" },
  };
  expect((await client().fetchQuery(tripsQuery({}))).items[0]).toMatchObject(expected);
  const report = {
    id: "p1",
    kind: "delay",
    reason: "Traffic",
    status: "open",
    reportedBy: "VIP Driver",
    createdAt: "2027-01-02T08:10:00.000429+00:00",
  };
  answer("get", "/admin/trips/t1", { ...late, reports: [report] });
  expect(await client().fetchQuery(tripQuery("t1"))).toMatchObject({
    ...expected,
    reports: [{ note: "Traffic", reportedBy: "VIP Driver" }],
  });
});

it("reads a customer's latest bookings", async () => {
  answer("get", "/admin/customers/u1", {
    id: "u1",
    name: "Demo Traveller",
    phone: "+233200000001",
    email: null,
    status: "active",
    statusReason: "",
    bookings: 1,
    createdAt: "2026-12-31T05:09:13.657679+00:00",
    recentBookings: [
      {
        id: "k1",
        reference: "ACC-KUM-HYW3",
        status: "confirmed",
        company: "VIP",
        route: "Accra to Kumasi",
        createdAt: "2026-12-31T05:09:18.388626+00:00",
      },
    ],
  });
  const customer = await client().fetchQuery(customerQuery("u1"));
  expect(customer.recentBookings[0]).toMatchObject({ company: "VIP", route: "Accra to Kumasi" });
  expect(customer.until).toBeNull();
});

it("reads the last day of a customer's suspension", async () => {
  answer("get", "/admin/customers/u1", {
    id: "u1",
    name: "Demo Traveller",
    phone: "+233200000001",
    status: "suspended",
    statusReason: "Abuse",
    bookings: 0,
    createdAt: "2026-12-31T05:09:13.657679+00:00",
    until: "2027-01-10T23:59:59.999999+00:00",
    recentBookings: [],
  });
  expect((await client().fetchQuery(customerQuery("u1"))).until).toBe("2027-01-10");
});

it("cancels an announcement with a key, so a retry is safe", async () => {
  let key: string | null = null;
  server.use(
    http.post("/v1/admin/announcements/a1/cancel", ({ request }) => {
      key = request.headers.get("Idempotency-Key");
      return HttpResponse.json({ id: "a1", status: "cancelled" });
    }),
  );
  await cancelAnnouncement("a1", "once");
  expect(key).toBe("once");
});

it("reads payments nobody finished, and what companies are owed", async () => {
  answer("get", "/admin/transactions", {
    items: [
      {
        id: "x1",
        reference: "FK-1",
        status: "pending",
        method: null,
        amount: ghs(11933),
        paystackFee: null,
        bookings: [{ id: "k1", companyId: "c1", amount: ghs(11933), commission: ghs(1170) }],
        customer: { id: "u1", name: "John Doe" },
        createdAt: "2026-12-31T13:16:26.190990+00:00",
      },
    ],
    total: 1,
  });
  expect((await client().fetchQuery(transactionsQuery({}))).items[0]?.method).toBeNull();
  const none = ghs(0);
  const sums = { gross: none, refunds: none, commission: none, net: none };
  answer("get", "/admin/settlements", {
    items: [
      { companyId: "c1", name: "VIP", verified: false, ...sums, paidOut: none, balance: none },
    ],
  });
  const dates = { from: "2026-12-01", to: "2026-12-31" };
  const owed = await client().fetchQuery(settlementsQuery(dates));
  expect(owed.items[0]?.company).toEqual({ id: "c1", name: "VIP" });
});

it("doesn't call dates without a check a match", async () => {
  const reply = { code: "not_found", message: "No reconciliation covers this period." };
  answer("get", "/admin/reconciliation", reply, 404);
  const dates = { from: "2026-12-01", to: "2026-12-31" };
  const found = await client().fetchQuery(reconciliationQuery(dates));
  expect(found.checkedAt).toBeNull();
});
