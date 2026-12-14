import { getChildren } from "./server";

export default async function ActiveChild() {
  const list = await getChildren();
  if (!list) return null;

  const active = list.children.find((c) => c.active);
  if (!active) return null;

  return <>Playing as {active.displayName}</>;
}
