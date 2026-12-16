import { isNori } from "@/server/design";
import { redirect } from "next/navigation";
import { getSession } from "@/features/auth/session";
import ParentGate from "@/features/auth/ParentGate";
import Dashboard from "@/features/reports/Dashboard";

export const metadata = { title: "Parent Dashboard · PipQuiz" };

export default async function ReportsPage() {
  const parent = await getSession();
  if (!parent) redirect("/login");
  if (parent.childMode) return <ParentGate />;
  if (!parent.emailVerified) redirect("/account");
  return <Dashboard nori={await isNori()} />;
}
