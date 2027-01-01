import { MutationObserver, type QueryClient } from "@tanstack/react-query";
import { beforeEach, expect, test, vi } from "vitest";
import { createQueryClient } from "./query-client";

let client: QueryClient;
beforeEach(() => {
  client = createQueryClient();
});
const change = (mutationFn: () => Promise<unknown>) =>
  new MutationObserver(client, { mutationFn }).mutate().catch(() => {});

test("asks the server once for a page opened twice in a row", async () => {
  const queryFn = vi.fn(async () => "trips");
  await client.prefetchQuery({ queryKey: ["trips"], queryFn });
  await client.prefetchQuery({ queryKey: ["trips"], queryFn });
  expect(queryFn).toHaveBeenCalledTimes(1);
});

test.each(["payouts", "refunds", "content"])("always checks %s again", async (key) => {
  const queryFn = vi.fn(async () => key);
  await client.prefetchQuery({ queryKey: [key, "list"], queryFn });
  await client.prefetchQuery({ queryKey: [key, "list"], queryFn });
  expect(queryFn).toHaveBeenCalledTimes(2);
});

test.each([
  ["worked", async () => "saved"],
  ["failed", async () => Promise.reject(new Error("timeout"))],
])("a change that %s makes other pages load again, but not an open invitation", async (_, run) => {
  client.setQueryData(["trips"], "old");
  client.setQueryData(["invite", "token"], "being filled in");
  await change(run);
  expect(client.getQueryState(["trips"])?.isInvalidated).toBe(true);
  expect(client.getQueryState(["invite", "token"])?.isInvalidated).toBe(false);
});
