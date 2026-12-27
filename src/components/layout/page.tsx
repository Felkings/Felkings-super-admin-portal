import type { ReactNode } from "react";

interface PageProps {
  title: string;
  /** The title as shown, when part of it is styled. `title` still names the browser tab. */
  heading?: ReactNode;
  description?: ReactNode;
  /** A way back, over the title. */
  above?: ReactNode;
  /** Buttons on the right. At most one of them is orange. */
  actions?: ReactNode;
  children: ReactNode;
}

export function Page({ title, heading = title, description, above, actions, children }: PageProps) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-5 pb-10 lg:px-8 lg:pt-7 lg:pb-14">
      <title>{`${title} · Felkings Super Admin`}</title>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {above}
          <h1 className="portal-title">{heading}</h1>
          {description && (
            <div className="mt-2 text-[0.9375rem] text-muted-foreground">{description}</div>
          )}
        </div>
        {actions && <div className="flex min-w-0 max-w-full flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}
