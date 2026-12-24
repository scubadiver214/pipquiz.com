"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef, useState, useMemo } from "react";
import { PlayCardBody, type PlayCardProps } from "../../play/PlayCard";
import { useHintAudio } from "../../play/useHintAudio";
import { pipApi, preferences, type Preferences } from "../pipApi";
import { useReducedMotion } from "../useReducedMotion";
import { automaticAllowed } from "../coaching";
import GameCoach from "../GameCoach";
import MotionSheet, { LessonBoundary } from "./MotionSheet";
import MakeTen from "./MakeTen";
import { counters, makeTen, progress } from "./tenFrame";
import { catalogLesson, demonstration, type Demonstration } from "./catalogMotion";
import CatalogScene from "./CatalogScene";
import type { Run } from "./useLessonClock";
import { storyHints } from "../../story/hints";

export default function MotionPilot<Config>(props: PlayCardProps<Config>) {
  const { child, play } = props;
  const { data: prefs } = useQuery(preferences(child.id));
  const game = play.game.snapshot();
  const item = play.item;
  const demo = item && demonstration(game.activity, item);
  if (
    !prefs?.enabled || !prefs.educationalHints || !prefs.instructionalAnimations ||
    child.calmMode || game.phase !== "playing" || play.error || play.paused || !item || !demo
  ) return <PlayCardBody {...props} />;
  return <Player key={child.id + "/" + game.sessionId + "/" + item.id} {...props} prefs={prefs} demo={demo} />;
}

function Player<Config>({ prefs, demo, ...props }: PlayCardProps<Config> & { prefs: Preferences; demo: Demonstration }) {
  const { play, child } = props;
  const { game, motionControl } = play;
  const reduced = useReducedMotion();
  const still = reduced || prefs.animations === "reduced";
  const [run, setRun] = useState<Run | null>(null);
  const [spokenHint, setSpokenHint] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const hintAudio = useHintAudio();
  const sound = prefs.narration && prefs.sound && child.soundOn;
  const previous = useRef<HTMLButtonElement | null>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const gate = useRef(false);
  const shown = useRef(false);
  const current = game.snapshot();
  const first = spokenHint === null && demo.kind === "math" && demo.count === 8 && demo.change === 5;
  const hint = spokenHint ?? play.item!.hint;
  const lesson = useMemo(() => first ? makeTen : catalogLesson(hint), [first, hint]);
  useEffect(() => {
    if (broken) return;
    return game.subscribe((event) => {
      if (
        event.timed || !automaticAllowed(prefs, still, Date.now()) || event.event !== "REPEATED_INCORRECT_ANSWERS" || event.misses !== 2 ||
        event.question?.id !== current.question?.id ||
        event.interactions.some((a) => a.kind === "visual" && a.stage === "accepted")
      ) return;
      shown.current = true;
      setSpokenHint(null);
      motionControl(true);
      setRun({ beat: "rise" });
    });
  }, [game, prefs, still, current.question?.id, motionControl, broken]);

  useEffect(() => () => motionControl(false), [motionControl]);

  useEffect(() => {
    if (!run) return;
    const snapshot = game.snapshot();
    if (snapshot.interactions.some((a) => a.kind === "visual" && a.stage === "accepted")) return;
    const action = { kind: "visual", stage: "accepted" } as const;
    game.interact(action);
    if (prefs.persistHistory && snapshot.sessionId)
      void pipApi(child.id, "assistance", "POST", {
        sessionId: snapshot.sessionId, itemId: snapshot.question?.id, ...action,
      }).catch(() => undefined);
  }, [run, child.id, prefs.persistHistory, game]);

  useLayoutEffect(() => {
    if (run || play.busy || !shown.current) return;
    shown.current = false;
    const button = previous.current?.isConnected ? previous.current : launcher.current;
    button?.focus();
    previous.current = null;
  }, [run, play.busy]);

  function finish() {
    motionControl(false);
    setRun(null);
  }

  async function help(button: HTMLButtonElement, replayText?: string) {
    if (gate.current || play.busy || run) return;
    if (sound) hintAudio.prepare();
    const audioContext = sound ? hintAudio.context.current : null;
    gate.current = true;
    previous.current = button;
    shown.current = true;
    motionControl(true);
    const before = game.snapshot();
    const progressive = !!storyHints(before.question?.id);
    const replay = replayText !== undefined;
    let grantedText = replayText ?? (play.feedback === "think" ? play.message : undefined);
    // Reuse a lesson after a miss or a previous hint. Story Dock advances its
    // clue sequence on each request, while the server charges only the first.
    const ready = replay || (!progressive && (before.misses || before.hints))
      || (await play.hint((line) => { grantedText = line; }));
    gate.current = false;
    const after = game.snapshot();
    if (ready && button.isConnected && before.question?.id === after.question?.id && after.phase === "playing") {
      const line = grantedText === "Watch again" ? play.item!.hint : grantedText ?? play.item!.hint;
      setSpokenHint(line === play.item!.hint ? null : line);
      setRun({ beat: "rise", audioContext });
    }
    else if (button.isConnected) motionControl(false);
  }

  if (broken) return <PlayCardBody {...props} />;
  return (
    <div onClickCapture={(event) => {
      const choice = (event.target as Element).closest<HTMLButtonElement>("[data-choice-id], [data-game-board] button, [role=grid] button");
      if (choice) previous.current = choice;
    }}>
      <PlayCardBody
        {...props}
        held={!!run}
        hintRef={launcher}
        animatedHint={(button) => void help(button)}
        animatedReplay={(text, button) => void help(button, text)}
        side={
          <>
            {!run && <GameCoach child={child} channel={game} busy={play.busy} mood={play.feedback} hint={play.hint} pause={() => play.setPaused(true)} teachingDemo={demo} onMotionChange={motionControl} />}
            <LessonBoundary release={() => { finish(); setBroken(true); }}>
            <MotionSheet
              lesson={lesson}
              run={run}
              reduced={still}
              sound={sound}
              finish={finish}
              text={first ? "Eight coins leave two spaces in a ten-frame. Move two coins from the five into those spaces. Count the ten and the coins left outside." : hint}
              scene={(clock) => first ? <MakeTen clock={clock} reduced={still} /> : <CatalogScene demo={demo} clock={clock} reduced={still} />}
              target={({ beat, t }) => {
                if (beat === "rise") return "choice";
                if (first && beat === "fill") return counters(progress(beat, t + 0.12))[8];
                if (first && beat === "left") return counters(1)[11];
                return beat === "look" || beat === "practice" ? { x: 160, y: 90 } : null;
              }}
            />
            </LessonBoundary>
          </>
        }
      />
    </div>
  );
}
