import { cn } from "cn";
import { useId, useState } from "react";
import { Label } from "@/components/ui/label";

interface CodeFieldProps {
  label: string;
  value: string;
  error?: string;
  autoFocus?: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
  /** All six digits are in. */
  onComplete: (value: string) => void;
}

const places = [0, 1, 2, 3, 4, 5];

/** Six boxes drawn over one real input, so pasting, autofill and screen readers just work. */
export function CodeField({
  label,
  value,
  error,
  autoFocus,
  disabled,
  onChange,
  onComplete,
}: CodeFieldProps) {
  const id = useId();
  const [focused, setFocused] = useState(false);

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <input
          id={id}
          value={value}
          inputMode="numeric"
          autoComplete="one-time-code"
          // biome-ignore lint/a11y/noAutofocus: the code is the only thing this step asks for.
          autoFocus={autoFocus}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-note` : undefined}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(event) => {
            const next = event.target.value.replace(/\D/g, "").slice(0, 6);
            onChange(next);
            if (next.length === 6 && next !== value) onComplete(next);
          }}
          // The boxes show the digits, always filled from the left.
          onSelect={(event) => {
            const input = event.currentTarget;
            if (input.selectionStart === input.selectionEnd) {
              input.setSelectionRange(input.value.length, input.value.length);
            }
          }}
          className="absolute inset-0 z-10 w-full cursor-text opacity-0"
        />
        <div aria-hidden className="grid grid-cols-6 gap-2">
          {places.map((place) => (
            <span
              key={place}
              className={cn(
                "grid h-13 place-items-center rounded-lg border border-input font-semibold text-xl tabular-nums shadow-xs transition-[border-color,box-shadow]",
                focused &&
                  place === Math.min(value.length, 5) &&
                  "border-ring ring-[3px] ring-ring/40",
                error && "border-destructive",
                disabled && "opacity-50",
              )}
            >
              {value[place]}
            </span>
          ))}
        </div>
      </div>
      {error && (
        <p id={`${id}-note`} className="text-destructive text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
