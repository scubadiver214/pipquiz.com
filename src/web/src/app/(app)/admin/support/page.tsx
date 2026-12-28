import { notFound } from "next/navigation";
import { getSession } from "@/features/auth/session";
import ParentGate from "@/features/auth/ParentGate";
import StaffQueue from "@/features/support/StaffQueue";

export const metadata = { title: "Support queue · PipQuiz Admin" };

export default async function Page({ searchParams }: { searchParams: Promise<{ thread?: string }> }) {
  const user = await getSession();
  if (!user) notFound();
  if (user.childMode) return <ParentGate />;
  if (!user.canReviewSupport) notFound();
  return <StaffQueue account={user.id} selected={(await searchParams).thread} />;
}
