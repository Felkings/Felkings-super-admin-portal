// docs/portal-api.md, section 15. Super admins only.
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { authenticated } from "@/auth";
import { ApiError, money } from "./client";
import {
  adapted,
  changed,
  companyOf,
  decimal,
  itemsOf,
  named,
  oneQuery,
  pagedQuery,
  withParams,
} from "./paged";

const time = z.iso.datetime({ offset: true });
const date = z.iso.date();

export interface DateFilters {
  from?: string;
  to?: string;
}

const transaction = z.object({
  id: z.string(),
  reference: z.string(),
  status: z.enum(["pending", "success", "failed"]),
  /** Unknown until someone pays. */
  method: z.string().nullable(),
  amount: money,
  paystackFee: money.nullish(),
  /** One payment can cover two companies. */
  bookings: z.array(
    z.object({ id: z.string(), companyId: z.string(), amount: money, commission: money }),
  ),
  customer: z.object({ id: z.string().optional(), name: z.string() }),
  createdAt: time,
});
export type Transaction = z.infer<typeof transaction>;

export interface TransactionFilters extends DateFilters {
  search?: string;
  status?: Transaction["status"];
  method?: string;
  companyId?: string;
  cursor?: string;
}
export const transactionsQuery = (filters: TransactionFilters) =>
  pagedQuery("transactions", "/admin/transactions", transaction, filters);

const refund = z.object({
  id: z.string(),
  bookingId: z.string(),
  reference: z.string(),
  companyId: z.string(),
  amount: money,
  reason: z.string(),
  status: z.enum(["requested", "processing", "refunded", "rejected"]),
  createdAt: time,
  // The contract asks for these two without naming them.
  approvedBy: z.string().nullish(),
  paystackRefundId: z.string().nullish(),
});
export type Refund = z.infer<typeof refund>;

export interface RefundFilters extends DateFilters {
  status?: Refund["status"];
  companyId?: string;
  cursor?: string;
}
export const refundsQuery = (filters: RefundFilters) =>
  pagedQuery("refunds", "/admin/refunds", refund, filters);

export const decideRefund = (
  id: string,
  body: { decision: "approve" | "reject" | "retry"; note: string },
  idempotencyKey: string,
) =>
  authenticated(`/admin/refunds/${id}/decision`, changed, { method: "POST", body, idempotencyKey });

const difference = z.object({
  id: z.string(),
  kind: z.enum(["missing_here", "missing_at_paystack", "amount_differs", "status_differs"]),
  reference: z.string(),
  paystackAmount: money.nullable(),
  ourAmount: money.nullable(),
  status: z.enum(["open", "resolved"]),
  note: z.string().nullish(),
});
export type Difference = z.infer<typeof difference>;

const reconciliation = z.object({
  /** Null when no check has run for these dates. */
  checkedAt: time.nullable(),
  matched: z.int().nonnegative(),
  differences: z.array(difference),
});
type Reconciliation = z.infer<typeof reconciliation>;

export const reconciliationQuery = (dates: Required<DateFilters>) =>
  queryOptions({
    queryKey: ["reconciliation", dates],
    queryFn: async ({ signal }): Promise<Reconciliation> => {
      try {
        return await authenticated(withParams("/admin/reconciliation", dates), reconciliation, {
          signal,
        });
      } catch (error) {
        // The server's answer when no check has run for these dates.
        if (!(error instanceof ApiError) || error.status !== 404) throw error;
        return { checkedAt: null, matched: 0, differences: [] };
      }
    },
  });

export const resolveDifference = (id: string, note: string) =>
  authenticated(`/admin/reconciliation/${id}/resolve`, changed, {
    method: "POST",
    body: { note },
  });

const commission = z.object({
  defaultPercent: decimal,
  overrides: z.array(z.object({ companyId: z.string(), name: z.string(), percent: decimal })),
});
export const commissionQuery = queryOptions({
  queryKey: ["commission"],
  queryFn: ({ signal }) => authenticated("/admin/commission", commission, { signal }),
});
export const setDefaultCommission = (defaultPercent: number) =>
  authenticated("/admin/commission", commission, { method: "PUT", body: { defaultPercent } });

/** The reply is the whole company, which the lists load again by themselves. */
export const setCompanyCommission = (
  companyId: string,
  body: { percent: number } | { usesDefault: true },
) =>
  authenticated(`/admin/companies/${companyId}/commission`, changed, {
    method: "PUT",
    body,
  });

const amounts = { gross: money, refunds: money, commission: money, net: money };
const settlementFields = z.object({
  company: named,
  ...amounts,
  paidOut: money,
  balance: money,
  nextPayoutOn: date.nullish(),
  /** Whether the company's payout account is checked. */
  verified: z.boolean(),
});
export type Settlement = z.infer<typeof settlementFields>;
const settlement = adapted(
  (raw) => companyOf({ ...raw, companyName: raw.companyName ?? raw.name }),
  settlementFields,
);

export const settlementsQuery = (dates: Required<DateFilters>) =>
  queryOptions({
    queryKey: ["payouts", "settlements", dates],
    queryFn: ({ signal }) =>
      authenticated(
        withParams("/admin/settlements", dates),
        itemsOf(settlement).transform((items) => ({ items })),
        { signal },
      ),
  });

const payout = z.object({
  id: z.string(),
  company: named,
  periodFrom: date,
  periodTo: date,
  ...amounts,
  status: z.enum(["scheduled", "completed"]),
  paidAt: time.nullish(),
  bankReference: z.string().nullish(),
});
export type Payout = z.infer<typeof payout>;
const payoutDetails = payout.extend({
  /** A statement may leave out whose it is. */
  company: named.optional(),
  lines: z.array(
    z.object({ bookingId: z.string(), reference: z.string(), gross: money, commission: money }),
  ),
});
export type PayoutDetails = z.infer<typeof payoutDetails>;

export interface PayoutFilters extends DateFilters {
  status?: Payout["status"];
  companyId?: string;
  limit?: number;
  cursor?: string;
}
export const payoutsQuery = (filters: PayoutFilters) =>
  pagedQuery("payouts", "/admin/payouts", adapted(companyOf, payout), filters);
/** Only for the count on Home. The payout pages themselves always check again. */
export const payoutsToSendQuery = {
  ...payoutsQuery({ status: "scheduled", limit: 1 }),
  staleTime: 30_000,
};
export const payoutQuery = (id: string) =>
  oneQuery("payouts", "/admin/payouts", adapted(companyOf, payoutDetails), id);

/** The server works out the amount. */
export const preparePayout = (
  body: { companyId: string; periodFrom: string; periodTo: string },
  idempotencyKey: string,
) => authenticated("/admin/payouts", changed, { method: "POST", body, idempotencyKey });

/** Records a transfer someone already made. It doesn't send money. */
export const completePayout = (
  id: string,
  body: { paidAt: string; bankReference: string },
  idempotencyKey: string,
) =>
  authenticated(`/admin/payouts/${id}/complete`, changed, { method: "POST", body, idempotencyKey });
