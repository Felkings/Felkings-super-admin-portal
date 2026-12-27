import { CircleAlert } from "lucide-react";
import { ApiError } from "@/api/client";

export function errorText(error: unknown) {
  if (!(error instanceof ApiError)) return "Something went wrong. Please try again.";
  if (error.status === 0) return "Can't reach the server. Check your connection and try again.";
  return error.message;
}

/** Why the last attempt failed. Read out by screen readers as soon as it appears. */
export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-destructive"
    >
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {errorText(error)}
    </p>
  );
}
