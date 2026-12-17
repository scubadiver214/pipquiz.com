"use client";

import { useEffect, useRef, useState } from "react";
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
  const session = useRef("");
  const seq = useRef(1);
  const best = useRef(previousBest);
  const pending = useRef<Action | null>(null);
  const locked = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    async function start() {
      try {
        const res = await post("", { activityId, level }, controller.signal);
        const data: Start<Config> = await res.json();
        if (controller.signal.aborted) return;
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
      game.exit();
    };
  }, [activityId, level, run, game]);

  function restart() {
    pending.current = null;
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

  async function complete(path: string, stars: number) {
    await post(path + "complete");
    game.complete(best.current > 0 && stars > best.current);
    best.current = Math.max(best.current, stars);
    setStars(stars);
  }

  async function submit(action: Action) {
    if (locked.current) return false;
    locked.current = true;
    setBusy(true);
    setError("");
    pending.current = action;
    const path = "/" + session.current + "/";
    try {
      if (action.kind === "hint") {
        const current = game.snapshot();
        const progression = storyHints(current.question?.id);
        let hint = current.question?.hint ?? "";
        // The first clue records the hint for scoring. Later steps expand that clue.
        if (!progression || current.hints === 0) {
          const res = await post(path + "hint", action.body);
          hint = (await res.json()).hint;
          seq.current++;
        }
        game.hint();
        setMessage(progression?.[Math.min(current.hints, progression.length - 1)] ?? hint);
        setTurn((n) => n + 1);
        setFeedback("think");
      } else if (action.kind === "attempts") {
        if (game.snapshot().event !== "ANSWER_SUBMITTED") game.submit();
        const res = await post(path + "attempts", action.body);
        const data: Attempt<Config> = await res.json();
        seq.current++;
        game.answer(data.correct, data.item);
        setItem(data.item);
        setTurn((n) => n + 1);
        setFeedback(data.correct ? "cheer" : "oops");
        setMessage(data.coaching);
        if (!data.correct && data.item?.renderer === "sequence") {
          const body = { seq: seq.current };
          pending.current = { kind: "hint", body };
          await post(path + "hint", body);
          seq.current++;
          game.hint();
          setMessage("Watch again");
        }
        if (data.levelCleared) {
          pending.current = { kind: "complete", stars: data.stars };
          await complete(path, data.stars);
        }
      } else {
        await complete(path, action.stars);
      }
      pending.current = null;
      return true;
    } catch (e) {
      if (e instanceof PlayError && [401, 403, 404, 409, 410].includes(e.status)) pending.current = null;
      setError(e instanceof PlayError ? e.message : "Could not reach the activity. Try that turn again.");
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return {
    item,
    stars,
    turn,
    feedback,
    message,
    error,
    busy,
    paused,
    game,
    setPaused: (value: boolean) => {
      game.pause(value);
      changePause(value);
    },
    restart,
    attempt: (response: object) => submit({ kind: "attempts", body: { seq: seq.current, response } }),
    hint: () => submit({ kind: "hint", body: { seq: seq.current } }),
    retry: () => (pending.current ? submit(pending.current) : restart()),
  };
}
