import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import Shell from "@/components/Shell";
import { getSession } from "@/features/auth/session";

// A remembered browser returns to the current player or the parent account.
export default async function AuthLayout({ children }: { children: ReactNode }) {
  const parent = await getSession();
  if (parent) {
    redirect(parent.childMode ? "/hub" : "/account");
  }
  return <Shell>{children}</Shell>;
}
