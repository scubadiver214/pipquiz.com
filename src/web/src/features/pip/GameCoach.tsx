"use client";

import { recordSample } from "../reports/activity";
import dynamic from "next/dynamic";
import { flushSync } from "react-dom";
import { useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Child } from "../children/api";
import {
  arithmetic,
  exampleClue,
  coachingLimits,
  helpSteps,
  intervention,
  prefersVisual,
  workedExample,
  type Offer,
} from "./coaching";
import type { Assistance, GameChannel, GameContext, Help } from "./gameEvents";
import { pipApi, preferences, type Preferences } from "./pipApi";
import PipAvatar, { type PipState } from "./PipAvatar";
import Speak from "../play/Speak";
import { useHintAudio } from "../play/useHintAudio";
import ReadAloud from "./lessons/ReadAloud";
import { storyHints } from "../story/hints";
import PipLine from "./PipLine";
import { useReducedMotion } from "./useReducedMotion";
import { useSchedules } from "./PipProvider";
import { record } from "./interaction";
import { pipConfig } from "./pipConfig";
import { pick } from "./motion";
import { busyPage } from "./usePipPosition";
import styles from "./coach.module.css";
import { catalogLesson, demonstration, type Demonstration } from "./lessons/catalogMotion";
import MotionSheet, { LessonBoundary } from "./lessons/MotionSheet";
import CatalogScene from "./lessons/CatalogScene";
import type { Run } from "./lessons/useLessonClock";

const Lesson = dynamic(() => import("./lessons/Lesson"));
type Props = {
  child: Pick<Child, "id" | "ageBand" | "calmMode" | "soundOn">;
  channel: GameChannel;
  busy: boolean;
  mood: "idle" | "cheer" | "think" | "oops";
  hint: () => Promise<boolean>;
  pause: () => void;
  bonusMotion?: boolean;
  teachingDemo?: Demonstration;
  onMotionChange?: (active: boolean) => void;
};
const prompts: Record<Offer, string> = {
  encourage: "That’s a tricky one. Take your time. Would you like a clue?",
  slow: "Let’s slow down and look at one part at a time. Want a clue?",
  clue: "Let’s try a new way. Would you like a clue?",
  visual: "Want to see how it works, one step at a time?",
  check: "Want a little help, or more time to think?",
  break: "How about a stretch and a little brain break?",
  celebrate: "You kept going and figured it out. Nice work!",
  friendly: "Here’s a riddle. What has hands but can’t clap?",
};
const alternatives: Partial<Record<Offer, string>> = {
  encourage: "Want to try a little clue together?",
  slow: "There’s time to think. Shall we look at one part?",
  clue: "Want a little hint to get started?",
  visual: "Shall we count it out together?",
  check: "I’m here if you’d like a hand.",
  celebrate: "You finished the level! Nice work.",
  break: "Time to stretch? You can pause here.",
};

export default function GameCoach(props: Props) {
  const { child, channel } = props;
  const reduced = useReducedMotion();
  const { data: prefs } = useQuery(preferences(child.id));
  const game = useSyncExternalStore(channel.subscribe, channel.snapshot, channel.snapshot);
  if (!prefs?.enabled || !game.question || game.phase === "exited") return null;
  return (
    <CoachPanel
      key={[
        child.id,
        game.sessionId,
        game.question.id,
        game.phase,
        prefs.educationalHints,
        prefs.instructionalAnimations,
        prefs.preset,
        prefs.randomAppearances,
      ].join("-")}
      {...props}
      prefs={prefs}
      game={game}
      still={reduced || child.calmMode || prefs.animations === "reduced"}
    />
  );
}

