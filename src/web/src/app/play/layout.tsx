import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import Shell from "@/components/Shell";
import { getSession } from "@/features/auth/session";
import ActiveChild from "@/features/children/ActiveChild";

export default async function PlayLayout({ children }: { children: ReactNode }) {
  if (!(await getSession())) redirect("/login");
  return (
    <Shell signedIn hideTour headerSlot={<ActiveChild />}>
      {children}
    </Shell>
  );
}
