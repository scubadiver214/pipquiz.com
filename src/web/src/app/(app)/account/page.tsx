import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AccountSecurity from "@/features/auth/AccountSecurity";
import { getParent } from "@/features/auth/session";

export const metadata: Metadata = {
  title: "Account · PipQuiz",
};

/**
 * The account page. Slice 04 will add a children section next to AccountSecurity;
 * this file is the place to compose those, and AccountSecurity stays untouched.
 */
export default async function AccountPage() {
  const parent = await getParent();
  if (!parent) {
    // A layout does not re-run on every navigation, so this redirect is the real guard.
    redirect("/login");
  }
  return <AccountSecurity initialParent={parent} />;
}
