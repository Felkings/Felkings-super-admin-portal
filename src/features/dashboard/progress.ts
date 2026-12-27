interface Timing {
  departsAt: string;
  arrivesAt: string;
  startedAt?: string | null;
}

/** How much of the trip's time has passed, from 0 to 1. By the clock, not the bus's position. */
export function progress({ departsAt, arrivesAt, startedAt }: Timing, now = Date.now()) {
  const start = Date.parse(startedAt ?? departsAt);
  const length = Date.parse(arrivesAt) - start;
  return length > 0 ? Math.min(1, Math.max(0, (now - start) / length)) : 1;
}
