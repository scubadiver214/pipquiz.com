import "@/components/nori/design.css";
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

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <SiteThemeProvider>
          <QueryProvider>
            <PipProvider>{children}</PipProvider>
          </QueryProvider>
        </SiteThemeProvider>
      </body>
    </html>
  );
}
