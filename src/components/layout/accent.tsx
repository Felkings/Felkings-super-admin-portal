import type { ReactNode } from "react";

/**
 * The login page's italic, for a few words in a large headline that welcomes or congratulates.
 * Use it sparingly. Never for page titles, tables, money or errors.
 */
export function Accent({ children }: { children: ReactNode }) {
  return (
    <em className="ml-[0.08em] font-accent font-normal text-[1.1em] tracking-[-0.035em]">
      {children}
    </em>
  );
}
