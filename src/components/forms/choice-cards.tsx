import type { ComponentProps } from "react";

interface ChoiceCardsProps extends Omit<ComponentProps<"input">, "type" | "value"> {
  legend: string;
  choices: { value: string; label: string; text: string }[];
}

/** Radio buttons with an explanation each. Spread a form's register() onto it. */
export function ChoiceCards({ legend, choices, ...input }: ChoiceCardsProps) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 font-medium">{legend}</legend>
      {choices.map((choice) => (
        <label
          key={choice.value}
          className="flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors hover:bg-muted has-checked:border-primary has-focus-visible:ring-2 has-focus-visible:ring-ring"
        >
          <input
            type="radio"
            value={choice.value}
            className="mt-0.5 size-4 shrink-0 accent-primary outline-none"
            {...input}
          />
          <span>
            <span className="block font-medium">{choice.label}</span>
            <span className="block text-muted-foreground text-xs">{choice.text}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
