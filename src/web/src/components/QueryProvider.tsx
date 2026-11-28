"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * TanStack Query provider for the signed-in area. One client per browser tab lives in
 * `useState` so it survives re-renders. Slice 05 will reuse this provider.
 */
export default function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // A read is fresh for 30 seconds. Nothing refetches just because the tab
            // got focus, and a failed read is reported once rather than retried.
            refetchOnWindowFocus: false,
            staleTime: 30_000,
            retry: false,
          },
        },
      }),
  );

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
