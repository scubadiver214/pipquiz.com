import { createHash } from "node:crypto";
import type { Metadata } from "next";
import { getChildren } from "@/features/children/server";
import PipsGame from "@/features/pips/PipsGame";

export const metadata: Metadata = {
  title: "Pips Math Puzzle | PipQuiz",
  description: "Find the sum or product in each set of tiles, then solve the Pip Finale.",
};

export default async function PipsPage() {
  const profiles = await getChildren();
  const child = profiles?.children.find((profile) => profile.active);
  // Partition device saves without putting the child's name or raw ID in the key.
  const scope = child
    ? createHash("sha256")
        .update("pips:" + child.id)
        .digest("hex")
    : "guest";
  return (
    <PipsGame
      key={scope}
      storageKey={`pipquiz.pips.v1.${scope}`}
      signedIn={!!profiles}
      motionEnabled={process.env.PIPQUIZ_MOTION_LESSON !== "0"}
      player={child ? { id: child.id, ageBand: child.ageBand, calm: child.calmMode, sound: child.soundOn } : null}
    />
  );
}
