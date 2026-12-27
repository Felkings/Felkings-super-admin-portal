import { getRouteApi, useNavigate, useSearch } from "@tanstack/react-router";
import { Menu, PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import { useState } from "react";
import type { User } from "@/auth";
import { SearchField } from "@/components/filters/search-field";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { setMenuCollapsed, useMenuCollapsed } from "@/lib/sidebar";
import { Alerts } from "./alerts";
import { Brand, SidebarNav } from "./sidebar";
import { UserMenu } from "./user-menu";

export function Header({ user }: { user: User }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const small = useMenuCollapsed();
  const bookings = useSearch({ from: "/admin/bookings/", shouldThrow: false });

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 bg-background/85 px-4 backdrop-blur-xl lg:top-2 lg:h-18 lg:rounded-t-2xl lg:px-8">
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
            <Menu />
          </Button>
        </SheetTrigger>
        <SheetContent
          side="left"
          className="w-68 gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
        >
          <SheetTitle className="flex h-16 shrink-0 items-center px-6 text-sidebar-foreground">
            <Brand />
          </SheetTitle>
          <SheetDescription className="sr-only">Pages in the admin portal</SheetDescription>
          <SidebarNav user={user} onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>
      <Button
        variant="ghost"
        size="icon"
        className="-ml-2.5 hidden text-muted-foreground lg:inline-flex"
        aria-label={small ? "Widen menu" : "Shrink menu"}
        aria-expanded={!small}
        onClick={() => setMenuCollapsed(!small)}
      >
        {small ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
      </Button>
      {bookings ? <FilterBookings value={bookings.search} /> : <FindBooking />}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <Alerts user={user} />
        <UserMenu user={user} />
      </div>
    </header>
  );
}

/** On the bookings list, the same bar filters the list as you type. */
function FilterBookings({ value = "" }: { value?: string }) {
  const navigate = getRouteApi("/admin/bookings/").useNavigate();
  return (
    <SearchField
      className="min-w-0 max-w-md flex-1 sm:w-auto [&_input]:h-11 [&_input]:text-ellipsis"
      label="Find a booking: reference, phone or name"
      value={value}
      onChange={(search) =>
        navigate({
          search: (previous) => ({ ...previous, search: search || undefined, trail: undefined }),
          replace: true,
        })
      }
    />
  );
}

/** On every page, because support uses it during calls. */
function FindBooking() {
  const navigate = useNavigate();
  return (
    <search className="min-w-0 max-w-md flex-1">
      <form
        className="relative"
        onSubmit={(event) => {
          event.preventDefault();
          const field = new FormData(event.currentTarget).get("search");
          const search = String(field ?? "").trim();
          if (!search) return;
          event.currentTarget.reset();
          navigate({ to: "/admin/bookings", search: { search } });
        }}
      >
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          name="search"
          type="search"
          autoComplete="off"
          aria-label="Find a booking by reference, phone or name"
          placeholder="Find a booking: reference, phone or name"
          className="h-11 w-full rounded-full border border-transparent bg-muted pr-4 pl-10 text-ellipsis outline-none transition-colors placeholder:text-muted-foreground hover:border-border focus-visible:border-ring focus-visible:bg-card focus-visible:ring-[3px] focus-visible:ring-ring/30"
        />
      </form>
    </search>
  );
}
