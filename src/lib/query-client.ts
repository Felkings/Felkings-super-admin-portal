import { MutationCache, QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/api/client";

const seconds = 1000;
const minutes = 60 * seconds;

export function createQueryClient() {
  // One change can show up on other pages: cancelling a booking also adds a refund. So after any
  // change, everything is loaded again when it's next opened. A failed one may still have worked.
  const outdate = () => {
    client.invalidateQueries({
      refetchType: "none",
      // Loading an invitation again would replace what someone is typing.
      predicate: ({ queryKey }) => queryKey[0] !== "invite",
    });
  };
  const client: QueryClient = new QueryClient({
    mutationCache: new MutationCache({ onSuccess: outdate, onError: outdate }),
    defaultOptions: {
      queries: {
        // Going back to a page within this time doesn't ask the server again.
        staleTime: 30 * seconds,
        // After that, the page still opens with what it had while it asks. In memory only.
        gcTime: 30 * minutes,
        // Asking again helps when the connection or the server failed, not when it answered.
        retry: (failures, error) =>
          failures < 3 && !(error instanceof ApiError && error.status > 0 && error.status < 500),
      },
    },
  });
  // Always checked again on opening: someone else may have just paid it, or edited the same text.
  for (const key of ["payouts", "refunds", "content"]) {
    client.setQueryDefaults([key], { staleTime: 0 });
  }
  return client;
}
