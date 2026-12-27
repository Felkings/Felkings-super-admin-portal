import { Link } from "@tanstack/react-router";
import { ChevronDown, LogOut, Moon, Sun, UserRound } from "lucide-react";
import { session, type User } from "@/auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { roleNames } from "@/features/account/roles";
import { setTheme, useTheme } from "@/lib/theme";

function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return [words[0], words.length > 1 ? words.at(-1) : ""].map((word) => word?.[0] ?? "").join("");
}

export function UserMenu({ user }: { user: User }) {
  const theme = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-lg p-1.5 text-left outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent">
        <span
          aria-hidden
          className="grid size-8 place-items-center rounded-full bg-foreground font-semibold text-background text-xs uppercase"
        >
          {initials(user.name)}
        </span>
        <span className="hidden leading-tight sm:block">
          <span className="block font-medium">{user.name}</span>
          <span className="block text-muted-foreground text-xs">{roleNames[user.role]}</span>
        </span>
        <span className="sr-only">Account menu</span>
        <ChevronDown aria-hidden className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate font-normal text-muted-foreground text-xs">
          {user.email}
        </DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link to="/admin/account">
            <UserRound /> My account
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setTheme(theme === "dark" ? "light" : "dark")}>
          {theme === "dark" ? <Sun /> : <Moon />}
          {theme === "dark" ? "Use light mode" : "Use dark mode"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          // Already logged out here, even when the server can't be told.
          onSelect={() => session.logout().catch(() => undefined)}
        >
          <LogOut /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
