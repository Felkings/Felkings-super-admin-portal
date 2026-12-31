import { createRouter } from "@tanstack/react-router";
import { session } from "@/auth";
import { NotFound, PageError } from "./components/layout/messages";
import { createQueryClient } from "./lib/query-client";
import { routeTree } from "./routeTree.gen";

export const queryClient = createQueryClient();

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
  // Pointing at a link loads its page. The delay skips links the mouse only passes over.
  defaultPreload: "intent",
  defaultPreloadDelay: 80,
  // How old data may be is the query client's decision alone.
  defaultPreloadStaleTime: 0,
  // Defaults apply on the page that failed, so the sidebar and header stay.
  defaultNotFoundComponent: NotFound,
  defaultErrorComponent: PageError,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
