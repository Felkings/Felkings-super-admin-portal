import {
  createFileRoute,
  Outlet,
  redirect,
  useLocation,
  useMatches,
  useNavigate,
} from "@tanstack/react-router";
import { type CSSProperties, useEffect } from "react";
import { alertsQuery } from "@/api/activity";
import { pendingCompaniesQuery } from "@/api/companies";
import { can, session, useSession } from "@/auth";
import { Header } from "@/components/layout/header";
import { NotAllowed } from "@/components/layout/messages";
import { findNavPage } from "@/components/layout/navigation";
import { Brand, SectionTabs, SidebarNav } from "@/components/layout/sidebar";
import { opening } from "@/lib/opening";
import { useMenuCollapsed } from "@/lib/sidebar";

export const Route = createFileRoute("/admin")({
  beforeLoad: ({ context: { queryClient }, location, cause }) => {
    if (!session.getUser()) throw redirect({ to: "/login", search: { returnTo: location.href } });
    // The menu and the bell are on every page.
    if (opening("approvals", cause)) queryClient.prefetchQuery(pendingCompaniesQuery);
    if (opening("notifications", cause)) queryClient.prefetchQuery(alertsQuery);
  },
  component: AdminLayout,
});

function AdminLayout() {
  const user = useSession();
  const navigate = useNavigate();
  const small = useMenuCollapsed();
  const page = useMatches({ select: (matches) => matches.at(-1)?.pathname });
  const item = findNavPage(useLocation({ select: (location) => location.pathname }));

  // Covers logging out and a session that ended by itself.
  useEffect(() => {
    if (user) return;
    navigate({ to: "/login", replace: true });
  }, [user, navigate]);

  if (!user) return null;
  const allowed = !item || can(user, item.path);

  return (
    <div
      style={{ "--menu": small ? "4.75rem" : "15rem" } as CSSProperties}
      className="min-h-dvh transition-[padding] duration-300 ease-out lg:bg-sidebar lg:py-2 lg:pr-2 lg:pl-(--menu)"
    >
      {/* The black frame. It stays still, so the white sheet keeps its round corners while scrolling. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-y-0 right-0 left-(--menu) z-30 hidden overflow-hidden transition-[left] duration-300 ease-out lg:block"
      >
        <div className="absolute inset-y-2 right-2 left-0 rounded-2xl shadow-[0_0_0_2rem_var(--sidebar)]" />
      </div>
      <a
        href="#content"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 hidden w-(--menu) flex-col overflow-hidden bg-sidebar transition-[width] duration-300 ease-out text-sidebar-foreground lg:flex">
        <div className="flex h-20 shrink-0 items-center px-[1.375rem]">
          <Brand small={small} />
        </div>
        <SidebarNav user={user} small={small} />
      </aside>
      <div className="bg-background lg:min-h-[calc(100dvh-1rem)] lg:rounded-2xl">
        <Header user={user} />
        <main id="content" tabIndex={-1} className="outline-none">
          {allowed ? (
            <>
              <SectionTabs user={user} />
              {/* Once per page, not again when its data arrives. */}
              <div key={page} className="rise">
                <Outlet />
              </div>
            </>
          ) : (
            <NotAllowed />
          )}
        </main>
      </div>
    </div>
  );
}
