import { createHash } from "node:crypto";
import { getSession } from "@/features/auth/session";
import { getChildren } from "@/features/children/server";
import HelpChat from "./HelpChat";

export default async function SiteHelp() {
  // The shell and game pages share these request-cached reads.
  const parent = await getSession();
  const family = parent?.emailVerified ? await getChildren() : null;
  const player = family?.children.find((child) => child.active);
  const audience = !parent ? "guest" : !parent.emailVerified ? "parent" : player ? "verified" : "setup";
  const scope = parent
    ? createHash("sha256")
        .update("help:" + (player?.id ?? parent.id))
        .digest("hex")
    : "guest";
  return <HelpChat key={scope} scope={scope} audience={audience} />;
}
