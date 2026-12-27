import { Tooltip as TooltipPrimitive } from "radix-ui";
import { type ReactNode, useState } from "react";

interface HintProps {
  text: string;
  /** Off when the text is already on screen. */
  show?: boolean;
  children: ReactNode;
}

/** A label beside an icon while it's hovered or focused. */
export function Hint({ text, show = true, children }: HintProps) {
  const [open, setOpen] = useState(false);
  return (
    <TooltipPrimitive.Provider delayDuration={100}>
      <TooltipPrimitive.Root open={show && open} onOpenChange={setOpen}>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side="right"
            sideOffset={10}
            className="fade-in slide-in-from-left-1 z-50 animate-in rounded-full bg-foreground px-3.5 py-2 font-medium text-background text-sm shadow-lg"
          >
            {text}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
