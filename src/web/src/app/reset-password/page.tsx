import type { Metadata } from "next";
import ResetPasswordForm from "@/features/auth/ResetPasswordForm";
import { pickVerifyToken } from "@/features/auth/pickVerifyToken";

export const metadata: Metadata = {
  title: "Choose a new password · PipQuiz",
  referrer: "no-referrer",
  robots: { index: false, follow: false, nocache: true },
};

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function ResetPasswordPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  return <ResetPasswordForm token={pickVerifyToken(sp.token)} />;
}
