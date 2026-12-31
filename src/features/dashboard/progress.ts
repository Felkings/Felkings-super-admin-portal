interface Timing {
  departsAt: string;
  /** Without it nobody can say how far along the trip is. */
  arrivesAt?: string | null;
  startedAt?: string | null;
}

/** How much of the trip's time has passed, from 0 to 1. By the clock, not the bus's position. */
export function progress({ departsAt, arrivesAt, startedAt }: Timing, now = Date.now()) {
  if (!arrivesAt) return 0;
  const start = Date.parse(startedAt ?? departsAt);
  const length = Date.parse(arrivesAt) - start;
  return length > 0 ? Math.min(1, Math.max(0, (now - start) / length)) : 1;
}
