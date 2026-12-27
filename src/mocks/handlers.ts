import { HttpResponse, http } from "msw";
import { z } from "zod";
import { baseUrl } from "@/api/client";
import { sampleAccounts, samplePassword, type User } from "@/auth";
import { createCompanies } from "./companies";
import { sampleDashboard } from "./data";
import { createFinance } from "./finance";
import { createOperations, seed } from "./operations";
import { createPlatform } from "./platform";
import { createTools } from "./tools";

const json = HttpResponse.json;
const ok = () => new HttpResponse(null, { status: 204 });
const error = (status: number, code: string, message: string) =>
  json({ code, message }, { status });
const denied = () => error(401, "session_expired", "Log in again.");
const wrong = () => error(422, "code_incorrect", "That code is wrong or has expired.");
const invalid = () => error(422, "invalid_request", "Check your details.");
const wrongPassword = () => error(422, "password_incorrect", "Your current password is wrong.");
const filters = z
  .object({
    from: z.iso.date(),
    to: z.iso.date(),
    groupBy: z.enum(["day", "week", "month"]).catch("day"),
  })
  .refine(({ from, to }) => from <= to && Date.parse(to) - Date.parse(from) < 3660 * 86400000);
async function fields(request: Request) {
  return z.record(z.string(), z.string()).parse(await request.json());
}
export function createHandlers() {
  const users: User[] = sampleAccounts.map(({ email }, i) => ({
    id: `pu_${i + 1}`,
    email,
    name: ["Esi Boateng", "Kofi Mensah", "Ama Owusu"][i] ?? "",
    role: i === 1 ? "support_agent" : "super_admin",
    twoFactorEnabled: i === 2,
  }));
  const passwords = new Map(users.map((u) => [u.id, samplePassword]));
  const challenges = new Map<string, { user: User; expires: number; attempts: number }>();
  const sessions = new Map<string, { user: User; refreshToken: string }>();
  const codes = new Map<string, string[]>();
  const token = (r: Request) => r.headers.get("Authorization")?.replace(/^Bearer /, "") ?? "";
  const account = (r: Request) => sessions.get(token(r))?.user;
  const profile = (user: User) => {
    const { twoFactorEnabled, ...rest } = user;
    return { user: rest, twoFactorEnabled };
  };
  function issue(user: User) {
    const accessToken = crypto.randomUUID(),
      refreshToken = crypto.randomUUID();
    sessions.set(accessToken, { user, refreshToken });
    return json({ ...profile(user), accessToken, refreshToken });
  }
  const portal = `${baseUrl}/portal`;
  const admin = `${baseUrl}/admin`;
  const tools = createTools(account);
  const db = seed();
  let resetUsed = false;
  return [
    http.post(`${portal}/auth/login`, async ({ request }) => {
      const { email, password } = await fields(request);
      const user = users.find((u) => u.email === email?.trim().toLowerCase());
      if (!user || password !== passwords.get(user.id))
        return error(401, "login_incorrect", "The email or password is wrong.");
      if (!user.twoFactorEnabled) return issue(user);
      const challengeId = crypto.randomUUID();
      challenges.set(challengeId, { user, expires: Date.now() + 300000, attempts: 0 });
      return json({ twoFactorRequired: true, challengeId });
    }),
    http.post(`${portal}/auth/two-factor`, async ({ request }) => {
      const { challengeId = "", code = "" } = await fields(request);
      const challenge = challenges.get(challengeId);
      if (!challenge || Date.now() >= challenge.expires || challenge.attempts >= 5) return wrong();
      challenge.attempts++;
      const recovery = codes.get(challenge.user.id) ?? [];
      if (code !== "123456" && !recovery.includes(code)) return wrong();
      codes.set(
        challenge.user.id,
        recovery.filter((c) => c !== code),
      );
      challenges.delete(challengeId);
      return issue(challenge.user);
    }),
    http.post(`${portal}/auth/refresh`, async ({ request }) => {
      const { refreshToken } = await fields(request);
      for (const [key, s] of sessions)
        if (s.refreshToken === refreshToken) {
          sessions.delete(key);
          return issue(s.user);
        }
      return denied();
    }),
    http.post(`${portal}/auth/logout`, ({ request }) =>
      sessions.delete(token(request)) ? ok() : denied(),
    ),
    http.post(`${portal}/auth/forgot-password`, ok),
    http.post(`${portal}/auth/set-password`, async ({ request }) => {
      const { token, password } = await fields(request);
      if (token !== "sample" || resetUsed)
        return error(410, "link_expired", "This link has expired. Ask for a new one.");
      if (!password || password.length < 10) return invalid();
      resetUsed = true;
      passwords.set("pu_1", password);
      for (const [key, s] of sessions) if (s.user.id === "pu_1") sessions.delete(key);
      return ok();
    }),
    http.get(`${portal}/me`, ({ request }) => {
      const user = account(request);
      return user ? json(profile(user)) : denied();
    }),
    http.patch(`${portal}/me`, async ({ request }) => {
      const user = account(request);
      if (!user) return denied();
      const { name, currentPassword, newPassword } = await fields(request);
      if (newPassword) {
        if (passwords.get(user.id) !== currentPassword) return wrongPassword();
        if (newPassword.length < 10) return invalid();
        passwords.set(user.id, newPassword);
      }
      if (name) user.name = name;
      return json(profile(user));
    }),
    http.post(`${portal}/me/two-factor`, async ({ request }) => {
      const user = account(request);
      if (!user) return denied();
      const { code } = await fields(request);
      const secret = "JBSWY3DPEHPK3PXP";
      if (code === undefined)
        return json({
          secret,
          otpauthUrl: `otpauth://totp/Felkings:${user.email}?secret=${secret}`,
        });
      if (code !== "123456") return wrong();
      user.twoFactorEnabled = true;
      const recoveryCodes = [
        "7K4M-Q2XP",
        "9TRW-H6LA",
        "3NVC-Y8JE",
        "5BGD-M1SK",
        "8FZU-R4WT",
        "2PXH-C7NQ",
      ];
      codes.set(user.id, recoveryCodes);
      return json({ recoveryCodes });
    }),
    http.delete(`${portal}/me/two-factor`, async ({ request }) => {
      const user = account(request);
      if (!user) return denied();
      if ((await fields(request)).password !== passwords.get(user.id)) return wrongPassword();
      user.twoFactorEnabled = false;
      codes.delete(user.id);
      return ok();
    }),
    http.get(`${admin}/dashboard`, ({ request }) => {
      const user = account(request);
      if (!user) return denied();
      const input = filters.safeParse(Object.fromEntries(new URL(request.url).searchParams));
      return input.success
        ? json(sampleDashboard(input.data, user.role === "super_admin"))
        : invalid();
    }),
    ...createCompanies(tools),
    ...createOperations(tools, db),
    ...createFinance(tools, db),
    ...createPlatform(tools, db),
  ];
}
