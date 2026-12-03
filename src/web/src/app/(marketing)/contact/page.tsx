import type { Metadata } from "next";
import ContactForm from "@/features/contact/ContactForm";

export const metadata: Metadata = {
  title: "Contact · PipQuiz",
};

export default function ContactPage() {
  return <ContactForm />;
}
