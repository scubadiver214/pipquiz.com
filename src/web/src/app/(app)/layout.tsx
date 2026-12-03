import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import Shell from "@/components/Shell";
import QueryProvider from "@/components/QueryProvider";
import { getParent } from "@/features/auth/session";
import ActiveChild from "@/features/children/ActiveChild";

/**
 * Wraps the signed-in area in the signed-in Shell and the TanStack Query provider.
 *
 * A layout does not re-run on every client navigation (see the Next docs on layout
 * caching), so protected pages must do their own session check too. Slice 03's only
 * (app) page is `/account`, and it calls `getParent()` directly.
 *
 * Slice 04 adds <ActiveChild /> into the Shell's `headerSlot` so the header shows
 * "Playing as {name}" as soon as a parent selects a child. The children page / section
 * calls `router.refresh()` after add/edit/delete/select so this server tree re-renders.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const parent = await getParent();
  if (!parent) {
    redirect("/login");
  }

  return (
    <Shell signedIn headerSlot={<ActiveChild />}>
      <QueryProvider>{children}</QueryProvider>
    </Shell>
  );
}
