import { ChevronDown } from "lucide-react";
import { type ComponentProps, useId } from "react";
import { Label } from "@/components/ui/label";

interface SelectFieldProps extends ComponentProps<"select"> {
  label: string;
  options: { value: string; label: string }[];
}

/** One choice from a list, in a form. */
export function SelectField({ label, options, ...props }: SelectFieldProps) {
  const id = useId();
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <span className="relative">
        <select
          id={id}
          className="h-11 w-full cursor-pointer appearance-none rounded-md border border-input bg-transparent pr-9 pl-3 outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
          {...props}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
      </span>
    </div>
  );
}
