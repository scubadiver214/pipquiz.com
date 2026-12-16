import { isNori } from "@/server/design";
import type { Metadata } from "next";
import ContactForm from "@/features/contact/ContactForm";

export const metadata: Metadata = {
  title: "Contact · PipQuiz",
};

export default async function ContactPage({ searchParams }: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const feedback = await isNori() && (await searchParams).topic === "design";
  return <ContactForm feedback={feedback} />;
}
