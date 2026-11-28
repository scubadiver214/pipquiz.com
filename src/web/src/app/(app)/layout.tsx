import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import Shell from "@/components/Shell";
import QueryProvider from "@/components/QueryProvider";
import { getParent } from "@/features/auth/session";

/**
 * Wraps the signed-in area in the signed-in Shell and the TanStack Query provider.
 *
 * A layout does not re-run on every client navigation (see the Next docs on layout
 * caching), so protected pages must do their own session check too. Slice 03's only
 * (app) page is `/account`, and it calls `getParent()` directly.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const parent = await getParent();
  if (!parent) {
    redirect("/login");
  }

  return (
    <Shell signedIn>
      <QueryProvider>{children}</QueryProvider>
    </Shell>
  );
}
