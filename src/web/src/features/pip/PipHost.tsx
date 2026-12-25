"use client";

import { Activity, useEffect, useState, useRef, useEffectEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchChildrenFromBrowser } from "../children/api";
import PipCharacter from "./PipCharacter";
import { useSchedules } from "./PipProvider";
import { eligible, record, intensity } from "./interaction";
import { usePipMotion } from "./usePipMotion";
import { hasBubble } from "./motion";
import { busyPage } from "./usePipPosition";

import { usePathname } from "next/navigation";
import type { Child } from "../children/api";
import PipBubble from "./PipBubble";
import { preferences, pipApi, type Preferences, type Turn, type Trigger } from "./pipApi";
import { HttpPipMessageProvider as provider, type Reply } from "./HttpPipMessageProvider";
import { randomGap, pipConfig } from "./pipConfig";
import { next } from "./engagement";
import { pipEvents, celebrations, userIdle, PipHistoryDeleted } from "./events";

import { pipSound } from "./pipSound";
import { useReducedMotion } from "./useReducedMotion";

export default function PipHost({ active }: { active: boolean }) {
  const reduced = useReducedMotion();
  const path = usePathname();
  const query = useQuery({
    queryKey: ["children"],
    queryFn: fetchChildrenFromBrowser,
    enabled: active,
    refetchOnWindowFocus: "always",
  });
  const child = query.data?.children.find((c) => c.active);
  const options = preferences(child?.id ?? "");
  const prefs = useQuery({ ...options, enabled: active && options.enabled }).data;
  if (query.error || !child || !prefs?.enabled) return null;
  return (
    <Companion
      key={[child.id, prefs.persistHistory, prefs.freeText, prefs.aiConversations, prefs.microphone].join(
        "-",
      )}
      child={child}
      prefs={prefs}
      path={path}
      active={active}
      still={reduced || child.calmMode || prefs.animations === "reduced"}
    />
  );
}

