import { useRef } from "react";

/**
 * One key for each distinct request. Trying the same thing again after a lost reply sends the same
 * key, so the server doesn't do it twice. Changing anything makes a new key.
 */
export function useIdempotencyKey() {
  const last = useRef({ body: "", key: "" });
  return (request: unknown) => {
    const body = JSON.stringify(request);
    if (body !== last.current.body) last.current = { body, key: crypto.randomUUID() };
    return last.current.key;
  };
}
