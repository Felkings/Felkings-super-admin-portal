import { cn } from "cn";
import { Check, Circle } from "lucide-react";

/** Ticks each rule off while typing. */
export function PasswordChecks({ password, repeat }: { password: string; repeat: string }) {
  const checks = [
    { label: "At least 10 characters", met: password.length >= 10 },
    { label: "Both passwords match", met: password !== "" && password === repeat },
  ];
  return (
    <ul className="grid gap-2 rounded-lg bg-muted px-4 py-3 text-xs">
      {checks.map(({ label, met }) => (
        <li
          key={label}
          className={cn("flex items-center gap-2", met ? "font-medium" : "text-muted-foreground")}
        >
          {met ? (
            <Check aria-hidden className="size-3.5 text-primary-text" />
          ) : (
            <Circle aria-hidden className="size-3.5" />
          )}
          <span>
            {label} <span className="sr-only">{met ? "(done)" : "(not yet)"}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
