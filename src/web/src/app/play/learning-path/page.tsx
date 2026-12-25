import { notFound, redirect } from "next/navigation";
import { getSession } from "@/features/auth/session";
import { getChildren } from "@/features/children/server";
import { getPath, pathEnabled } from "@/features/learning-path/server";
import {getHub} from "@/features/hub/server";
import Lesson from "@/features/learning-path/Lesson";

export default async function LearningPath({searchParams}:{searchParams:Promise<{visit?:string}>}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.emailVerified || !pathEnabled(session.id)) notFound();
  if (!session.childMode) redirect("/account/learning-path");
  const child = (await getChildren())?.children.find(c => c.active);
  if (!child) redirect("/hub?choose=1");
  const [state,hub] = await Promise.all([getPath(child.id),getHub()]);
  if (!state) redirect("/hub");
  return <Lesson returning={(await searchParams).visit==="return"} avatar={hub?.avatar ?? null} soundOn={child.soundOn} key={child.id} id={child.id} name={child.displayName} initial={state} />;
}
