import { redirect } from "next/navigation";
import { getParent } from "@/features/auth/session";
import Dashboard from "@/features/reports/Dashboard";

export const metadata = { title: "Parent Dashboard · PipQuiz" };

export default async function ReportsPage() {
  const parent = await getParent();
  if (!parent) redirect("/login");
  if (!parent.emailVerified) redirect("/account");
  return <Dashboard />;
}
