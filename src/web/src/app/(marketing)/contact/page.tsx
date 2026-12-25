import { getSession } from "@/features/auth/session";
import type { Metadata } from "next";
import Inbox from "@/features/support/Inbox";
import ParentGate from "@/features/auth/ParentGate";
import ContactForm from "@/features/contact/ContactForm";

export const metadata: Metadata = {
  title: "Contact · PipQuiz",
};

export default async function ContactPage({ searchParams }: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const reviewing = (await searchParams).topic === "design" && !(await getSession())?.childMode;
  const parent=await getSession();
  if (!reviewing && parent?.childMode) return <ParentGate />;
  if (!reviewing && parent?.emailVerified && !parent.childMode && parent.supportEnabled) return <Inbox account={parent.id} email={parent.email} />;
  if (!reviewing) return <ContactForm key="contact" />;
  return <ContactForm key="feedback" feedback="Nori" />;
}
