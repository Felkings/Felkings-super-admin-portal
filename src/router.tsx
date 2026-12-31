import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { ApiError } from "@/api/client";
import { session } from "@/auth";
import { NotFound, PageError } from "./components/layout/messages";
import { routeTree } from "./routeTree.gen";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Asking again helps when the connection or the server failed, not when it answered.
      retry: (failures, error) =>
        failures < 3 && !(error instanceof ApiError && error.status > 0 && error.status < 500),
    },
  },
});

// Cached data goes whenever a different person (or nobody) is logged in, or their role changes,
// so nothing of the last person's stays in this browser.
const identity = () => {
  const user = session.getUser();
  return user && `${user.id} ${user.role}`;
};
let current = identity();
session.subscribe(() => {
  if (identity() === current) return;
  current = identity();
  queryClient.clear();
});

export const router = createRouter({
  routeTree,
  context: { queryClient },
  scrollRestoration: true,
  // Defaults apply on the page that failed, so the sidebar and header stay.
  defaultNotFoundComponent: NotFound,
  defaultErrorComponent: PageError,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
