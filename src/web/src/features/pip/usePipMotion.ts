import { useEffect, useEffectEvent, useReducer, useRef } from "react";
import {
  duration,
  entrances,
  exits,
  gestures,
  initialMotion,
  pick,
  transition,
  type Variation,
} from "./motion";
import { idleGap, pipConfig, type Frequency } from "./pipConfig";
import { busyPage } from "./usePipPosition";

export function usePipMotion(active: boolean, still: boolean, ambient: boolean, frequency: Frequency) {
  const [motion, dispatch] = useReducer(transition, initialMotion);
  const last = useRef<{ entry?: Variation; exit?: Variation; gesture?: Variation }>({});
  function enter(expand: boolean) {
    const variation = pick<Variation>(entrances, last.current.entry);
    last.current.entry = variation;
    dispatch({ type: expand ? "open" : "enter", variation });
  }
  function close(exit: boolean) {
    if (!exit) return dispatch({ type: "close" });
    const variation = pick<Variation>(exits, last.current.exit);
    last.current.exit = variation;
    dispatch({ type: "dismiss", variation });
  }
  const arrive = useEffectEvent(() => enter(false));
  useEffect(() => {
    if (!active || !ambient) return;
    const timer = setTimeout(arrive, 0);
    return () => clearTimeout(timer);
  }, [active, ambient]);

  useEffect(() => {
    if (!active) return;
    const delay = duration(motion);
    if (!delay) return;
    const timer = setTimeout(
      () => dispatch(still ? { type: "still" } : { type: "finished", current: motion }),
      still ? 0 : delay,
    );
    return () => clearTimeout(timer);
  }, [motion, active, still]);

  const sleeping = motion.phase === "sleeping";
  const idleSince = useRef(0);
  useEffect(() => {
    if (!active || !ambient || still) return;
    idleSince.current = Date.now();
    function wake() {
      idleSince.current = Date.now();
      if (sleeping) dispatch({ type: "gesture", variation: "blink" });
    }
    const inputs = ["pointerdown", "keydown", "scroll"];
    inputs.forEach((name) => window.addEventListener(name, wake, { passive: true }));
    return () => inputs.forEach((name) => window.removeEventListener(name, wake));
  }, [active, ambient, still, sleeping]);

  useEffect(() => {
    if (!active || !ambient || still || motion.phase !== "idle") return;
    let timer: ReturnType<typeof setTimeout>;
    function idle() {
      if (busyPage() || Date.now() - idleSince.current < 2_500) {
        timer = setTimeout(idle, idleGap(frequency));
        return;
      }
      const options = frequency === "low" ? gestures.slice(0, 3) : gestures;
      const variation =
        Date.now() - idleSince.current >= pipConfig.motion.sleepy
          ? "sleep"
          : pick<Variation>(options, last.current.gesture);
      last.current.gesture = variation;
      dispatch({ type: "gesture", variation });
    }
    timer = setTimeout(idle, idleGap(frequency));
    return () => clearTimeout(timer);
  }, [active, ambient, still, motion.phase, frequency]);
  function wake() {
    idleSince.current = Date.now();
    if (sleeping) dispatch({ type: "gesture", variation: "wave" });
  }
  return { motion, wake, open: () => enter(true), close, move: () => dispatch({ type: "move" }) };
}
