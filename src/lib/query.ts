import { QueryClient } from "@tanstack/react-query";

/** Shared cache for TanStack Query (used by the mock API and future real endpoints). */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Realtime frames keep lists fresh, so cached data stays valid for a minute and lingers
      // for ten so going back to a screen is instant.
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      retry: (n, err: any) => n < 2 && !(err?.status >= 400 && err?.status < 500),
    },
  },
});
