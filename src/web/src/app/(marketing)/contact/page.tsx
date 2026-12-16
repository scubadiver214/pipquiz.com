import { siteDesign } from "@/server/siteDesign";
import { getSession } from "@/features/auth/session";
import { isNori } from "@/server/design";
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
  const design = await isNori() ? "Nori" : siteDesign() === "classic" ? "Classic" : undefined;
  return <ContactForm key={design ?? "contact"} feedback={design} />;
}
