import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import { Toaster } from "sonner";
import { session } from "@/auth";
import { useTheme } from "@/lib/theme";

let restored: Promise<unknown> | undefined;

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Once per page load, before any route decides whether someone is logged in.
  beforeLoad: async () => {
    restored ??= session.restore();
    await restored;
  },
  component: Root,
});

function Root() {
  return (
    <>
      <Outlet />
      <Toaster theme={useTheme()} position="bottom-right" />
    </>
  );
}
