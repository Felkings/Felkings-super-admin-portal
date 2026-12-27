import { cn } from "cn";
import type { ReactNode } from "react";

interface CardProps {
  title: string;
  /** A link or button at the right of the title. */
  end?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Card({ title, end, className, children }: CardProps) {
  return (
    <section
      aria-label={title}
      className={cn(
        "min-w-0 overflow-hidden surface rounded-2xl sm:[&_[data-slot=table-container]]:px-2 sm:[&_[data-slot=table-container]]:pb-1",
        className,
      )}
    >
      <div className="flex min-h-16 items-center justify-between gap-4 px-5 pt-1.5">
        <h2 className="font-semibold text-[1.0625rem] tracking-[-0.02em]">{title}</h2>
        {end}
      </div>
      {children}
    </section>
  );
}

/** Labels with their values. Empty ones say so. */
export function Facts({ facts, className }: { facts: [string, ReactNode][]; className?: string }) {
  return (
    <dl className={cn("grid gap-5 px-5 pt-1 pb-6", className)}>
      {facts.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-muted-foreground text-xs">{label}</dt>
          <dd className="mt-1 break-words font-medium">{value || "Not provided"}</dd>
        </div>
      ))}
    </dl>
  );
}