type Props = { child: Child; prefs: Preferences; path: string; active: boolean; still: boolean };
function Companion({ child, prefs, path, active, still }: Props) {
  const client = useQueryClient();
  const id = child.id;
  const [turn, setTurn] = useState<Turn | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [automatic, setAutomatic] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [listening, setListening] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const [visible, setVisible] = useState(true);
  const [expired, setExpired] = useState<string | null>(null);
  const hold = !!prefs.dismissedUntil && expired !== prefs.dismissedUntil;
  const sessions = useSchedules();
  const [withdrawn, setWithdrawn] = useState(false);
  const manualOnly =
    quiet ||
    hold ||
    withdrawn ||
    !prefs.randomAppearances ||
    ["quiet", "minimal"].includes(intensity(prefs)) ||
    path === "/account";
  const actor = usePipMotion(active && visible, still, !manualOnly, prefs.frequency);
  const [practicing, setPracticing] = useState(false);
  const timing = useRef({ input: 0, appearance: null as number | null, gap: 0, lines: 0 });
  const shown = useRef(false);
  const allowed =
    active &&
    prefs.randomAppearances &&
    prefs.preset !== "quiet" &&
    !still &&
    !hold &&
    !quiet &&
    path === "/hub";
  const visibleBubble = hasBubble(actor.motion.phase);
  const ready = actor.motion.phase === "conversation";

  async function request(trigger: Trigger, reply?: Reply) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setListening(false);
    setBusy(true);
    setFailed(false);
    try {
      if (!reply) {
        setTurn(null);
        setHistory([]);
      }
      const result =
        reply && turn
          ? await provider.send(id, turn.conversationId, reply, controller.signal)
          : await provider.start(id, trigger, controller.signal);
      if (controller.signal.aborted) return;
      if (result.intent === "dismissal") {
        pending.current = null;
        setBusy(false);
        setHistory([]);
        setTurn(null);
        void dismiss(true);
        return;
      }
      if (reply && turn) {
        const label =
          "quickReplyId" in reply
            ? turn.quickReplies.find((q) => q.id === reply.quickReplyId)?.label
            : "Sent a message";
        setHistory((past) => [...past, "Pip · " + turn.message.body, "You · " + label]);
      }
      timing.current.lines = reply ? timing.current.lines + 1 : 1;
      setTurn({ ...result, done: result.done || timing.current.lines >= pipConfig.lines });
      void client.invalidateQueries({ queryKey: ["pip", "history", id], refetchType: "none" });
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  function show(trigger: Trigger) {
    if (shown.current || pending.current) return;
    shown.current = true;
    document.dispatchEvent(new Event("pipquiz:open-pip"));
    setOpen(true);
    setListening(false);
    setAutomatic(trigger !== "manual");
    if (trigger === "manual" && prefs.sound && child.soundOn) pipSound();
    actor.open();
    setPracticing(false);
    timing.current.appearance = Date.now();
    timing.current.gap = randomGap(prefs.frequency);
    record(sessions(id), Date.now(), timing.current.gap, trigger === "manual" ? "manual" : "appeared");
    if (trigger !== "manual" || !turn || failed) void request(trigger);
  }
  function close(exit = false) {
    actor.close(exit || manualOnly);
    if (exit) setWithdrawn(true);
    if ((!exit && shown.current) || document.activeElement?.closest("[data-pip-dock]"))
      document.querySelector<HTMLButtonElement>("[data-pip-talk]")?.focus({ preventScroll: true });
    if (pending.current) {
      pending.current.abort();
      pending.current = null;
      setTurn(null);
      setBusy(false);
    }
    shown.current = false;
    setListening(false);
    setOpen(false);
    setAutomatic(false);
    timing.current.input = Date.now();
    if (path === "/account") void client.invalidateQueries({ queryKey: ["pip", "history", id] });
  }
  const yieldToHelp = useEffectEvent(() => {
    if (shown.current) close();
  });
  useEffect(() => {
    const switchPanel = () => yieldToHelp();
    document.addEventListener("pipquiz:open-help", switchPanel);
    return () => document.removeEventListener("pipquiz:open-help", switchPanel);
  }, []);
  async function dismiss(alreadySaved = false) {
    record(sessions(id), Date.now(), randomGap(prefs.frequency), "declined");
    close(true);
    setQuiet(true);
    try {
      if (!alreadySaved) await pipApi(id, "dismiss", "POST");
      await client.invalidateQueries({ queryKey: preferences(id).queryKey });
    } catch {
      setFailed(true);
    }
  }
  useEffect(() => {
    const until = Date.parse(prefs.dismissedUntil ?? "") - Date.now();
    if (!prefs.dismissedUntil) return;
    const timer = setTimeout(
      () => {
        setExpired(prefs.dismissedUntil);
        setWithdrawn(false);
        setQuiet(false);
      },
      Math.max(0, until),
    );
    return () => clearTimeout(timer);
  }, [prefs.dismissedUntil]);
  useEffect(() => {
    function visibility() {
      timing.current.input = Date.now();
      timing.current.appearance = Date.now();
      timing.current.gap = randomGap(prefs.frequency);
      sessions(id).greeted = true;
      setVisible(!document.hidden);
    }
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, [prefs.frequency, id, sessions]);
  const leave = useEffectEvent(() => close(true));
  const forget = useEffectEvent((event: Event) => {
    if (!(event instanceof PipHistoryDeleted) || event.childId !== id) return;
    if (event.conversationId && event.conversationId !== turn?.conversationId) return;
    close();
    setTurn(null);
    setHistory([]);
  });
  useEffect(() => {
    pipEvents.addEventListener("PIP_HISTORY_DELETED", forget);
    return () => pipEvents.removeEventListener("PIP_HISTORY_DELETED", forget);
  }, []);
  useEffect(() => {
    if (!visible || !open || !automatic || !active) return;
    const timer = setTimeout(leave, allowed ? pipConfig.leave : 0);
    return () => clearTimeout(timer);
  }, [active, open, automatic, visible, allowed]);

  const decide = useEffectEvent((returning: boolean) => {
    if (busyPage() || shown.current || pending.current || !allowed || !eligible(sessions(id), Date.now()))
      return;
    const t = timing.current;
    const decision = next({
      preferences: prefs,
      calm: child.calmMode,
      reduced: still,
      path,
      open,
      composing: !!document.activeElement?.matches("input, select, textarea, [contenteditable=true]"),
      count: sessions(id).count,
      now: Date.now(),
      lastInput: t.input,
      lastAppearance: t.appearance,
      gap: t.gap,
      returning,
    });
    if (decision.mode === "appear") {
      if (decision.trigger === "idle") pipEvents.dispatchEvent(new Event(userIdle));
      show(decision.trigger);
    }
  });
  const celebrate = useEffectEvent(async (signal: AbortSignal, initial: boolean) => {
    const t = timing.current;
    if (
      !allowed ||
      !prefs.achievementCelebrations ||
      document.hidden ||
      shown.current ||
      !eligible(sessions(id), Date.now()) ||
      busyPage() ||
      (t.appearance && Date.now() - t.appearance < t.gap)
    )
      return false;
    try {
      const rows = await pipApi<{ id: string; kind: string }[]>(id, "events");
      if (!rows.length || signal.aborted || shown.current || document.hidden) return false;
      const event = rows[0];
      await pipApi(id, "events/" + event.id + "/consume", "POST");
      if (!signal.aborted && !busyPage() && allowed && !shown.current && eligible(sessions(id), Date.now())) {
        show(event.kind === "milestone" ? "milestone" : "celebrate");
        return true;
      }
    } catch {
      if (!initial) return false;
    }
    return false;
  });
  useEffect(() => {
    if (!allowed || !visible || open) {
      return;
    }
    const controller = new AbortController();
    let idle: ReturnType<typeof setTimeout>, random: ReturnType<typeof setTimeout>;
    const t = timing.current;
    function reset() {
      t.input = Date.now();
      clearTimeout(idle);
      idle = setTimeout(() => decide(false), pipConfig.idle);
    }
    reset();
    const first = setTimeout(async () => {
      if (document.hidden) return;
      const returning = !sessions(id).greeted;
      sessions(id).greeted = true;
      if (returning || !t.appearance) {
        if ((await celebrate(controller.signal, true)) || controller.signal.aborted) return;
        if (returning) decide(true);
      }
      if (!t.appearance) {
        t.appearance = Date.now();
        t.gap = randomGap(prefs.frequency);
      }
      random = setTimeout(() => decide(false), Math.max(0, t.appearance + t.gap - Date.now()) + 1);
    }, 0);
    const inputs = ["pointermove", "pointerdown", "keydown", "scroll"];
    inputs.forEach((event) => window.addEventListener(event, reset, { passive: true }));
    const check = () => void celebrate(controller.signal, false);
    celebrations.forEach((event) => pipEvents.addEventListener(event, check));
    return () => {
      controller.abort();
      clearTimeout(first);
      clearTimeout(idle);
      clearTimeout(random);
      inputs.forEach((event) => window.removeEventListener(event, reset));
      celebrations.forEach((event) => pipEvents.removeEventListener(event, check));
    };
  }, [allowed, visible, open, prefs.frequency, id, sessions]);
  function guide() {
    if (!active || !visible || !prefs.instructionalAnimations || busy) return;
    if (ready) return practicing || turn?.instructionalVisualization ? "lesson" : "practice";
    if (open || manualOnly || !prefs.gameRecommendations || actor.motion.phase !== "idle") return;
    if (path === "/hub") return "activity";
    if (path.startsWith("/play/")) return "level";
  }
  const pose = busy
    ? "thinking"
    : practicing
      ? "teaching"
      : listening
        ? "listening"
        : (turn?.animation ?? "idle");
  return (
    <Activity mode={active ? "visible" : "hidden"}>
      <PipCharacter
        path={path}
        open={open}
        motion={
          manualOnly && !open && !actor.motion.exit && !visibleBubble
            ? { ...actor.motion, phase: "hidden" }
            : actor.motion
        }
        guide={guide()}
        pose={pose}
        reduced={still}
        onWake={actor.wake}
        onTalk={() => (open ? close() : show("manual"))}
        onDismissed={() => void dismiss()}
      >
        {visibleBubble && (
          <PipBubble
            ready={ready}
            practicingChanged={setPracticing}
            turn={turn}
            reduced={still}
            scout={child.ageBand === "scout"}
            prefs={prefs}
            history={history}
            narration={prefs.narration && child.soundOn}
            listening={setListening}
            failed={failed}
            busy={busy}
            close={() => close()}
            hide={() => void dismiss()}
            interact={() => setAutomatic(false)}
            send={(reply) => void request("manual", reply)}
            restart={() => void request("manual")}
          />
        )}
      </PipCharacter>
    </Activity>
  );
}
