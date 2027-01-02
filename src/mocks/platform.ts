// Settings, terms and FAQs, announcements, the activity log, alerts and reports.
import { HttpResponse, http } from "msw";
import type { ActivityEntry, Alert } from "@/api/activity";
import type { Announcement, NewAnnouncement } from "@/api/announcements";
import { baseUrl } from "@/api/client";
import type { GroupBy } from "@/api/dashboard";
import type { Report } from "@/api/reports";
import type { Faq, LegalText, Settings } from "@/api/settings";
import { today } from "@/lib/dates";
import { sampleDashboard, shares } from "./data";
import type { Database } from "./operations";
import { file, json, missing, problem, type Tools } from "./tools";

const HOUR = 3_600_000;
const ghs = (amount: number) => ({ amount: Math.round(amount), currency: "GHS" as const });
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();

export function createPlatform(tools: Tools, db: Database) {
  const { account, guard, list, is, within, once } = tools;
  const admin = `${baseUrl}/admin`;

  const texts: Record<"terms" | "privacy", LegalText> = {
    terms: {
      version: 3,
      body: "Sample text. The client's real terms go here.\n\nTickets are sold by the bus companies. Each company sets its own cancellation rules, and they are shown before payment.",
      updatedAt: ago(500),
    },
    privacy: {
      version: 2,
      body: "Sample text. The client's real privacy policy goes here.\n\nWe use your name and phone number to book your seat and to tell you about your trip.",
      updatedAt: ago(900),
    },
  };
  let nextId = 100;
  let faqs: Faq[] = [
    {
      id: "faq_1",
      question: "How do I cancel my ticket?",
      answer: "Open My Tickets, choose the trip and tap Cancel. You see what you get back first.",
      audience: "customer",
    },
    {
      id: "faq_2",
      question: "Can I pay with mobile money?",
      answer: "Yes. MTN, Telecel and AT all work, and so do bank cards.",
      audience: "customer",
    },
    {
      id: "faq_3",
      question: "What if a ticket won't scan?",
      answer: "Look it up by its booking reference on the Scan tab.",
      audience: "app",
    },
  ];

  const announcements: Announcement[] = [
    {
      id: "ann_2",
      audience: "customers",
      companyIds: [],
      title: "Christmas buses",
      body: "Book early. Seats go fast in December.",
      createdAt: ago(300),
      createdBy: "Esi Boateng",
      status: "sent",
      recipients: 18_420,
    },
    {
      id: "ann_1",
      audience: "drivers",
      companyIds: ["vip"],
      title: "Harmattan driving",
      body: "Keep your lights on in the morning haze, and leave more space.",
      createdAt: ago(420),
      createdBy: "Ama Owusu",
      status: "sent",
      recipients: 64,
    },
  ];

  const booking = db.bookings[2];
  const esi = { id: "pu_1", name: "Esi Boateng", role: "super_admin" };
  const kofi = { id: "pu_2", name: "Kofi Mensah", role: "support_agent" };
  type Seed = Omit<ActivityEntry, "id" | "at" | "ip"> & { companyId?: string };
  const events: Seed[] = [
    {
      user: kofi,
      action: "booking.cancel",
      target: { type: "booking", id: booking?.id ?? "" },
      before: { status: "confirmed" },
      after: { status: "cancelled" },
      companyId: booking?.company.id,
    },
    {
      user: esi,
      action: "commission.update",
      target: { type: "company", id: "stc" },
      before: { percent: 8 },
      after: { percent: 7.5 },
      companyId: "stc",
    },
    {
      user: esi,
      action: "company.suspend",
      target: { type: "company", id: "northern" },
      before: { status: "active" },
      after: { status: "suspended", reason: "Operating licence expired." },
      companyId: "northern",
    },
    {
      user: kofi,
      action: "customer.block",
      target: { type: "customer", id: "usr_12" },
      before: { status: "active" },
      after: { status: "blocked", reason: "Repeated payment fraud" },
    },
    {
      user: esi,
      action: "payout.complete",
      target: { type: "payout", id: "pay_out_2" },
      before: { status: "scheduled" },
      after: { status: "completed", bankReference: "TRF-204074" },
      companyId: "vip",
    },
    {
      user: esi,
      action: "settings.update",
      before: { seatHoldMinutes: 8 },
      after: { seatHoldMinutes: 10 },
    },
    {
      user: kofi,
      action: "review.hide",
      target: { type: "review", id: "rev_14" },
      before: { status: "visible" },
      after: { status: "hidden", reason: "Offensive language" },
    },
  ];
  const activity = Array.from({ length: 34 }, (_, i) => ({
    ...(events[i % events.length] as Seed),
    id: `act_${200 - i}`,
    at: ago(i * 5 + 1),
    ip: `203.0.113.${10 + (i % 4)}`,
  }));

  const expiring = db.buses[5];
  const late = db.trips.find(
    ({ openReports, status }) => openReports > 0 && status !== "completed",
  );
  const alerts: Alert[] = [
    {
      id: "pn_3",
      kind: "company_review",
      title: "Golden Coast Travel sent its details",
      body: "Check the documents, then approve or reject.",
      createdAt: ago(1),
      read: false,
      target: { type: "company", id: "golden" },
    },
    {
      id: "pn_2",
      kind: "trip_report",
      title: "A driver reported a delay",
      body: late ? `${late.route.origin} to ${late.route.destination}, ${late.company.name}` : null,
      createdAt: ago(3),
      read: false,
      target: late ? { type: "trip", id: late.id } : null,
    },
    {
      id: "pn_1",
      kind: "document_expiry",
      title: "A roadworthy certificate has expired",
      body: `Bus ${expiring?.registrationNumber}, ${expiring?.company.name}`,
      createdAt: ago(30),
      read: true,
      target: { type: "bus", id: expiring?.id ?? "" },
    },
  ];

  /** Rows that always add up to the totals. */
  function report(name: string, params: URLSearchParams): Report | undefined {
    const from = params.get("from") ?? today();
    const to = params.get("to") ?? today();
    const groupBy = params.get("groupBy") ?? "day";
    const companyId = params.get("companyId");
    const part = companyId ? (shares.revenue.find(([id]) => id === companyId)?.[2] ?? 0) : 1;
    const byTime = ["day", "week", "month"].includes(groupBy);
    const base = sampleDashboard(
      { from, to, groupBy: byTime ? (groupBy as GroupBy) : "day" },
      true,
    );
    const routes = [...shares["top-routes"], ["other", "Other routes", 0.12] as const];
    const split =
      name === "top-routes" || groupBy === "route"
        ? routes
        : companyId
          ? shares.revenue
              .filter(([id]) => id === companyId)
              .map(([id, label]) => [id, label, 1] as const)
          : shares.revenue;
    const slices =
      byTime && name !== "top-routes"
        ? base.chart.map((point) => ({
            key: point.date,
            label: point.date,
            newUsers: point.newUsers,
            bookings: Math.round(point.bookings * part),
            revenue: Math.round((point.revenue?.amount ?? 0) * part),
          }))
        : split.map(([key, label, share]) => ({
            key,
            label,
            newUsers: 0,
            bookings: Math.round(base.bookings * part * share),
            revenue: Math.round((base.revenue?.amount ?? 0) * part * share),
          }));
    const sum = (key: "bookings" | "revenue" | "newUsers") =>
      slices.reduce((total, slice) => total + slice[key], 0);
    const refunded = (revenue: number) => Math.round(revenue * 0.025);

    switch (name) {
      case "revenue":
        return {
          totals: {
            revenue: ghs(sum("revenue")),
            refunds: ghs(slices.reduce((total, { revenue }) => total + refunded(revenue), 0)),
            bookings: sum("bookings"),
          },
          rows: slices.map(({ key, label, revenue, bookings }) => ({
            key,
            label,
            revenue: ghs(revenue),
            refunds: ghs(refunded(revenue)),
            bookings,
          })),
        };
      case "commission": {
        const rows = slices.map(({ key, label, revenue }) => ({
          key,
          label,
          commission: ghs(revenue * 0.08),
        }));
        return {
          totals: {
            commission: ghs(rows.reduce((total, row) => total + row.commission.amount, 0)),
          },
          rows,
        };
      }
      case "top-routes":
        return {
          totals: { bookings: sum("bookings"), revenue: ghs(sum("revenue")) },
          rows: slices.map(({ key, label, revenue, bookings }) => ({
            key,
            label,
            revenue: ghs(revenue),
            bookings,
          })),
        };
      case "occupancy": {
        const rows = slices.map(({ key, label, bookings }, i) => ({
          key,
          label,
          ticketsSold: bookings,
          occupancyPercent: 81 - i * 6,
        }));
        const seats = rows.reduce(
          (n, row) => n + row.ticketsSold / (row.occupancyPercent / 100),
          0,
        );
        return {
          totals: {
            ticketsSold: sum("bookings"),
            occupancyPercent: seats ? Math.round((sum("bookings") / seats) * 100) : 0,
          },
          rows,
        };
      }
      case "user-growth": {
        let totalUsers = 24_310;
        const rows = slices.map(({ key, label, newUsers }) => {
          totalUsers += newUsers;
          return { key, label, newUsers, totalUsers };
        });
        return { totals: { newUsers: sum("newUsers"), totalUsers }, rows };
      }
    }
  }

  return [
    http.get(`${admin}/settings`, ({ request }) => guard(request, true) ?? json(db.settings)),
    http.patch(`${admin}/settings`, async ({ request }) => {
      const refused = guard(request, true);
      if (refused) return refused;
      const change = (await request.json()) as Partial<Settings>;
      const hold = change.seatHoldMinutes;
      if (hold !== undefined && (hold < 5 || hold > 30)) {
        return problem(422, "invalid_request", "Seats can be held for 5 to 30 minutes.");
      }
      return json(Object.assign(db.settings, change));
    }),

    http.get(`${admin}/content`, ({ request }) => guard(request, true) ?? json({ ...texts, faqs })),
    http.put<{ page: string }>(`${admin}/content/:page`, async ({ request, params }) => {
      const refused = guard(request, true);
      if (refused) return refused;
      if (params.page === "faqs") {
        const { items } = (await request.json()) as { items: Omit<Faq, "id">[] };
        faqs = items.map((item) => ({ ...item, id: `faq_${nextId++}` }));
        return json(faqs);
      }
      if (params.page !== "terms" && params.page !== "privacy") return missing();
      const { body } = (await request.json()) as { body: string };
      const old = texts[params.page];
      texts[params.page] = { version: old.version + 1, body, updatedAt: ago(0) };
      return json(texts[params.page]);
    }),

    list(
      "announcements",
      () => announcements,
      () => true,
      (item) => item,
      true,
    ),
    http.post(
      `${admin}/announcements`,
      ({ request }) =>
        guard(request, true) ??
        once(request, async () => {
          const input = (await request.json()) as NewAnnouncement;
          const made: Announcement = {
            ...input,
            id: `ann_${nextId++}`,
            createdAt: ago(0),
            createdBy: account(request)?.name ?? "",
            status: input.sendAt ? "scheduled" : "sending",
            recipients: null,
          };
          announcements.unshift(made);
          return json(made, { status: 202 });
        }),
    ),
    http.post(
      `${admin}/announcements/:id/cancel`,
      ({ request, params }) =>
        guard(request, true) ??
        once(request, async () => {
          const found = announcements.find(({ id }) => id === params.id);
          if (!found) return missing();
          if (found.status !== "scheduled") {
            return problem(
              409,
              "announcement_not_cancellable",
              "Only a scheduled announcement can be cancelled.",
            );
          }
          found.status = "cancelled";
          return json(found);
        }),
    ),

    list(
      "activity",
      () => activity,
      (entry, param) =>
        is(param("userId"), entry.user.id) &&
        is(param("companyId"), entry.companyId ?? "") &&
        within(entry.at, param("from"), param("to")),
      ({ companyId: _, ...entry }) => entry,
      true,
    ),

    http.get(
      `${baseUrl}/portal/notifications`,
      ({ request }) =>
        guard(request) ??
        json({
          unreadCount: alerts.filter(({ read }) => !read).length,
          total: alerts.length,
          items: alerts,
        }),
    ),
    http.post(`${baseUrl}/portal/notifications/read`, async ({ request }) => {
      const refused = guard(request);
      if (refused) return refused;
      const { ids } = (await request.json()) as { ids?: string[] };
      for (const alert of alerts) if (!ids || ids.includes(alert.id)) alert.read = true;
      return new HttpResponse(null, { status: 204 });
    }),

    http.get<{ report: string }>(`${admin}/reports/:report`, ({ request, params }) => {
      const refused = guard(request, true);
      if (refused) return refused;
      const { searchParams } = new URL(request.url);
      const found = report(params.report, searchParams);
      if (!found) return missing();
      const format = searchParams.get("format");
      return format ? file(format, found.rows) : json(found);
    }),
  ];
}
