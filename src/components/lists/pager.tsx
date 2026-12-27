import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const count = new Intl.NumberFormat("en-GH");

interface PagerProps {
  total: number;
  /** The cursors followed so far, newest last. Kept in the address, so Previous survives a reload. */
  trail: string[];
  nextCursor: string | undefined;
  onChange: (trail: string[]) => void;
}

/** The API pages by cursor, so there are no page numbers to jump to. */
export function Pager({ total, trail, nextCursor, onChange }: PagerProps) {
  return (
    <nav aria-label="Pages" className="flex items-center justify-between border-t px-5 py-3">
      <span className="text-muted-foreground">
        {count.format(total)} in total
        {(trail.length > 0 || nextCursor) && ` · Page ${trail.length + 1}`}
      </span>
      {(trail.length > 0 || nextCursor) && (
        <span className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={trail.length === 0}
            onClick={() => onChange(trail.slice(0, -1))}
          >
            <ChevronLeft /> Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!nextCursor}
            onClick={() => nextCursor && onChange([...trail, nextCursor])}
          >
            Next <ChevronRight />
          </Button>
        </span>
      )}
    </nav>
  );
}
