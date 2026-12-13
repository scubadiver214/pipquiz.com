import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import Shell from "@/components/Shell";
import { getParent } from "@/features/auth/session";
import ActiveChild from "@/features/children/ActiveChild";

export default async function PlayLayout({ children }: { children: ReactNode }) {
  if (!(await getParent())) redirect("/login");
  return (
    <Shell signedIn headerSlot={<ActiveChild />}>
      {children}
    </Shell>
  );
}
