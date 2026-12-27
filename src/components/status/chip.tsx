import { cn } from "cn";
import type { LucideIcon } from "lucide-react";

interface ChipProps {
  icon: LucideIcon;
  label: string;
  /** Orange asks for attention, red is a failure or a stop. Everything normal is neutral. */
  tone?: "neutral" | "attention" | "stopped";
}

/** A status: always an icon and a word, never colour alone. */
export function Chip({ icon: Icon, label, tone = "neutral" }: ChipProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-medium text-xs",
        { neutral: "bg-muted", attention: "bg-primary/15", stopped: "bg-destructive/10" }[tone],
      )}
    >
      <Icon
        aria-hidden
        className={cn(
          "size-3.5",
          tone === "attention" && "text-primary-text",
          tone === "stopped" && "text-destructive",
        )}
      />
      {label}
    </span>
  );
}
