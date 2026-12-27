import { cn } from "cn";
import { Eye, EyeOff, type LucideIcon } from "lucide-react";
import { type ComponentProps, type ReactNode, useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface TextFieldProps extends ComponentProps<"input"> {
  label: string;
  error?: string;
  hint?: string;
  /** Sits at the right end of the label, such as a "Forgot password?" link. */
  labelEnd?: ReactNode;
  /** Inside the field, at the start. */
  icon?: LucideIcon;
}

export function TextField({
  label,
  error,
  hint,
  labelEnd,
  icon: Icon,
  type,
  ...props
}: TextFieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  const note = error ?? hint;

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        {labelEnd}
      </div>
      <div className="relative">
        <Input
          id={id}
          type={isPassword && visible ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          data-icon={Icon ? "" : undefined}
          className={cn("h-11", isPassword && "pr-11", Icon && "pl-11")}
          {...props}
        />
        {Icon && (
          <Icon
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
          />
        )}
        {isPassword && (
          <button
            type="button"
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
      {note && (
        <p
          id={`${id}-note`}
          className={error ? "text-destructive text-xs" : "text-muted-foreground text-xs"}
        >
          {note}
        </p>
      )}
    </div>
  );
}
