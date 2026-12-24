import type { Metadata } from "next";
import { getChildren } from "@/features/children/server";
import PatternGame from "@/features/pattern-lab/PatternGame";

export const metadata: Metadata = {
  title: "Pip’s Pattern Lab | PipQuiz",
  description: "Turn and arrange colorful tiles to match Pip’s picture.",
};

export default async function PatternLabPage() {
  const profiles = await getChildren();
  const child = profiles?.children.find((profile) => profile.active);
  return (
    <PatternGame
      key={child?.id ?? "guest"}
      signedIn={!!profiles}
      motionEnabled={process.env.PIPQUIZ_MOTION_LESSON !== "0"}
      player={child ? { id: child.id, ageBand: child.ageBand, calm: child.calmMode, sound: child.soundOn } : null}
    />
  );
}
