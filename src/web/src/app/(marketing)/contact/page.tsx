import { getSession } from "@/features/auth/session";
import type { Metadata } from "next";
import ContactForm from "@/features/contact/ContactForm";

export const metadata: Metadata = {
  title: "Contact · PipQuiz",
};

export default async function ContactPage({ searchParams }: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const reviewing = (await searchParams).topic === "design" && !(await getSession())?.childMode;
  if (!reviewing) return <ContactForm key="contact" />;
  return <ContactForm key="feedback" feedback="Nori" />;
}
