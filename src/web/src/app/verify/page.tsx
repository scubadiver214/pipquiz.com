import type { Metadata } from "next";
import VerifyEmailCard from "@/features/auth/VerifyEmailCard";
import { pickVerifyToken } from "@/features/auth/pickVerifyToken";

/**
 * Metadata for `/verify`:
 *   - `referrer: no-referrer` so the token is not leaked in a Referer header to any
 *     resource the page would load (none here, but belt-and-braces).
 *   - `robots` blocks indexing so the token page does not show up in a search engine.
 */
export const metadata: Metadata = {
  title: "Confirm your email · PipQuiz",
  referrer: "no-referrer",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

type PageProps = {
  // Next 15+: searchParams is a Promise. In 16.3 the typed helper PageProps<'/verify'>
  // is also available (see docs/app/api-reference/file-conventions/page.md), but this
  // page has no params so the explicit shape is simpler to read.
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function VerifyPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  return <VerifyEmailCard token={pickVerifyToken(sp.token)} />;
}
