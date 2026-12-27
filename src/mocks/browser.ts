import { setupWorker } from "msw/browser";
import { baseUrl } from "@/api/client";
import { createHandlers } from "./handlers";
export async function startMocks() {
  if (!__SAMPLE_DATA__) throw new Error("Mocks are for development and demos only.");
  return setupWorker(...createHandlers()).start({
    // Pages and files pass through quietly. Only a missing API endpoint is worth a warning.
    onUnhandledFrame({ frame, defaults }) {
      if (frame.protocol !== "http") return;
      const { request } = frame.data as { request: Request };
      if (new URL(request.url).pathname.startsWith(`${baseUrl}/`)) defaults.warn();
    },
  });
}
