import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import Shell from "@/components/Shell";
import { getParent } from "@/features/auth/session";

/**
 * Wraps /login and /register in the signed-out Shell. A parent who is already logged in
 * never needs this page, so send them to /account instead.
 */
export default async function AuthLayout({ children }: { children: ReactNode }) {
  const parent = await getParent();
  if (parent) {
    redirect("/account");
  }
  return <Shell>{children}</Shell>;
}
