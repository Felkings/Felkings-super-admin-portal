// Payments, refunds, reconciliation, commission and payouts. Rules follow docs/portal-api.md, section 15.
import { http } from "msw";
import { baseUrl } from "@/api/client";
import type { Difference, Payout, PayoutDetails, Transaction } from "@/api/finance";
import { addDays, lastWeek, today } from "@/lib/dates";
import type { Database } from "./operations";
import { changeSample, readSample } from "./sample";
import { file, json, missing, problem, type Tools } from "./tools";

const ghs = (amount: number) => ({ amount, currency: "GHS" as const });
const companies = [
  { id: "vip", name: "VIP Jeoun Transport" },
  { id: "stc", name: "Intercity STC" },
  { id: "2m", name: "2M Express" },
  { id: "oa", name: "O.A. Travel & Tours" },
];

export function createFinance(tools: Tools, db: Database) {
  const { account, guard, list, is, has, within, once } = tools;

  const payments = (): Transaction[] => [
    ...db.bookings.map(
      (booking, i): Transaction => ({
        id: `txn_${300 + i}`,
        reference: booking.payment?.reference ?? "",
        status: "success",
        method: booking.paymentMethod,
        amount: booking.total ?? ghs(0),
        paystackFee: ghs(Math.round((booking.total?.amount ?? 0) * 0.0195)),
        bookings: [
          {
            id: booking.id,
            companyId: booking.company.id,
            amount: booking.total ?? ghs(0),
            commission: booking.commission ?? ghs(0),
          },
        ],
        customer: booking.customer,
        createdAt: booking.paidAt ?? "",
      }),
    ),
    ...db.customers.slice(3, 9).map(
      (customer, i): Transaction => ({
        id: `txn_${400 + i}`,
        reference: `pay_${(i * 6151 + 70_001).toString(16)}`,
        status: i === 0 ? "pending" : "failed",
        method: i % 2 ? "card" : "mtn_momo",
        amount: ghs(12_500),
        paystackFee: null,
        bookings: [],
        customer: { id: customer.id, name: customer.name },
        createdAt: new Date(Date.now() - (i * 11 + 1) * 3_600_000).toISOString(),
      }),
    ),
  ];
  // The first booking of 2M Express is one half of a round trip paid together with another company.
  const transactions = payments();
  const [first, second] = [transactions[6], transactions[7]];
  if (first && second) {
    first.bookings.push(...second.bookings);
    first.amount = ghs(first.amount.amount + second.amount.amount);
    transactions.splice(7, 1);
  }
  transactions.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  /** One settled booking a day for each company, so a statement is short and adds up. */
  function earned(companyId: string, from: string, to: string) {
    const settled = db.bookings.filter(
      (booking) =>
        booking.company.id === companyId &&
        (booking.status === "completed" || booking.status === "missed"),
    );
    const lines: PayoutDetails["lines"] = [];
    let refunds = 0;
    for (let date = from; date <= to; date = addDays(date, 1)) {
      const number = Date.parse(date) / 86_400_000;
      const booking = settled[number % settled.length];
      if (!booking?.total || !booking.commission) continue;
      if (lines.some(({ bookingId }) => bookingId === booking.id)) continue;
      lines.push({
        bookingId: booking.id,
        reference: booking.reference,
        gross: booking.total,
        commission: booking.commission,
      });
      if (number % 14 === 3) refunds += 4_000;
    }
    const sum = (key: "gross" | "commission") =>
      lines.reduce((total, line) => total + line[key].amount, 0);
    const [gross, commission] = [sum("gross"), sum("commission")];
    return {
      lines,
      gross: ghs(gross),
      refunds: ghs(refunds),
      commission: ghs(commission),
      net: ghs(gross - refunds - commission),
    };
  }

  const week = lastWeek();
  let nextId = 1;
  function payout(
    company: { id: string; name: string },
    from: string,
    to: string,
    paid: boolean,
  ): PayoutDetails & Payout {
    const id = nextId++;
    return {
      id: `pay_out_${id}`,
      company,
      periodFrom: from,
      periodTo: to,
      ...earned(company.id, from, to),
      status: paid ? "completed" : "scheduled",
      paidAt: paid ? `${addDays(to, 2)}T09:00:00Z` : null,
      bankReference: paid ? `TRF-${String(204_000 + id * 37)}` : null,
    };
  }
  const payouts: (PayoutDetails & Payout)[] = [
    ...companies.slice(0, 1).map((company) => payout(company, week.from, week.to, false)),
    ...[7, 14, 21, 28].flatMap((days) =>
      companies
        .slice(0, 3)
        .map((company) =>
          payout(company, addDays(week.from, -days), addDays(week.to, -days), true),
        ),
    ),
  ];
  const brief = ({ lines: _, ...rest }: PayoutDetails & Payout): Payout => rest;

  const differences: Difference[] = [
    {
      id: "dif_1",
      kind: "missing_here",
      reference: "pay_77c1",
      paystackAmount: ghs(15_000),
      ourAmount: null,
      status: "open",
    },
    {
      id: "dif_2",
      kind: "amount_differs",
      reference: "pay_81fa",
      paystackAmount: ghs(12_500),
      ourAmount: ghs(15_000),
      status: "open",
    },
    {
      id: "dif_3",
      kind: "missing_at_paystack",
      reference: "pay_5d20",
      paystackAmount: null,
      ourAmount: ghs(8_000),
      status: "resolved",
      note: "The customer paid twice. The second payment was reversed by the bank.",
    },
  ];

  let defaultPercent = 8;
  const commission = () => ({
    defaultPercent,
    overrides: readSample()
      .companies.filter((company) => company.commission && !company.commission.usesDefault)
      .map(({ id, name, commission: rate }) => ({
        companyId: id,
        name,
        percent: rate?.percent ?? defaultPercent,
      })),
  });

  /** Refund id to the name of who decided on it. */
  const approvers = new Map<string, string>();
  const refunds = () =>
    db.bookings
      .flatMap((booking) =>
        booking.refunds.map((refund) => ({
          id: refund.id,
          bookingId: booking.id,
          reference: booking.reference,
          companyId: booking.company.id,
          amount: refund.amount ?? ghs(0),
          reason:
            booking.history.findLast(({ event }) => event === "cancelled")?.by === "customer"
              ? "customer_cancelled"
              : "platform_cancelled",
          status: refund.status,
          createdAt: refund.createdAt,
          approvedBy: approvers.get(refund.id) ?? null,
          paystackRefundId: `rf_${booking.id.slice(4)}`,
        })),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const dates = (request: Request) => {
    const { searchParams } = new URL(request.url);
    return {
      from: searchParams.get("from") ?? today(),
      to: searchParams.get("to") ?? today(),
      format: searchParams.get("format"),
    };
  };
  const plain = <Item>(item: Item) => item as object;
  const admin = `${baseUrl}/admin`;

  return [
    list(
      "transactions",
      () => transactions,
      (payment, param) =>
        is(param("status"), payment.status) &&
        is(param("method"), payment.method) &&
        (!param("companyId") ||
          payment.bookings.some(({ companyId }) => companyId === param("companyId"))) &&
        within(payment.createdAt, param("from"), param("to")) &&
        has(
          param("search"),
          payment.reference,
          ...payment.bookings.map(
            ({ id }) => db.bookings.find((booking) => booking.id === id)?.reference,
          ),
        ),
      plain,
      true,
    ),

    list(
      "refunds",
      refunds,
      (refund, param) =>
        is(param("status"), refund.status) &&
        is(param("companyId"), refund.companyId) &&
        within(refund.createdAt, param("from"), param("to")),
      plain,
      true,
    ),
    http.post<{ id: string }, { decision: string }>(
      `${admin}/refunds/:id/decision`,
      ({ request, params }) =>
        guard(request, true) ??
        once(request, async () => {
          const refund = refunds().find(({ id }) => id === params.id);
          if (!refund) return missing();
          const { decision } = (await request.json()) as { decision: string };
          if (decision === "retry") {
            if (refund.status !== "processing") {
              return problem(409, "already_refunded", "Paystack already paid this refund.");
            }
            return json(refund);
          }
          if (refund.status !== "requested") {
            return problem(409, "already_decided", "Someone already decided on this refund.");
          }
          const status = decision === "approve" ? "processing" : "rejected";
          const booking = db.bookings.find(({ id }) => id === refund.bookingId);
          for (const entry of booking?.refunds ?? []) {
            if (entry.id === refund.id) entry.status = status;
          }
          if (booking) booking.refundStatus = status;
          approvers.set(refund.id, account(request)?.name ?? "");
          return json(refunds().find(({ id }) => id === refund.id));
        }),
    ),

    http.get(`${admin}/reconciliation`, ({ request }) => {
      const refused = guard(request, true);
      if (refused) return refused;
      const { from, to, format } = dates(request);
      if (format) return file(format, differences);
      const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
      return json({ checkedAt: `${today()}T03:00:00Z`, matched: days * 44, differences });
    }),
    http.post<{ id: string }, { note: string }>(
      `${admin}/reconciliation/:id/resolve`,
      async ({ request, params }) => {
        const refused = guard(request, true);
        if (refused) return refused;
        const difference = differences.find(({ id }) => id === params.id);
        if (!difference) return missing();
        return json(Object.assign(difference, { status: "resolved", ...(await request.json()) }));
      },
    ),

    http.get(`${admin}/commission`, ({ request }) => guard(request, true) ?? json(commission())),
    http.put<never, { defaultPercent: number }>(`${admin}/commission`, async ({ request }) => {
      const refused = guard(request, true);
      if (refused) return refused;
      ({ defaultPercent } = await request.json());
      changeSample((sample) => {
        for (const company of sample.companies) {
          if (company.commission?.usesDefault) company.commission.percent = defaultPercent;
        }
      });
      return json(commission());
    }),
    http.put<{ id: string }, { commissionPercent?: string; usesDefault?: true }>(
      `${admin}/companies/:id/commission`,
      async ({ request, params }) => {
        const refused = guard(request, true);
        if (refused) return refused;
        const { commissionPercent } = await request.json();
        const percent = commissionPercent === undefined ? undefined : Number(commissionPercent);
        const company = changeSample((sample) => {
          const found = sample.companies.find(({ id }) => id === params.id);
          if (found) {
            found.commission = {
              percent: percent ?? defaultPercent,
              usesDefault: percent === undefined,
            };
          }
          return found;
        });
        return company ? json(company) : missing();
      },
    ),

    http.get(`${admin}/settlements`, ({ request }) => {
      const refused = guard(request, true);
      if (refused) return refused;
      const { from, to, format } = dates(request);
      const items = companies.map((company) => {
        const { lines: _, ...amounts } = earned(company.id, from, to);
        const paidOut = payouts
          .filter(
            (entry) =>
              entry.company.id === company.id &&
              entry.status === "completed" &&
              entry.periodFrom >= from &&
              entry.periodTo <= to,
          )
          .reduce((total, entry) => total + entry.net.amount, 0);
        return {
          company,
          ...amounts,
          paidOut: ghs(paidOut),
          balance: ghs(amounts.net.amount - paidOut),
          nextPayoutOn: addDays(week.to, 9),
          verified: company.id !== "oa",
        };
      });
      return format ? file(format, items) : json({ items });
    }),

    list(
      "payouts",
      () => payouts,
      (entry, param) =>
        is(param("status"), entry.status) &&
        is(param("companyId"), entry.company.id) &&
        (!param("from") || entry.periodTo >= param("from")) &&
        (!param("to") || entry.periodFrom <= param("to")),
      brief,
      true,
    ),
    http.get<{ id: string }>(`${admin}/payouts/:id`, ({ request, params }) => {
      const refused = guard(request, true);
      if (refused) return refused;
      const found = payouts.find(({ id }) => id === params.id);
      if (!found) return missing();
      const { format } = dates(request);
      return format ? file(format, found.lines) : json(found);
    }),
    http.post<never, { companyId: string; periodFrom: string; periodTo: string }>(
      `${admin}/payouts`,
      ({ request }) =>
        guard(request, true) ??
        once(request, async () => {
          const { companyId, periodFrom, periodTo } = (await request.json()) as {
            companyId: string;
            periodFrom: string;
            periodTo: string;
          };
          const company = companies.find(({ id }) => id === companyId);
          if (!company) return missing();
          if (company.id === "oa") {
            return problem(409, "no_payout_account", "This company has no payout account yet.");
          }
          // A booking can be in one payout only.
          const overlaps = payouts.some(
            (entry) =>
              entry.company.id === companyId &&
              entry.periodFrom <= periodTo &&
              entry.periodTo >= periodFrom,
          );
          if (overlaps) {
            return problem(409, "nothing_to_pay", "These dates are already in another payout.");
          }
          const made = payout(company, periodFrom, periodTo, false);
          payouts.unshift(made);
          return json(brief(made), { status: 201 });
        }),
    ),
    http.post<{ id: string }, { paidAt: string; bankReference: string }>(
      `${admin}/payouts/:id/complete`,
      ({ request, params }) =>
        guard(request, true) ??
        once(request, async () => {
          const found = payouts.find(({ id }) => id === params.id);
          if (!found) return missing();
          if (found.status === "completed") {
            return problem(409, "already_paid", "This payout is already marked as paid.");
          }
          const { paidAt, bankReference } = (await request.json()) as {
            paidAt: string;
            bankReference: string;
          };
          return json(brief(Object.assign(found, { status: "completed", paidAt, bankReference })));
        }),
    ),
  ];
}
