import "@fontsource-variable/geist";
import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import { Brand } from "@/components/layout/sidebar";
import { RouteMap } from "@/features/account/route-map";

export const Route = createFileRoute("/_auth")({ component: AuthLayout });

/** The portal's own frame: black around a white sheet, so logging in feels like walking inside. */
function AuthLayout() {
  const path = useLocation({ select: (location) => location.pathname });
  return (
    <div className="auth-backdrop relative flex min-h-dvh flex-col bg-sidebar font-auth text-sidebar-foreground lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(28rem,44%)]">
      <div className="relative flex min-w-0 flex-col px-6 pt-6 pb-7 sm:px-10 lg:sticky lg:top-0 lg:h-dvh lg:pt-8 lg:pb-10">
        <Brand />
        {/* The map fills the height on wide screens, and is sized to stay clear of the headline. */}
        <RouteMap className="absolute top-20 right-6 hidden h-[calc(100%-15rem)] w-[calc(100%-3rem)] min-[1400px]:top-6 min-[1400px]:right-10 min-[1400px]:h-[calc(100%-9rem)] min-[1400px]:w-[calc((100%-30.5rem)*1.5)] lg:block" />
        {/* Two rows on phones, where the first fills the width. Three on computers, beside the map. */}
        <p className="relative mt-8 whitespace-nowrap font-[550] text-[min(2.25rem,(100vw-3rem)/14.4)] leading-[1.05] tracking-[-0.055em] lg:mt-auto lg:text-4xl lg:leading-[1.05] xl:text-[3.25rem] xl:leading-[1.05]">
          Every company, <span className="lg:block">trip and payment</span>
          <em className="block font-auth-accent font-normal text-[1.08em] text-neutral-300 tracking-[-0.045em]">
            in one place.
          </em>
        </p>
      </div>

      <div className="relative flex flex-1 flex-col rounded-t-3xl bg-background px-6 text-foreground sm:px-10 lg:m-2 lg:ml-0 lg:rounded-2xl">
        <main
          key={path}
          className="rise mx-auto w-full max-w-sm flex-1 content-center py-10 [animation-delay:250ms] max-lg:content-start [&_button[type=submit]]:h-12 [&_input]:h-12 [&_input]:rounded-xl [&_input:not([aria-invalid],:focus)]:border-transparent [&_input:not([data-icon])]:pl-4 [&_input:not(:focus)]:bg-muted [&_input]:shadow-none"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
