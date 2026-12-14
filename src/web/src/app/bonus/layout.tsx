import type { ReactNode } from "react";
import SiteHelp from "@/features/help/SiteHelp";

export default function BonusLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHelp />
      {children}
    </>
  );
}
