import type { ReactNode } from "react";
import Shell from "@/components/Shell";

export default function MarketingLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <Shell>{children}</Shell>;
}
