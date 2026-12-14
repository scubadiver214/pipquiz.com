import type { Metadata } from "next";
import RecoverForm from "@/features/auth/RecoverForm";

export const metadata: Metadata = {
  title: "Reset your password · PipQuiz",
};

export default function RecoverPage() {
  return <RecoverForm />;
}
