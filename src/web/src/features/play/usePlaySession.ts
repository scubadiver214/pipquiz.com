"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { storyHints } from "../story/hints";
import { trackActivity } from "../reports/activity";
import { createGameEvents } from "../pip/gameEvents";
import { readProblemMessage } from "@/features/auth/problemDetails";

export type PlayItem<Config> = {
  id: string;
  renderer: string;
  prompt: string;
  hint: string;
  config: Config;
};
type Start<Config> = { sessionId: string; item: PlayItem<Config>; resumed: boolean };
type Attempt<Config> = {
  correct: boolean;
  coaching: string;
  item: PlayItem<Config> | null;
  finishedItem: boolean;
  levelCleared: boolean;
  stars: number;
};
class PlayError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function post(path: string, body?: unknown, signal?: AbortSignal) {
  const res = await fetch("/api/play/sessions" + path, {
    method: "POST",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  if (!res.ok) throw new PlayError(res.status, await readProblemMessage(res, "Please try again."));
  return res;
}

type Action =
  | { kind: "attempts"; body: { seq: number; response: object } }
  | { kind: "hint"; body: { seq: number } }
  | { kind: "pictures"; body: { itemId: string } }
  | { kind: "complete"; stars: number };

export function usePlaySession<Config>(activityId: string, level = 1, previousBest = 0) {
  const [game] = useState(() => createGameEvents(activityId, level));
  useEffect(() => trackActivity(game), [game]);
  const [run, setRun] = useState(0);
  const [item, setItem] = useState<PlayItem<Config> | null>(null);
  const [stars, setStars] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [turn, setTurn] = useState(0);
  const [feedback, setFeedback] = useState<"idle" | "cheer" | "think" | "oops">("idle");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [paused, changePause] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const celebration = useRef<(() => void) | null>(null);
  const activeRun = useRef<AbortSignal | null>(null);
  const finishCelebration = useCallback(() => {
    const resolve = celebration.current;
    celebration.current = null;
    resolve?.();
  }, []);
  const session = useRef("");
  const held = useRef(false);
  const [motionHeld, setMotionHeld] = useState(false);
  const [motionControl] = useState(() => (value: boolean) => {
    held.current = value;
    setMotionHeld(value);
  });
  const seq = useRef(1);
  const best = useRef(previousBest);
  const pending = useRef<Action | null>(null);
  const locked = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    activeRun.current = controller.signal;
    async function start() {
      try {
        const url = new URL(window.location.href);
        const resumeSessionId = url.searchParams.get("resume");
        const res = await post("", { activityId, level, resumeSessionId }, controller.signal);
        const data: Start<Config> = await res.json();
        if (controller.signal.aborted) return;
        if (resumeSessionId) {
          url.searchParams.delete("resume");
          window.history.replaceState(window.history.state, "", url);
        }
        session.current = data.sessionId;
        seq.current = Number(res.headers.get("X-Play-Next-Seq"));
        game.start(data.item, {
          sessionId: data.sessionId,
          resumed: data.resumed,
          hinted: res.headers.get("X-Play-Item-Hinted") === "1",
        });
        setItem(data.item);
        setMessage(data.resumed ? "Welcome back. Pick up here." : "");
      } catch (e) {
        if (!controller.signal.aborted)
          setError(
            e instanceof PlayError
              ? [400, 403].includes(e.status)
                ? "Finish the last level first."
                : e.message
              : "Could not open the level.",
          );
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    // Only create a session if this mount survives the initial render.
    const timer = setTimeout(start, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
      finishCelebration();
      session.current = "";
      pending.current = null;
      locked.current = false;
      game.exit();
    };
  }, [activityId, level, run, game, finishCelebration]);

  function restart() {
    pending.current = null;
    finishCelebration();
    setCelebrating(false);
    session.current = "";
    setItem(null);
    setStars(null);
    setFeedback("idle");
    changePause(false);
    setBusy(true);
    setError("");
    setMessage("");
    setRun((n) => n + 1);
  }

  function finishLevel(stars: number) {
    game.complete(best.current > 0 && stars > best.current);
    best.current = Math.max(best.current, stars);
    setStars(stars);
  }

  async function submit(action: Action, onHint?: (text: string) => void) {
    const signal = activeRun.current;
    if (locked.current || !signal || signal.aborted || !session.current) return false;
    locked.current = true;
    setBusy(true);
    setError("");
    pending.current = action;
    const path = "/" + session.current + "/";
    try {
      if (action.kind === "pictures") {
        const res = await post(path + "pictures", action.body, signal);
        const next: PlayItem<Config> = await res.json();
        if (signal.aborted) return false;
        game.present(next);
        setItem(next);
        setTurn(n => n + 1);
        setFeedback("idle");
        setMessage("");
      } else if (action.kind === "hint") {
        const current = game.snapshot();
        const progression = storyHints(current.question?.id);
        let hint = current.question?.hint ?? "";
        // The first clue records the hint for scoring. Later steps expand that clue.
        if (!progression || current.hints === 0) {
          const res = await post(path + "hint", action.body);
          hint = (await res.json()).hint;
          if (signal.aborted) return false;
          seq.current++;
        }
        game.hint();
        const text = progression?.[Math.min(current.hints, progression.length - 1)] ?? hint;
        setMessage(text);
        setTurn((n) => n + 1);
        setFeedback("think");
        onHint?.(text);
      } else if (action.kind === "attempts") {
        if (game.snapshot().event !== "ANSWER_SUBMITTED") game.submit();
        const res = await post(path + "attempts", action.body);
        const data: Attempt<Config> = await res.json();
        if (signal.aborted) return false;
        seq.current++;
        game.answer(data.correct, data.correct ? undefined : data.item);
        setFeedback(data.correct ? "cheer" : "oops");
        setMessage(data.coaching);
        if (data.correct) {
          const wait = new Promise<void>((resolve) => { celebration.current = resolve; });
          setCelebrating(true);
          // Save a cleared level as soon as the answer is accepted, while Pip celebrates.
          if (data.levelCleared) {
            pending.current = { kind: "complete", stars: data.stars };
            const [saved] = await Promise.allSettled([post(path + "complete"), wait]);
            if (signal.aborted) return false;
            if (saved.status === "rejected") throw saved.reason;
          } else {
            await wait;
            if (signal.aborted) return false;
          }
          setCelebrating(false);
          if (data.item) game.present(data.item);
        }
        setItem(data.item);
        setTurn((n) => n + 1);
        if (!data.correct && data.item?.renderer === "sequence") {
          const body = { seq: seq.current };
          pending.current = { kind: "hint", body };
          await post(path + "hint", body);
          if (signal.aborted) return false;
          seq.current++;
          game.hint();
          setMessage("Watch again");
        }
        if (data.levelCleared) finishLevel(data.stars);
      } else {
        await post(path + "complete");
        if (signal.aborted) return false;
        finishLevel(action.stars);
      }
      pending.current = null;
      return true;
    } catch (e) {
      if (signal.aborted) return false;
      setCelebrating(false);
      if (e instanceof PlayError && [401, 403, 404, 409, 410].includes(e.status)) pending.current = null;
      setError(e instanceof PlayError ? e.message : "Could not reach the activity. Try that turn again.");
      return false;
    } finally {
      if (!signal.aborted) {
        locked.current = false;
        setBusy(false);
      }
    }
  }

  return {
    item,
    stars,
    turn,
    feedback,
    message,
    error,
    busy: busy || motionHeld,
    motionControl,
    celebrating,
    finishCelebration,
    paused,
    game,
    setPaused: (value: boolean) => {
      game.pause(value);
      changePause(value);
    },
    restart,
    changePictures: () => item && !held.current && submit({ kind: "pictures", body: { itemId: item.id } }),
    attempt: (response: object) => held.current ? Promise.resolve(false) : submit({ kind: "attempts", body: { seq: seq.current, response } }),
    hint: (onHint?: (text: string) => void) => submit({ kind: "hint", body: { seq: seq.current } }, onHint),
    retry: () => (pending.current ? submit(pending.current) : restart()),
  };
}
