import { QueryClient } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";
import { z } from "zod";
import {
  confirmTwoFactor,
  disableTwoFactor,
  setPassword,
  startTwoFactor,
  updateMe,
} from "@/api/account";
import { recentBookingsQuery } from "@/api/bookings";
import { dashboardQuery } from "@/api/dashboard";
import { topRowsQuery } from "@/api/reports";
import { createHandlers } from "@/mocks/handlers";
import { authenticated, can, samplePassword, session } from "./index";

const server = setupServer();
beforeAll(() => server.listen());
beforeEach(() => server.resetHandlers(...createHandlers()));
afterEach(async () => {
  await session.logout().catch(() => undefined);
});
afterAll(() => server.close());
const login = (name = "admin") => session.login(`${name}@felkings.test`, samplePassword);
const range = { from: "2026-12-01", to: "2026-12-07", groupBy: "day" } as const;
it.each(["company_owner", "company_staff"])(
  "refuses %s before creating a platform session",
  async (role) => {
    server.use(
      http.post("/v1/portal/auth/login", () =>
        HttpResponse.json({
          user: { id: "1", name: "test", email: "user@example.com", role },
          accessToken: "a",
          refreshToken: "r",
        }),
      ),
    );
    await expect(login()).rejects.toMatchObject({ code: "portal_not_allowed" });
    expect(session.getUser()).toBeNull();
  },
);
it("never renews a failed login", async () => {
  let called = false;
  server.use(
    http.post("/v1/portal/auth/refresh", () => {
      called = true;
      return HttpResponse.error();
    }),
  );
  await expect(login("unknown")).rejects.toMatchObject({ status: 401, code: "login_incorrect" });
  expect(called).toBe(false);
});
it("requires a valid second factor and consumes the challenge", async () => {
  const reply = await login("secure");
  if (!("challengeId" in reply)) throw Error("Challenge required");
  expect(session.getUser()).toBeNull();
  await expect(session.twoFactor(reply.challengeId, "000000")).rejects.toMatchObject({
    code: "code_incorrect",
  });
  await session.twoFactor(reply.challengeId, "123456");
  expect(session.getUser()?.twoFactorEnabled).toBe(true);
  await session.logout();
  await expect(session.twoFactor(reply.challengeId, "123456")).rejects.toMatchObject({
    code: "code_incorrect",
  });
});
it("updates the profile and supports single-use recovery codes", async () => {
  await login();
  expect((await updateMe({ name: "Esi" })).name).toBe("Esi");
  await startTwoFactor();
  const { recoveryCodes } = await confirmTwoFactor("123456");
  expect(session.getUser()?.twoFactorEnabled).toBe(true);
  const redeemCode = async () => {
    await session.logout();
    const reply = await login();
    if (!("challengeId" in reply)) throw Error("Challenge required");
    await session.twoFactor(reply.challengeId, recoveryCodes[0] ?? "");
  };
  await redeemCode();
  await expect(redeemCode()).rejects.toMatchObject({ code: "code_incorrect" });
  const reply = await login();
  if (!("challengeId" in reply)) throw Error("Challenge required");
  await session.twoFactor(reply.challengeId, "123456");
  await disableTwoFactor(samplePassword);
  expect(session.getUser()?.twoFactorEnabled).toBe(false);
});
it("uses a reset link only once", async () => {
  const body = { token: "sample", password: "sample-new-password" };
  await setPassword(body);
  await expect(setPassword(body)).rejects.toMatchObject({ status: 410 });
  await expect(login()).rejects.toMatchObject({ status: 401 });
  await session.login("admin@felkings.test", body.password);
});
it("keeps platform totals and reports out of support responses", async () => {
  const client = new QueryClient();
  await login();
  const dashboard = await client.fetchQuery(dashboardQuery(range));
  expect(dashboard.chart).toHaveLength(7);
  expect(dashboard.revenue?.amount).toBeGreaterThan(0);
  expect(await client.fetchQuery(topRowsQuery("revenue", range))).toHaveLength(4);
  await session.logout();
  await login("support");
  expect(can(session.getUser(), "/admin/bookings")).toBe(true);
  expect(can(session.getUser(), "/admin/payouts")).toBe(false);
  const support = await client.fetchQuery(dashboardQuery(range));
  expect(support).not.toHaveProperty("revenue");
  expect(support.chart[0]).not.toHaveProperty("commission");
  expect((await client.fetchQuery(recentBookingsQuery))[0]).not.toHaveProperty("total");
  await expect(client.fetchQuery(topRowsQuery("revenue", range))).rejects.toMatchObject({
    status: 403,
  });
});
it.each([401, 503, 0])("handles renewal status %i without retry loops", async (status) => {
  await login();
  let count = 0;
  server.use(
    http.get("/v1/admin/dashboard", () => new HttpResponse(null, { status: 401 })),
    http.post("/v1/portal/auth/refresh", () => {
      count++;
      return status ? new HttpResponse(null, { status }) : HttpResponse.error();
    }),
  );
  await expect(authenticated("/admin/dashboard", z.unknown())).rejects.toMatchObject({ status });
  expect(count).toBe(1);
  expect(!!session.getUser()).toBe(status !== 401);
});
it("shares renewal and preserves idempotency keys across protected retries", async () => {
  await login();
  const seen: string[] = [];
  let original: string | null = null;
  server.use(
    http.post("/v1/admin/bookings/1/cancel", ({ request }) => {
      const token = request.headers.get("Authorization");
      original ??= token;
      seen.push(request.headers.get("Idempotency-Key") ?? "");
      return token === original
        ? new HttpResponse(null, { status: 401 })
        : HttpResponse.json({ ok: true });
    }),
  );
  await Promise.all(
    ["one", "two"].map((idempotencyKey) =>
      authenticated("/admin/bookings/1/cancel", z.object({ ok: z.literal(true) }), {
        method: "POST",
        idempotencyKey,
      }),
    ),
  );
  expect(seen.sort()).toEqual(["one", "one", "two", "two"]);
});
