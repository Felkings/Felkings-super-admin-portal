import { useQuery } from "@tanstack/react-query";
import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowRight, CircleCheck } from "lucide-react";
import { payoutsQuery } from "@/api/finance";
import { busesQuery } from "@/api/fleet";
import { tripsQuery } from "@/api/trips";
import { can, type User } from "@/auth";
import { Accent } from "@/components/layout/accent";
import { usePendingCompanies } from "@/components/layout/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { today } from "@/lib/dates";

interface Task {
  count: number;
  /** One and many, after the number. */
  words: [string, string];
  text: string;
  link: Pick<LinkProps, "to" | "search">;
}

/** What needs a person today. Finished things disappear. */
export function Attention({ user }: { user: User | null }) {
  const from = today();
  const trips = useQuery(tripsQuery({ needsAttention: true, from }));
  const buses = useQuery(busesQuery({ documents: "expired" }));
  const seesMoney = can(user, "payouts");
  const payouts = useQuery({ ...payoutsQuery({ status: "scheduled" }), enabled: seesMoney });
  const tasks: Task[] = [
    {
      count: usePendingCompanies(user),
      words: ["company to approve", "companies to approve"],
      text: "Their details are waiting for you.",
      link: { to: "/admin/approvals" },
    },
    {
      count: trips.data?.total ?? 0,
      words: ["trip needs a look", "trips need a look"],
      text: "No bus, no driver or a new report.",
      link: { to: "/admin/trips", search: { attention: true } },
    },
    {
      count: buses.data?.total ?? 0,
      words: ["bus with expired papers", "buses with expired papers"],
      text: "Insurance or roadworthy is out of date.",
      link: { to: "/admin/buses", search: { documents: "expired" } },
    },
    {
      count: (seesMoney && payouts.data?.total) || 0,
      words: ["payout to send", "payouts to send"],
      text: "Pay the company, then mark it as paid.",
      link: { to: "/admin/payouts" },
    },
  ].filter((task) => task.count > 0) as Task[];

  return (
    <section aria-label="To do" className="flex min-w-0 flex-col surface rounded-3xl p-2">
      <h2 className="px-4 pt-4 pb-2 font-semibold text-[1.0625rem] tracking-[-0.02em]">To do</h2>
      {trips.isPending || buses.isPending ? (
        <output aria-label="Loading" className="grid gap-3 p-4 sm:grid-cols-3">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </output>
      ) : tasks.length === 0 && (trips.error || buses.error || payouts.error) ? (
        <p className="px-4 pt-1 pb-4 text-muted-foreground">
          Some of this couldn't be checked. Reload to try again.
        </p>
      ) : tasks.length === 0 ? (
        <p className="flex items-center gap-3 px-4 pt-1 pb-5 font-semibold text-2xl tracking-[-0.035em]">
          <CircleCheck aria-hidden className="size-6 shrink-0 text-primary-text" />
          <span>
            You're all <Accent>caught up.</Accent>
          </span>
        </p>
      ) : (
        <ul className="grid gap-1 sm:grid-cols-2 lg:flex lg:gap-2">
          {tasks.map(({ count, words, text, link }) => (
            <li key={words[0]} className="grid lg:flex-1">
              <Link
                {...link}
                className="group relative flex items-center gap-4 rounded-2xl px-4 py-3 outline-none transition-colors hover:bg-card focus-visible:bg-card focus-visible:ring-2 focus-visible:ring-ring lg:flex-col lg:items-start lg:gap-3 lg:bg-card lg:p-5 lg:hover:ring-1 lg:hover:ring-foreground/15"
              >
                <span className="w-9 shrink-0 text-center font-[650] lg:w-auto lg:text-left text-4xl tabular-nums tracking-[-0.05em]">
                  {count}
                </span>{" "}
                <span className="min-w-0">
                  <span className="block font-medium">{words[count === 1 ? 0 : 1]}</span>
                  <span className="mt-0.5 block text-muted-foreground text-xs">{text}</span>
                </span>
                <ArrowRight
                  aria-hidden
                  className="ml-auto size-4 shrink-0 text-muted-foreground transition-[translate,color] group-hover:translate-x-0.5 group-hover:text-primary-text lg:absolute lg:top-6 lg:right-5"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
