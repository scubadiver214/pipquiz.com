import { notFound, redirect } from "next/navigation";
import { getSession } from "@/features/auth/session";
import ParentGate from "@/features/auth/ParentGate";
import Inbox from "@/features/support/Inbox";

export default async function Page({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  if (!/^[a-f0-9-]{36}$/i.test(id)) notFound();
  const user=await getSession();
  if (!user) redirect("/login?support="+id);
  if (user.childMode) return <ParentGate />;
  if (!user.supportEnabled) notFound();
  return <Inbox account={user.id} email={user.email} selected={id} />;
}
