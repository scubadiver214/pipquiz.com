import { siteDesign } from "@/server/siteDesign";
import { NoriContext } from "@/components/nori/DesignContext";
import DesignSync from "@/components/nori/DesignSync";
import "@/components/nori/design.css";
import { isNori } from "@/server/design";
import PipProvider from "@/features/pip/PipProvider";
import QueryProvider from "@/components/QueryProvider";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import SiteThemeProvider from "@/components/SiteThemeProvider";
import { fontVariables } from "@/fonts";

export const metadata: Metadata = {
  title: "PipQuiz",
  description:
    "Short games that help kids ages 7 to 12 practice focus, about ten minutes at a time, in a parent-owned account.",
  icons: {
    icon: { url: "/brand/pipquiz-pq.png", type: "image/png", sizes: "512x512" },
    apple: { url: "/brand/pipquiz-pq.png", sizes: "512x512" },
  },
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const nori = await isNori();
  return (
    <html lang="en" data-design={nori ? "nori" : undefined} className={fontVariables}>
      <body>
        {siteDesign() === "compare" && <DesignSync nori={nori} />}
        <SiteThemeProvider>
          <QueryProvider>
            <NoriContext value={nori}>
              <PipProvider>{children}</PipProvider>
            </NoriContext>
          </QueryProvider>
        </SiteThemeProvider>
      </body>
    </html>
  );
}
