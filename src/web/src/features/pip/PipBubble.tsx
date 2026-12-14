"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import Dictate from "./Dictate";
import PipLine from "./PipLine";
import ReadAloud from "./lessons/ReadAloud";
import { pipConfig } from "./pipConfig";
import type { Reply } from "./HttpPipMessageProvider";
import type { Preferences, Turn } from "./pipApi";
import styles from "./bubble.module.css";

const Lesson = dynamic(() => import("./lessons/Lesson"));
const PracticePicker = dynamic(() => import("./lessons/PracticePicker"));

type Props = {
  ready: boolean;
  practicingChanged: (active: boolean) => void;
  turn: Turn | null;
  reduced: boolean;
  scout: boolean;
  prefs: Preferences;
  narration: boolean;
  history: string[];
  busy: boolean;
  failed: boolean;
  send: (reply: Reply) => void;
  close: () => void;
  hide: () => void;
  interact: () => void;
  restart: () => void;
  listening: (active: boolean) => void;
};

export default function PipBubble({
  ready,
  practicingChanged,
  turn,
  reduced,
  scout,
  prefs,
  narration,
  history,
  busy,
  failed,
  send,
  close,
  hide,
  interact,
  restart,
  listening,
}: Props) {
  const bubble = useRef<HTMLElement>(null);
  const [finished, setFinished] = useState("");
  const reveal = reduced || finished === turn?.message.id;
  useLayoutEffect(() => {
    const node = bubble.current?.querySelector<HTMLElement>("." + styles.scroll);
    if (!node || reduced) return;
    const content = node.firstElementChild as HTMLElement;
    let height = content.offsetHeight;
    let resize: Animation | undefined;
    const observer = new ResizeObserver(() => {
      const next = content.offsetHeight;
      if (!height || !next || next === height) return;
      resize?.cancel();
      resize = node.animate([{ height: height + "px" }, { height: next + "px" }], {
        duration: pipConfig.motion.open,
        easing: "cubic-bezier(.2,.8,.3,1)",
      });
      height = next;
    });
    observer.observe(content);
    return () => {
      observer.disconnect();
      resize?.cancel();
    };
  }, [reduced]);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(scout);
  const [practice, setPractice] = useState(false);
  const [instant, setInstant] = useState(false);
  const lessons = prefs.educationalHints && prefs.instructionalAnimations;
  const practicing = lessons && practice;
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && bubble.current?.getClientRects().length) close();
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [close]);
  return (
    <section
      ref={bubble}
      role="dialog"
      aria-modal="false"
      aria-label="Talk to Pip"
      className={styles.bubble}
      data-still={reduced}
      onFocus={interact}
      onPointerDown={interact}
      onClick={(e) => {
        if (!(e.target as Element).closest("button,a,input,select,summary"))
          e.currentTarget.querySelector<HTMLButtonElement>("[data-skip]")?.click();
      }}
    >
      <div className={styles.scroll}>
        <div className={styles.content}>
          <div className={styles.header}>
            <strong>
              Pip <small>Computer learning buddy</small>
            </strong>
            <button type="button" aria-label="Minimize Pip" onClick={close}>
              ×
            </button>
          </div>
          {!practicing && history.length > 0 && (
            <details>
              <summary>Earlier in this chat</summary>
              <ol>
                {history.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ol>
            </details>
          )}
          {practicing ? (
            <PracticePicker scout={scout} reduced={reduced} narration={narration} />
          ) : failed ? (
            <p role="status">I’m here when you’re ready.</p>
          ) : turn ? (
            <>
              <PipLine
                key={turn.message.id}
                waiting={!ready}
                text={turn.message.body}
                reduced={reduced}
                speed={instant ? 0 : pipConfig.typing}
                onFinish={() => {
                  setFinished(turn.message.id);
                  listening(turn.animation === "talking");
                }}
              />
              {reveal && (
                <div className={styles.responses}>
                  {turn.action && <Link href={turn.action.href}>{turn.action.label}</Link>}
                  {narration && <ReadAloud key={turn.message.id} text={turn.message.body} />}
                  {lessons && turn.instructionalVisualization !== null && (
                    <Lesson
                      spec={turn.instructionalVisualization}
                      reduced={reduced}
                      narration={narration}
                      practice
                    />
                  )}
                  {!turn.done && (
                    <>
                      <div className={styles.replies}>
                        {turn.quickReplies.map((q) => (
                          <button
                            key={q.id}
                            disabled={busy}
                            onClick={() => {
                              setText("");
                              send({ quickReplyId: q.id });
                            }}
                          >
                            {q.label}
                          </button>
                        ))}
                      </div>
                      {prefs.freeText &&
                        (typing ? (
                          <>
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (!busy && text.trim()) {
                                  send({ text: text.trim() });
                                  setText("");
                                }
                              }}
                            >
                              <input
                                aria-label="Message for Pip"
                                value={text}
                                disabled={busy}
                                autoComplete="off"
                                onFocus={() => listening(true)}
                                onBlur={() => listening(false)}
                                onChange={(e) => setText(e.target.value)}
                                maxLength={pipConfig.messageLength}
                              />
                              <button disabled={busy || !text.trim()}>Send</button>
                            </form>
                            {prefs.microphone && !busy && <Dictate draft={setText} />}
                          </>
                        ) : (
                          <button onClick={() => setTyping(true)}>Say something else</button>
                        ))}
                    </>
                  )}
                </div>
              )}
            </>
          ) : (
            <p role="status">Opening…</p>
          )}
          {!practicing && (failed || (reveal && turn?.done)) && (
            <button disabled={busy} onClick={restart}>
              Talk again
            </button>
          )}
          {lessons && (practicing || reveal || failed) && (
            <button
              data-pip-point={practice ? undefined : "practice"}
              aria-expanded={practice}
              onClick={() => {
                setPractice(!practice);
                practicingChanged(!practice);
                listening(false);
              }}
            >
              {practice ? "Close practice" : "Practice with Pip"}
            </button>
          )}
          {!practicing && !reduced && (
            <label className={styles.instant}>
              <input
                type="checkbox"
                checked={instant}
                onChange={(event) => setInstant(event.target.checked)}
              />
              Show words instantly
            </label>
          )}
          <button
            type="button"
            onClick={() => {
              close();
              document.querySelector<HTMLButtonElement>("[data-site-help]")?.click();
            }}
          >
            Site help
          </button>
          <button className={styles.hide} onClick={hide}>
            Hide for a quiet screen
          </button>
        </div>
      </div>
    </section>
  );
}
