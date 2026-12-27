import { createLink } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ComponentProps } from "react";

function Anchor({ children, ...props }: ComponentProps<"a">) {
  return (
    <a
      {...props}
      className="mb-3 inline-flex items-center gap-1.5 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ArrowLeft aria-hidden className="size-4" /> {children}
    </a>
  );
}

/** Over a record's title, back to its list. */
export const BackLink = createLink(Anchor);
