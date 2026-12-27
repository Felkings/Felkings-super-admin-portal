import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "@tanstack/react-router";
import { cn } from "cn";
import { companiesQuery } from "@/api/companies";
import { can, type User } from "@/auth";
import { Hint } from "@/components/ui/tooltip";
import { findNavPage, visibleNavigation } from "./navigation";

export function Brand({ small }: { small?: boolean }) {
  return (
    <span className="flex items-center gap-2.5 whitespace-nowrap font-semibold text-base">
      <img src="/favicon.svg" alt="" className="size-8" />
      <span className={cn("flex items-baseline gap-2.5", small && "sr-only")}>
        Felkings
        <span className="font-normal text-sidebar-muted text-xs">Super Admin</span>
      </span>
    </span>
  );
}

const usePage = () => findNavPage(useLocation({ select: (location) => location.pathname }));

/** Companies waiting for a decision. Nothing for people who can't decide. */
export function usePendingCompanies(user: User | null) {
  return (
    useQuery({
      ...companiesQuery({ status: "pending_review" }),
      enabled: can(user, "approvals"),
    }).data?.total ?? 0
  );
}

function PendingCount({ count, small }: { count: number; small?: boolean }) {
  return count > 0 ? (
    <span
      className={cn(
        "grid place-items-center rounded-full bg-sidebar-primary font-semibold text-black tabular-nums",
        small
          ? "absolute top-1 right-1.5 h-4 min-w-4 px-1 text-[0.625rem]"
          : "ml-auto h-5 min-w-5 px-1.5 text-xs",
      )}
    >
      <span>
        {count}
        <span className="sr-only"> to review</span>
      </span>
    </span>
  ) : null;
}

interface SidebarNavProps {
  user: User;
  /** Icons only, with the words as hints. */
  small?: boolean;
  onNavigate?: () => void;
}

/** The menu itself, shared by the desktop sidebar and the drawer on small screens. */
export function SidebarNav({ user, small = false, onNavigate }: SidebarNavProps) {
  const page = usePage();
  const pending = usePendingCompanies(user);

  return (
    <nav aria-label="Main" className="flex-1 overflow-y-auto overflow-x-hidden px-3 pt-2 pb-4">
      <ul className="grid gap-1">
        {visibleNavigation(user).map((item) => {
          const active = item.pages.some(({ path }) => path === page?.path);
          return (
            <li key={item.label}>
              <Hint text={item.label} show={small}>
                <Link
                  to={item.pages[0].path}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex h-11 items-center gap-3 whitespace-nowrap rounded-full px-4 font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-sidebar-primary",
                    active
                      ? "bg-white text-black"
                      : "text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                  )}
                >
                  <item.icon
                    aria-hidden
                    className={cn("size-5 shrink-0", active && "text-[#d85400]")}
                  />
                  <span className={cn(small && "sr-only")}>{item.label}</span>
                  {item.label === "Companies" && <PendingCount count={pending} small={small} />}
                </Link>
              </Hint>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** On phones the tabs scroll sideways, so bring the open one into view. */
const showTab = (tab: HTMLElement | null) =>
  tab?.scrollIntoView({ block: "nearest", inline: "center" });

/** The other pages of the open menu entry. */
export function SectionTabs({ user }: { user: User }) {
  const page = usePage();
  const pending = usePendingCompanies(user);
  const section = visibleNavigation(user).find((item) =>
    item.pages.some(({ path }) => path === page?.path),
  );
  if (!section || section.pages.length < 2) return null;

  return (
    <nav aria-label={section.label} className="border-b">
      <ul className="mx-auto flex max-w-7xl gap-6 overflow-x-auto px-4 lg:px-8">
        {section.pages.map(({ label, path }) => {
          const active = path === page?.path;
          return (
            <li key={path} className="shrink-0">
              <Link
                to={path}
                ref={active ? showTab : undefined}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-12 items-center gap-2 border-b-2 font-medium outline-none transition-colors focus-visible:text-primary-text",
                  active
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
                {path === "/admin/approvals" && <PendingCount count={pending} />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
