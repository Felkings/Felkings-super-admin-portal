import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface FilterBarProps {
  children: ReactNode;
  /** Given when something is filtered. */
  onClear?: () => void;
}

export function FilterBar({ children, onClear }: FilterBarProps) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2.5">
      {children}
      {onClear && (
        <Button variant="ghost" onClick={onClear}>
          Clear
        </Button>
      )}
    </div>
  );
}
