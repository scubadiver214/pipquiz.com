"use client";

import { useEffectEvent, useLayoutEffect, useRef } from "react";
import Shape from "./Shape";
import { createRunner, type Mode, type Outcome } from "./runner";
import type { Exclusion } from "./scoring";
import styles from "./runner.module.css";

type Props = { mode: Mode; onEnd: (outcome: Outcome) => void };

export default function Runner({ mode, onEnd }: Props) {
  const pad = useRef<HTMLButtonElement>(null);
  const finish = useEffectEvent(onEnd);
  const practice = mode.kind === "practice";
  const input = practice ? undefined : mode.input;
  const form = practice ? undefined : mode.form;
  const runner = useRef<ReturnType<typeof createRunner> | null>(null);

  useLayoutEffect(() => {
    const target = pad.current!;
    target.focus({ preventScroll: true });
    let raf = 0;
    let closed = false;
    const game = createRunner(input && form ? { kind: "round", input, form } : { kind: "practice" },
      performance.now(), shape => {
        // Both SVGs are already mounted. No I/O or React scheduling on frame boundaries.
        target.dataset.shape = shape ?? "blank";
        target.setAttribute("aria-label", shape === "star" ? "Star" : shape === "moon" ? "Moon" : "Blank");
      }, outcome => {
        closed = true;
        cancelAnimationFrame(raf);
        finish(outcome);
      });
    runner.current = game;
    const hidden = () => { if (document.hidden) game.stop("hidden"); };
    const blur = () => game.stop(document.hidden ? "hidden" : "interrupted");
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.repeat) game.stop("stopped");
    };
    const tick = () => {
      if (document.hidden || !document.hasFocus()) return blur();
      game.frame(performance.now());
      if (!closed) raf = requestAnimationFrame(tick);
    };
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    document.addEventListener("visibilitychange", hidden, options);
    window.addEventListener("blur", blur, options);
    window.addEventListener("pagehide", blur, options);
    window.addEventListener("keydown", escape, options);
    if (document.hidden || !document.hasFocus()) blur();
    else raf = requestAnimationFrame(tick);
    return () => {
      closed = true;
      cancelAnimationFrame(raf);
      listeners.abort();
      runner.current = null;
    };
  }, [form, input]);

  const stop = (reason: Exclusion) => runner.current?.stop(reason);
  return (
    <section className={styles.stage} aria-labelledby="watch-title">
      <h1 id="watch-title">{practice ? "Practice with Pip" : "Pip’s Star Watch"}</h1>
      <button className={styles.pad} ref={pad} aria-describedby="watch-controls"
        onPointerDown={event => {
          if (!event.isTrusted || !event.isPrimary || event.button !== 0) return;
          event.currentTarget.focus({ preventScroll: true });
          runner.current?.press(performance.now(), event.pointerType === "touch" ? "Touch" :
            event.pointerType === "pen" ? "Pen" : "Mouse");
        }}
        onKeyDown={event => {
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          if (event.isTrusted && !event.repeat) runner.current?.press(performance.now(), "Keyboard");
        }}
        onClick={event => {
          // Assistive button activation without a preceding pointer or keyboard event.
          if (event.isTrusted && event.detail === 0) runner.current?.press(performance.now(), "Button");
        }}>
        <Shape name="star" /><Shape name="moon" />
      </button>
      <p id="watch-controls">{practice ? "Tap the star or press Space. Let the moon go by." :
        input === "Keyboard" ? "Press Escape to stop." : "You can stop at any time."}</p>
      <div className={styles.controls}>
        <button onClick={() => stop("stopped")}>Stop</button>
        <button onClick={() => stop("break")}>Take a break</button>
        {!practice && <button onClick={() => stop("help")}>I had help</button>}
      </div>
    </section>
  );
}
