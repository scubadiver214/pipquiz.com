import { redirect } from "next/navigation";
import { getChildren } from "@/features/children/server";
import SamplePlay from "@/features/play/SamplePlay";

export default async function SamplePage() {
  const profiles = await getChildren();
  if (!profiles) redirect("/login");
  const child = profiles.children.find((profile) => profile.active);
  if (!child) redirect("/account");
  return <SamplePlay child={child} key={child.id} />;
}
