import { z } from "zod";
export class ApiError extends Error {
  constructor(
    /** 0 when there was no reply. */
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const money = z.object({ amount: z.int(), currency: z.literal("GHS") });
export type Money = z.infer<typeof money>;
export const empty = z.undefined();
export const baseUrl = (import.meta.env.VITE_API_URL || "/v1").replace(/\/$/, "");
const failure = z.object({ code: z.string(), message: z.string() });
/** For a reply that shows the server ignored part of a change it accepted. */
export const notSaved = (what: string) =>
  new ApiError(200, "not_saved", `The server didn't save ${what}. It may not support this yet.`);
/** For a list that shows the server ignored a filter. Showing it would mislead. */
export const notFiltered = (what: string) =>
  new ApiError(200, "not_filtered", `The server can't filter by ${what} yet. Clear that filter.`);

export type Options = {
  method?: "POST" | "DELETE" | "PATCH" | "PUT";
  body?: unknown;
  signal?: AbortSignal;
  idempotencyKey?: string;
  /** The reply is a file, such as an export. */
  file?: boolean;
};
export async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  options: Options = {},
  token?: string,
): Promise<T> {
  const timeout = AbortSignal.timeout(options.body instanceof FormData ? 120_000 : 15_000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const headers = new Headers();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.idempotencyKey) headers.set("Idempotency-Key", options.idempotencyKey);
  // The browser writes the type of a form with files itself.
  const form = options.body instanceof FormData;
  if (options.body !== undefined && !form) headers.set("Content-Type", "application/json");
  let response: Response, data: unknown;
  try {
    response = await fetch(new URL(baseUrl + path, window.location.origin), {
      method: options.method ?? "GET",
      headers,
      signal,
      body: form ? (options.body as FormData) : JSON.stringify(options.body),
      cache: "no-store",
      credentials: "omit",
    });
    if (options.file && response.ok) data = await response.blob();
    else if (response.status !== 204) data = await response.json().catch(() => null);
  } catch (err) {
    if (options.signal?.aborted) throw err;
    if (timeout.aborted) throw new ApiError(0, "timeout", "The request timed out.");
    throw new ApiError(0, "network_error", "Check your connection and try again.");
  }
  if (!response.ok) {
    const details = failure.safeParse(data).data;
    throw new ApiError(
      response.status,
      details?.code ?? "request_failed",
      details?.message ?? "Request failed.",
    );
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    // Which fields didn't fit, never their values: replies hold personal details.
    const fields = parsed.error.issues.map(
      ({ path: at, code }) => `${at.join(".") || "reply"} (${code})`,
    );
    console.error(`Unexpected reply from ${path.split("?")[0]}:`, fields.join(", "));
    throw new ApiError(response.status, "invalid_response", "Unexpected response from the server.");
  }
  return parsed.data;
}
