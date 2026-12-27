import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setupServer } from "msw/node";
import { afterEach, expect, it, vi } from "vitest";
import { createHandlers } from "@/mocks/handlers";
import { queryClient, router } from "@/router";
import { session } from "./index";

const server = setupServer(...createHandlers());
afterEach(async () => {
  await session.logout();
  server.close();
  vi.unstubAllGlobals();
});
it("signs in through the platform login and loads recent bookings and revenue", async () => {
  server.listen();
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const user = userEvent.setup();
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await user.click(await screen.findByRole("button", { name: "Super admin" }));
  expect(await screen.findByText("ACC-KUM-7Q4K", {}, { timeout: 10_000 })).toBeVisible();
  expect(await screen.findByRole("button", { name: /^Revenue/ })).toBeVisible();
  view.unmount();
  await session.logout();
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  // It loads the whole portal, which is slow on a busy computer.
}, 20_000);
