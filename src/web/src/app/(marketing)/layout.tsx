import { PipDock } from "@/features/pip/PipProvider";
import type { ReactNode } from "react";
import Shell from "@/components/Shell";
import { getSession } from "@/features/auth/session";

/**
 * Public pages. The top bar follows the session: "Account" when a parent is signed
 * in, "Log in" when not. No redirect, so a signed-in parent can still read these pages.
 */
export default async function MarketingLayout({ children }: Readonly<{ children: ReactNode }>) {
  const parent = await getSession();
  return (
    <Shell signedIn={parent !== null} emailVerified={parent?.emailVerified}>
      {parent && <PipDock />}
      {children}
    </Shell>
  );
}
