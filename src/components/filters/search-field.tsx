import { cn } from "cn";
import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";

interface SearchFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

/** Searches shortly after typing stops, or at once with Enter. */
export function SearchField({ label, value, onChange, className }: SearchFieldProps) {
  const [text, setText] = useState(value);
  const sent = useRef(value);
  const latest = useRef(onChange);
  latest.current = onChange;

  // The address changed by itself, for example with the back button.
  useEffect(() => {
    if (value !== sent.current) {
      sent.current = value;
      setText(value);
    }
  }, [value]);

  useEffect(() => {
    const next = text.trim();
    if (next === sent.current) return;
    const timer = setTimeout(() => {
      sent.current = next;
      latest.current(next);
    }, 300);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <search className={cn("relative w-full sm:w-72", className)}>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        className="rounded-full border-transparent bg-muted pl-10 focus-visible:bg-card dark:bg-muted"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          const next = text.trim();
          if (event.key !== "Enter" || next === sent.current) return;
          sent.current = next;
          onChange(next);
        }}
      />
    </search>
  );
}
