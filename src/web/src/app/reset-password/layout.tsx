import type { ReactNode } from "react";
import Shell from "@/components/Shell";
import { getSession } from "@/features/auth/session";

/** Works signed in or signed out. The emailed link must open even in a browser that never logged in. */
export default async function ResetPasswordLayout({ children }: { children: ReactNode }) {
  const parent = await getSession();
  return <Shell signedIn={parent !== null} emailVerified={parent?.emailVerified}>{children}</Shell>;
}
