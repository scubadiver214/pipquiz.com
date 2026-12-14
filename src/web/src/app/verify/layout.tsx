import type { ReactNode } from "react";
import Shell from "@/components/Shell";
import { getSession } from "@/features/auth/session";

/**
 * Wraps `/verify` in the Shell. The slice allows this page to work signed in or signed
 * out, so there is no redirect: `signedIn` only controls which header links appear.
 *
 * The emailed link lands here. Opening it in a phone browser that was never logged in
 * must still show the button and, after the 204, show the confirmation text.
 */
export default async function VerifyLayout({ children }: { children: ReactNode }) {
  const parent = await getSession();
  return <Shell signedIn={parent !== null} emailVerified={parent?.emailVerified}>{children}</Shell>;
}
