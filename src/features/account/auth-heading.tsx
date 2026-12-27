import type { LucideIcon } from "lucide-react";

interface AuthHeadingProps {
  title: string;
  text: string;
  /** For the steps around logging in. The login page itself has none. */
  icon?: LucideIcon;
}

export function AuthHeading({ title, text, icon: Icon }: AuthHeadingProps) {
  return (
    <div className="mb-7 max-lg:text-center">
      <title>{`${title} · Felkings Super Admin`}</title>
      {Icon && (
        <span className="mb-5 grid size-11 max-lg:mx-auto place-items-center rounded-xl bg-primary text-primary-foreground">
          <Icon aria-hidden className="size-5" />
        </span>
      )}
      <h1 className="portal-title">{title}</h1>
      <p className="mt-1.5 text-muted-foreground">{text}</p>
    </div>
  );
}
