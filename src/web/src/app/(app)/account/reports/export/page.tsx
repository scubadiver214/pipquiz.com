import { redirect } from "next/navigation";
import { getSession } from "@/features/auth/session";
import ParentGate from "@/features/auth/ParentGate";
import Export from "@/features/reports/Export";

export const metadata = { title: "Progress charts · PipQuiz" };

export default async function ExportPage() {
  const parent = await getSession();
  if (!parent) redirect("/login");
  if (parent.childMode) return <ParentGate />;
  if (!parent.emailVerified) redirect("/account");
  return <Export />;
}