function CoachPanel({
  child,
  channel,
  busy,
  mood,
  hint,
  pause,
  prefs,
  game,
  still,
  bonusMotion,
  teachingDemo,
  onMotionChange,
}: Props & {
  prefs: Preferences;
  game: GameContext;
  still: boolean;
}) {
  const hintAudio = useHintAudio();
  const sessions = useSchedules();
  const [line, setLine] = useState("");
  const [engaged, setEngaged] = useState(false);
  const [offer, setOffer] = useState<Offer | "manual" | null>(null);
  const [step, setStep] = useState(-1);
  const [lesson, setLesson] = useState<"show" | "guided" | "example" | null>(null);
  const [focusFirstCoin, setFocusFirstCoin] = useState(false);
  const [answer, setAnswer] = useState(false);
  const [spoken, setSpoken] = useState("");
  const [quiet, setQuiet] = useState(false);
  const [motionRun, setMotionRun] = useState<Run | null>(null);
  const [motionText, setMotionText] = useState("");
  useEffect(() => {
    if (!motionRun) return;
    onMotionChange?.(true);
    return () => onMotionChange?.(false);
  }, [motionRun, onMotionChange]);
  const launcher = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const pendingHelp = useRef(false);
  const boardMotion = useRef(false);
  useEffect(
    () => () => {
      pendingHelp.current = false;
    },
    [],
  );
  const client = useQueryClient();
  const playing = game.phase === "playing";
  const canHelp = playing && prefs.educationalHints;
  const visuals = canHelp && prefs.instructionalAnimations;
  const math = visuals ? arithmetic(game) : null;
  const example = visuals ? game.question?.example : null;
  const storySteps = storyHints(game.question?.id);
  const steps = storySteps ?? helpSteps(game, child.ageBand === "scout", visuals);
  const shownStep = storySteps && step >= 0 ? Math.min(game.hints - 1, steps.length - 1) : step;
  const diagram = lesson === "example" && math ? workedExample(math)?.spec : (math ?? example);
  const visualFirst = !!diagram && prefersVisual(game, prefs);
  const suggested = visualFirst ? "visual" : "clue";
  const canSpeak = prefs.narration && child.soundOn;
  const motionDemo = visuals && !child.calmMode
    ? teachingDemo ?? (bonusMotion && !game.timed && game.question ? demonstration(game.activity, game.question) : null)
    : null;
  const motionHint = motionText || game.question?.hint || "";
  const motionLesson = useMemo(() => catalogLesson(motionHint), [motionHint]);

  function remember(action: Assistance) {
    if (game.interactions.some((item) => item.kind === action.kind && item.stage === action.stage)) return;
    channel.interact(action);
    if (!prefs.persistHistory || !game.sessionId) return;
    // Best effort. A history outage cannot block a child's turn or affect scoring.
    void pipApi(child.id, "assistance", "POST", {
      sessionId: game.sessionId,
      itemId: game.question?.id,
      ...action,
    }).catch(() => undefined);
  }

  function changeOffer(next: typeof offer, update?: () => void) {
    const commit = () => {
      setOffer(next);
      update?.();
    };
    if (next !== offer && game.activity === "pips" && !still && document.startViewTransition) {
      document.startViewTransition(() => flushSync(commit));
    } else {
      commit();
    }
  }
  const check = useEffectEvent(() => {
    if (busyPage() || busy || quiet || offer) return;
    const schedule = sessions(child.id);
    const now = Date.now();
    const decision = intervention(game, prefs, schedule, still, now);
    if (!decision) return;
    record(schedule, now, coachingLimits.gapMs[prefs.frequency], "appeared");
    if (decision === "break") schedule.breakShown = true;
    const alternative = alternatives[decision];
    schedule.lastLine = alternative
      ? pick([prompts[decision], alternative], schedule.lastLine)
      : prompts[decision];
    setLine(schedule.lastLine);
    if (prefs.persistHistory && game.sessionId && (decision === "break" || decision === "encourage"))
      recordSample(game.sessionId, decision === "break" ? "suggest" : "encourage");
    changeOffer(decision);
  });
  // The same bubble can change from a clue offer to a demonstration after
  // another miss. Record what was actually offered without spending a hint.
  const noteOffer = useEffectEvent(() => remember({ kind: suggested, stage: "offered" }));
  useEffect(() => {
    if (canHelp && step < 0 && offer && offer !== "manual" && offer !== "break") noteOffer();
  }, [canHelp, offer, step, suggested]);
  useEffect(() => {
    if (busy || offer || quiet) return;
    const run = setTimeout(check, 0);
    return () => clearTimeout(run);
  }, [game, busy, offer, quiet, prefs, still]);

  useEffect(() => {
    if (!playing || game.timed || offer || quiet || !prefs.randomAppearances || still) return;
    let idle: ReturnType<typeof setTimeout>;
    let rest: ReturnType<typeof setTimeout>;
    let lastActive = Date.now();
    const arm = () => {
      clearTimeout(idle);
      clearTimeout(rest);
      if (document.hidden) return;
      const now = Date.now();
      const slow = Math.max(lastActive + 10_000, game.presented + coachingLimits.slowMs);
      idle = setTimeout(
        () => channel.signal("USER_IDLE"),
        Math.max(0, Math.min(slow, lastActive + coachingLimits.idleMs) - now),
      );
      if (prefs.breakReminders && !sessions(child.id).breakShown) {
        rest = setTimeout(
          () => channel.signal("SESSION_DURATION_THRESHOLD"),
          Math.max(10_100, game.started + coachingLimits.breakMs - now),
        );
      }
    };
    function activity() {
      if (Date.now() - lastActive < 500) return;
      lastActive = Date.now();
      channel.signal("USER_ACTIVE");
      arm();
    }
    arm();
    window.addEventListener("keydown", activity);
    window.addEventListener("pointerdown", activity);
    document.addEventListener("visibilitychange", activity);
    return () => {
      clearTimeout(idle);
      clearTimeout(rest);
      window.removeEventListener("keydown", activity);
      window.removeEventListener("pointerdown", activity);
      document.removeEventListener("visibilitychange", activity);
    };
  }, [
    channel,
    playing,
    game.timed,
    game.presented,
    game.started,
    offer,
    quiet,
    prefs,
    sessions,
    child.id,
    still,
  ]);

  const ignore = useEffectEvent(() => {
    changeOffer(null);
    setQuiet(true);
  });
  useEffect(() => {
    if (!offer || offer === "manual" || engaged || step >= 0) return;
    const timer = setTimeout(ignore, offer === "celebrate" ? 4800 : pipConfig.leave);
    return () => clearTimeout(timer);
  }, [offer, engaged, step]);
  function close(dismiss = false) {
    pendingHelp.current = false;
    boardMotion.current = false;
    if (canHelp && step < 0 && offer !== "break" && offer !== "manual")
      remember({ kind: suggested, stage: "declined" });
    changeOffer(null, () => {
      setMotionRun(null);
      setSpoken("");
      setQuiet(true);
      setStep(-1);
      setLesson(null);
      setAnswer(false);
    });
    record(
      sessions(child.id),
      Date.now(),
      coachingLimits.gapMs[prefs.frequency],
      dismiss ? "declined" : "manual",
    );
    if (dismiss) {
      void pipApi(child.id, "dismiss", "POST")
        .then(() => client.invalidateQueries({ queryKey: preferences(child.id).queryKey }))
        .catch(() => undefined);
    }
    const scope = panelRef.current?.closest("[data-pip-play], main");
    requestAnimationFrame(() => scope?.querySelector<HTMLElement>("[data-teaching-launch], [data-request-hint], [data-game-board] button:enabled")
      ?.focus({ preventScroll: true }));
  }
  const bonusHint = useEffectEvent((event: GameContext) => {
    if (!bonusMotion || !motionDemo || pendingHelp.current || event.phase !== "playing") return;
    if (event.event !== "HINT_REQUESTED" && event.event !== "HINT_REPLAYED") return;
    if (event.question?.id !== game.question?.id) return;
    boardMotion.current = true;
    changeOffer("manual", () => {
      setStep(0);
      animateHint(event.hintText ?? event.question?.hint ?? motionHint);
    });
  });
  useEffect(() => channel.subscribe((event) => bonusHint(event)), [channel]);

  function animateHint(text: string) {
    setMotionText(text);
    setMotionRun({ beat: "rise" });
  }

  async function accept(kind: Help, animate = !!motionDemo) {
    if (busy || !canHelp || pendingHelp.current) return;
    if (!storySteps && !animate) hintAudio.prepare();
    pendingHelp.current = true;
    const granted = (!storySteps && game.hints > 0) || (await hint());
    if (!pendingHelp.current) return;
    pendingHelp.current = false;
    const current = channel.snapshot();
    if (!granted || current.question?.id !== game.question?.id || current.phase !== "playing") return;
    remember({ kind, stage: "accepted" });
    setStep(kind === "visual" ? 1 : 0);
    setLesson(kind === "visual" ? "show" : null);
    if (animate) {
      const index = storySteps ? Math.min(Math.max(0, current.hints - 1), steps.length - 1) : kind === "visual" ? 1 : 0;
      // The animated view uses the same recorded clue as its accompanying text.
      animateHint(kind === "visual" ? (current.question?.hint ?? steps[index]) : steps[index]);
    }
  }
  async function advance(keyboard: boolean) {
    if (storySteps) {
      if (await hint() && motionDemo) {
        animateHint(storySteps[Math.min(channel.snapshot().hints - 1, storySteps.length - 1)]);
      }
      return;
    }
    if (!motionDemo) hintAudio.prepare();
    if (step === 1 && math) {
      remember({ kind: "visual", stage: "accepted" });
      setFocusFirstCoin(keyboard);
      setLesson("guided");
    } else if (step === 2 && math) {
      setLesson("example");
    }
    setStep(step + 1);
    if (motionDemo) animateHint(steps[step + 1]);
  }
  function message() {
    if (lesson && example) return exampleClue(example);
    if (step >= 0) return steps[shownStep];
    if (answer) return "A clock!";
    // Upgrade an existing offer in place. Never open another bubble on top of it.
    if (offer === "slow" || offer === "encourage" || offer === "check" || offer === "clue") {
      if (game.misses >= coachingLimits.visualAt && diagram) return prompts.visual;
      if (game.misses >= coachingLimits.clueAt) return prompts.clue;
    }
    if (offer && offer !== "manual") return line;
    if (game.phase === "paused") return "Take all the time you need.";
    if (game.phase === "complete") return "You finished the level! What was your favorite part?";
    if (!canHelp) return "Take your time. You can pause whenever you like.";
    if (game.level > 1) return "A new challenge! Let’s take it one part at a time.";
    return game.objective + ". Want to try it together?";
  }
  const text = message();
  const switchToHelp = useEffectEvent(() => {
    if (game.activity === "pips" && offer) close();
  });
  useEffect(() => {
    const switchPanel = () => switchToHelp();
    document.addEventListener("pipquiz:open-help", switchPanel);
    return () => document.removeEventListener("pipquiz:open-help", switchPanel);
  }, []);
  useEffect(() => {
    if (game.activity === "pips" && offer) document.dispatchEvent(new Event("pipquiz:open-pip"));
  }, [game.activity, offer]);
  const showLesson = diagram && (!lesson || lesson === "example") && (
    <button
      data-pip-point={visualFirst ? "clue" : undefined}
      disabled={busy}
      onClick={() => void accept("visual")}
    >
      Show me how
    </button>
  );
  function pose(): PipState {
    if (game.phase === "paused") return "resting";
    if (game.phase === "complete" && prefs.achievementCelebrations) return "celebrating";
    if (lesson) return "teaching";
    if (busy || (mood === "oops" && text !== spoken)) return "thinking";
    if (game.activity === "pencil" && mood === "think") return "writing";
    return text === spoken ? "listening" : "talking";
  }
  if (!offer) return null;
  return (
    <aside
      ref={panelRef}
      className={styles.coach}
      data-pip-coach=""
      data-expanded={!!offer}
      data-mood={mood}
      aria-label="Pip’s help"
      role={game.activity === "pips" ? "dialog" : undefined}
      onKeyDown={(e) => {
        if (offer && e.key === "Escape") close();
      }}
    >
      <button
        type="button"
        className={styles.launch}
        ref={launcher}
        aria-expanded={true}
        aria-label="Minimize Pip"
        onClick={() => close()}
      >
        {!motionRun && (
          <span className={styles.character} data-coach-character="">
            <PipAvatar
              state={pose()}
              size={68}
              reduced={still}
              guide={
                game.timed || busy || !prefs.instructionalAnimations || !canHelp
                  ? undefined
                  : lesson
                    ? "lesson"
                    : offer === "manual" && step < 0
                      ? "clue"
                      : undefined
              }
            />
          </span>
        )}
        <span className={styles.minimize}>Minimize Pip</span>
      </button>
      {offer && (
        <div className={styles.identity}>
          <strong>Pip</strong> Computer learning buddy
        </div>
      )}
      {offer && motionRun && motionDemo && (
        <LessonBoundary release={() => setMotionRun(null)}>
          <MotionSheet
            inline
            lesson={motionLesson}
            run={motionRun}
            finish={() => {
              if (boardMotion.current) close();
              else { setMotionRun(null); launcher.current?.focus(); }
            }}
            reduced={still}
            sound={canSpeak && prefs.sound}
            scene={(clock) => <CatalogScene demo={motionDemo} clock={clock} reduced={still} />}
            target={() => ({ x: 160, y: 90 })}
            text={motionHint}
          />
        </LessonBoundary>
      )}
      {game.activity === "pips" && (
        <button type="button" onClick={() => document.querySelector<HTMLButtonElement>("[data-site-help]")?.click()}>
          Site help
        </button>
      )}
      {offer && !motionRun && (
        <div
          className={styles.panel}
          data-still={still}
          onFocus={() => setEngaged(true)}
          onPointerDown={() => setEngaged(true)}
          onClick={(event) => {
            if (!(event.target as Element).closest("button,input,select,a"))
              event.currentTarget.querySelector<HTMLButtonElement>("[data-skip]")?.click();
          }}
        >
          <PipLine key={text} text={text} reduced={still} onFinish={() => setSpoken(text)} />
          {lesson && diagram && (
            <Lesson
              spec={diagram}
              reduced={still}
              narration={canSpeak}
              guided={lesson === "guided"}
              focusFirstCoin={focusFirstCoin}
            />
          )}
          {!storySteps && step >= 0 && text && (
            <Speak hintOnly rating={{ activity: game.activity, surface: "coach",
              encounter: `${game.sessionId ?? game.started}/${game.question?.id}` }} playerId={child.id} parts={[text]} autoHint={text} turn={step} hintAudio={hintAudio} onReplayHint={motionDemo ? (value) => animateHint(value) : undefined} />
          )}
          {(still || text === spoken) && (
            <div className={styles.actions}>
              {canHelp && offer !== "break" && (
                <>
                  {bonusMotion && motionDemo && <button disabled={busy} onClick={() => void accept("visual", true)}>Watch Pip</button>}
                  {visualFirst && showLesson}
                  {step < 0 && (
                    <button
                      data-pip-point={!visualFirst ? "clue" : undefined}
                      disabled={busy}
                      data-request-hint={motionDemo ? undefined : ""}
                      onClick={() => void accept("clue")}
                    >
                      Give me a clue
                    </button>
                  )}
                  {step >= 0 && shownStep < steps.length - 1 && (
                    <button data-request-hint={motionDemo ? undefined : ""} disabled={busy} onClick={(event) => void advance(event.detail === 0)}>
                      {shownStep === 0 ? "Guide me" : shownStep === 1 ? "Step by step" : "A different example"}
                    </button>
                  )}
                  {!visualFirst && showLesson}
                </>
              )}
              {offer === "friendly" && !answer && <button onClick={() => setAnswer(true)}>Tell me!</button>}
              {playing && (
                <button disabled={busy} onClick={pause}>
                  Take a break
                </button>
              )}
              {canSpeak && step < 0 && <ReadAloud key={text} text={text} />}
              <button onClick={() => close()}>{playing ? "Let me try" : "Thanks, Pip"}</button>
              <button onClick={() => close(true)}>Maybe later</button>
            </div>
          )}
          {canHelp && step < 0 && !game.hints && offer !== "break" && (
            <small>{diagram ? "A clue or a lesson uses one game hint." : "A clue uses one game hint."}</small>
          )}
        </div>
      )}
    </aside>
  );
}
