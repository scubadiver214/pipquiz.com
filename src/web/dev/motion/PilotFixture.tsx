// Playwright supplies the session and preferences. This page never connects to a backend.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import theme from "@/theme";
import "@/components/nori/design.css";
import QueryProvider from "@/components/QueryProvider";
import PipProvider from "@/features/pip/PipProvider";
import MathPlay from "@/features/math/MathPlay";
import FocusPlay from "@/features/focus/FocusPlay";
import ShapesPlay from "@/features/shapes/ShapesPlay";
import LogicPlay from "@/features/logic/LogicPlay";
import MemoryPlay from "@/features/memory/MemoryPlay";
import PencilPlay from "@/features/pencil/PencilPlay";
import HandsPlay from "@/features/hands/HandsPlay";
import StopgoPlay from "@/features/stopgo/StopgoPlay";
import StoryPlay from "@/features/story/StoryPlay";
import KindnessPlay from "@/features/kindness/KindnessPlay";
import SamplePlay from "@/features/play/SamplePlay";
import BonusCoach from "@/features/bonus/BonusCoach";
import { createGameEvents } from "@/features/pip/gameEvents";
import type { GameProps } from "@/features/play/ActivityPage";
import type { ComponentType } from "react";
const games: Record<string, ComponentType<GameProps>> = { math: MathPlay, focus: FocusPlay, shapes: ShapesPlay, logic: LogicPlay, memory: MemoryPlay, pencil: PencilPlay, hands: HandsPlay, stopgo: StopgoPlay, story: StoryPlay, kindness: KindnessPlay, sample: SamplePlay };
import styles from "./preview.module.css";

function Fixture() {
  const [id, setId] = useState("one");
  const query = new URLSearchParams(location.search);
  const activity = query.get("activity") ?? "math";
  const Game = games[activity] ?? MathPlay;
  const [channel] = useState(() => {
    const game = createGameEvents(activity);
    if (activity === "pips") game.start({ id: "example", prompt: "Find a sum.", hint: "Try putting two small tiles together. Is that sum on another tile?", example: { type: "addition", operands: [2,3] } });
    if (activity === "pattern") game.start({ id: "example", prompt: "Match the pattern.", hint: "Find a corner in the target. Which tile could turn to fit it?" });
    return game;
  });
  return (
    <main className={styles.preview}>
      <button onClick={() => setId("two")}>Switch player</button>
      {activity === "pips" || activity === "pattern" ? <><button onClick={() => channel.hint()}>Hint me</button><button onClick={() => channel.replayHint()}>Read hint again</button><BonusCoach
        player={{ id, ageBand: "sprout" }}
        calm={false} sound={true} channel={channel} home={false} playing
        pause={() => {}} hint={() => channel.hint()}
      /></> : <Game
        key={id}
        motionPilot={!location.search.includes("off")}
        child={{
          id,
          displayName: "Test",
          active: true,
          ageBand: "sprout",
          calmMode: location.search.includes("calm"),
          soundOn: !query.has("child-muted"),
        }}
        activity={activity}
        level={Number(query.get("level") ?? 1)}
        title={activity}
        bestStars={0}
        hasNextLevel={!query.has("last-level")}
      />}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <ThemeProvider theme={theme}>
    <CssBaseline />
    <QueryProvider>
      <PipProvider>
        <Fixture />
      </PipProvider>
    </QueryProvider>
  </ThemeProvider>,
);
