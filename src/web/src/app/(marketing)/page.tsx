import Catalog from "@/features/catalog/Catalog";
import { isNori } from "@/server/design";
import PreviewHome from "./_components/PreviewHome";
import BonusSection from "@/features/bonus/BonusSection";
import { getSession } from "@/features/auth/session";
import { getChildren } from "@/features/children/server";
import type { Metadata } from "next";
import ActivityCards from "./_components/ActivityCards";
import Facts from "./_components/Facts";
import Hero from "./_components/Hero";
import Steps from "./_components/Steps";

export const metadata: Metadata = {
  title: "PipQuiz: short games that help kids practice focus",
};

export default async function HomePage() {
  const parent = await getSession();
  const family = parent?.emailVerified ? await getChildren() : null;
  const playing = family?.children.some((child) => child.active) ?? false;
  const audience = !parent ? "guest" : !parent.emailVerified ? "parent" : playing ? "verified" : "setup";
  const start = !parent ? "/register" : playing ? "/hub" : parent.emailVerified ? "/hub?choose=1" : "/account";

  if (await isNori()) {
    return <PreviewHome start={start} audience={audience} catalog={<Catalog start={start} />} />;
  }

  return (
    <>
      <Hero audience={audience} playing={playing} />
      <Facts />
      <Steps start={start} />
      <ActivityCards start={start} />
      <BonusSection />
    </>
  );
}
