import { notFound } from "next/navigation";
import { getSession } from "@/features/auth/session";
import ParentGate from "@/features/auth/ParentGate";
import Inbox from "@/features/support/Inbox";
export default async function Page({searchParams}:{searchParams:Promise<{thread?:string}>}) {
  const user=await getSession();
  if (!user) notFound();
  if (user.childMode) return <ParentGate />;
  if (!user.canReviewSupport) notFound();
  return <Inbox account={user.id} email={user.email} selected={(await searchParams).thread} staff />;
}
