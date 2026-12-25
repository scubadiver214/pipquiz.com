import { getHub } from "@/features/hub/server";
import ContinueGame from "@/features/hub/ContinueGame";
import Catalog from "@/features/catalog/Catalog";
import PreviewHome from "./_components/PreviewHome";
import { getSession } from "@/features/auth/session";
import { getChildren } from "@/features/children/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PipQuiz: short games that help kids practice focus",
};

export default async function HomePage() {
  const parent = await getSession();
  const family = parent?.emailVerified ? await getChildren() : null;
  const playing = family?.children.some((child) => child.active) ?? false;
  const audience = !parent ? "guest" : !parent.emailVerified ? "parent" : playing ? "verified" : "setup";
  const start = !parent ? "/register" : playing ? "/hub" : parent.emailVerified ? "/hub?choose=1" : "/account";

  const resume = playing ? (await getHub())?.resume : null;
  return <PreviewHome resume={resume && <ContinueGame game={resume}/>} start={start} audience={audience} catalog={<Catalog start={start} />} />;
}
