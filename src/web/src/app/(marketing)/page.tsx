import BonusSection from "@/features/bonus/BonusSection";
import type { Metadata } from "next";
import ActivityCards from "./_components/ActivityCards";
import Facts from "./_components/Facts";
import Hero from "./_components/Hero";
import Steps from "./_components/Steps";

export const metadata: Metadata = {
  title: "PipQuiz: short games that help kids practice focus",
};

export default function HomePage() {
  return (
    <>
      <Hero />
      <Facts />
      <ActivityCards />
      <BonusSection />
      <Steps />
    </>
  );
}
