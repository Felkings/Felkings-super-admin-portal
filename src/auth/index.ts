import { useSyncExternalStore } from "react";
import { z } from "zod";
import { ApiError, empty, type Options, request } from "@/api/client";
export const sampleAccounts = [
  { label: "Super admin", email: "admin@felkings.test" },
  { label: "Support agent", email: "support@felkings.test" },
  { label: "Two-factor", email: "secure@felkings.test" },
];
export const samplePassword = "sample-password";

const superAdminOnly = new Set([
  "approvals",
  "transactions",
  "refunds",
  "reconciliation",
  "commission",
  "payouts",
  "reports",
  "stations",
  "content",
  "announcements",
  "staff",
  "activity",
  "settings",
]);

const shared = new Set([
  "account",
  "dashboard",
  "companies",
  "bookings",
  "trips",
  "buses",
  "crew",
  "customers",
  "reviews",
  "notifications",
  "bookings.cancel",
  "bookings.override",
  "reviews.hide",
  "customers.block",
]);
const adminActions = new Set([
  "companies.approve",
  "companies.manage",
  "buses.suspend",
  "crew.suspend",
  "bookings.customRefund",
  "export",
]);
export function can(user: User | null, action: string) {
  const key = action === "/admin" ? "dashboard" : action.replace(/^\/admin\//, "");
  if (!user || !["super_admin", "support_agent"].includes(user.role)) return false;
  return (
    shared.has(key) ||
    (user.role === "super_admin" && (superAdminOnly.has(key) || adminActions.has(key)))
  );
}
const identity = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(["super_admin", "support_agent"]),
});
export type User = z.infer<typeof identity> & { twoFactorEnabled: boolean };
export type Role = User["role"];
export const profile = z.object({ user: identity, twoFactorEnabled: z.boolean() });
const tokens = z.object({ accessToken: z.string().min(1), refreshToken: z.string().min(1) });
const challenge = z.object({ twoFactorRequired: z.literal(true), challengeId: z.string() });
const loginReply = tokens.extend({ user: identity.extend({ role: z.string() }) });
type Session = {
  user: User;
  tokens: z.infer<typeof tokens>;
  renewal?: Promise<void>;
  checkProfile?: boolean;
};
let current: Session | null = null;
let generation = 0;
const listeners = new Set<() => void>();
function replace(next: Session | null) {
  generation++;
  current = next;
  for (const notify of listeners) notify();
}
function expired() {
  return new ApiError(401, "session_expired", "Please sign in again.");
}
async function signIn(path: string, body: unknown) {
  replace(null);
  const attempt = generation;
  const reply = await request(path, z.union([challenge, loginReply]), { method: "POST", body });
  if (attempt !== generation) throw expired();
  if ("twoFactorRequired" in reply) return reply;
  if (!identity.safeParse(reply.user).success)
    throw new ApiError(
      403,
      "portal_not_allowed",
      "This login is for Felkings platform staff only.",
    );
  const me = await request("/portal/me", profile, {}, reply.accessToken);
  if (attempt !== generation || me.user.id !== reply.user.id || me.user.role !== reply.user.role)
    throw expired();
  const user = { ...me.user, twoFactorEnabled: me.twoFactorEnabled };
  replace({ tokens: tokens.parse(reply), user });
  return user;
}
export function applyProfile(me: z.infer<typeof profile>) {
  if (!current || current.user.id !== me.user.id || current.user.role !== me.user.role) {
    replace(null);
    throw expired();
  }
  current.user = { ...me.user, twoFactorEnabled: me.twoFactorEnabled };
  for (const notify of listeners) notify();
  return current.user;
}
async function renew(active: Session) {
  try {
    // Keep the rotated pair if connectivity fails during the subsequent profile check.
    if (!active.checkProfile) {
      active.tokens = await request("/portal/auth/refresh", tokens, {
        method: "POST",
        body: { refreshToken: active.tokens.refreshToken },
      });
      active.checkProfile = true;
    }
    const me = await request("/portal/me", profile, {}, active.tokens.accessToken);
    if (current !== active) throw expired();
    applyProfile(me);
    active.checkProfile = false;
  } catch (error) {
    if (current === active && error instanceof ApiError && [400, 401, 403].includes(error.status))
      replace(null);
    throw error;
  } finally {
    active.renewal = undefined;
  }
}
export async function authenticated<T>(
  path: string,
  schema: z.ZodType<T>,
  options: Options = {},
): Promise<T> {
  const active = current;
  if (!active) throw expired();
  for (let attempt = 0; ; attempt++) {
    if (active.checkProfile || active.renewal) {
      active.renewal ??= renew(active);
      await active.renewal;
    }
    if (current !== active) throw expired();
    const pair = active.tokens;
    try {
      const value = await request(path, schema, options, pair.accessToken);
      if (current !== active) throw expired();
      return value;
    } catch (error) {
      if (current !== active || !(error instanceof ApiError) || error.status !== 401) throw error;
      if (attempt) {
        replace(null);
        throw error;
      }
      if (pair === active.tokens) {
        active.renewal ??= renew(active);
        await active.renewal;
      }
    }
  }
}
export const session = {
  getUser: () => current?.user ?? null,
  subscribe(notify: () => void) {
    listeners.add(notify);
    return () => {
      listeners.delete(notify);
    };
  },
  // JSON refresh tokens remain in memory until the API supports browser cookies.
  async restore() {
    return current?.user ?? null;
  },
  login: (email: string, password: string) => signIn("/portal/auth/login", { email, password }),
  async twoFactor(challengeId: string, code: string) {
    const result = await signIn("/portal/auth/two-factor", { challengeId, code });
    if ("twoFactorRequired" in result) throw expired();
    return result;
  },
  async logout() {
    const active = current;
    replace(null);
    if (active)
      await request("/portal/auth/logout", empty, { method: "POST" }, active.tokens.accessToken);
  },
};
export function useSession() {
  return useSyncExternalStore(session.subscribe, session.getUser);
}
