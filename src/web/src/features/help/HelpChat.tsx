"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Icon from "@/components/Icon";
import type { Audience } from "../tour/Tour";
import { answer, matchTopic, suggestions, type Topic } from "./topics";
import { append, remember, restore } from "./thread";
import styles from "./help.module.css";

function ChatIcon() {
  return (
    <svg aria-hidden="true" width="25" height="25" viewBox="0 0 28 28" fill="none">
      <path
        d="M24.5 12.7c0 5.4-4.6 9.5-10.5 9.5-1.1 0-2.3-.2-3.4-.5l-5.7 2.7.9-5.6a9 9 0 0 1-2.3-6.1C3.5 7.4 8.1 3 14 3s10.5 4.4 10.5 9.7Z"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {[9, 14, 19].map((x) => (
        <circle key={x} cx={x} cy="13" r="1.4" fill="currentColor" />
      ))}
    </svg>
  );
}

const subscribe = () => () => {};

export default function HelpChat({ audience, scope }: { audience: Audience; scope: string }) {
  const path = usePathname();
  const game = path.startsWith("/play/") || path.startsWith("/bonus/");
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState("");
  const [thread, setThread] = useState(() => {
    const saved = restore(scope);
    // Enter a game with its board clear. The thread is still available.
    return game ? { ...saved, open: false } : saved;
  });
  // Wait until hydration to show a panel restored from browser storage.
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const open = hydrated && thread.open;
  const last = thread.topics.at(-1);
  useEffect(() => {
    const switchToPip = () => setThread(prev => prev.open ? { ...prev, open: false } : prev);
    document.addEventListener("pipquiz:open-pip", switchToPip);
    return () => document.removeEventListener("pipquiz:open-pip", switchToPip);
  }, []);

  useEffect(() => remember(scope, thread), [scope, thread]);
  useLayoutEffect(() => {
    const dialog = panel.current;
    if (!open || !dialog) return;
    // Don't bring up a touch keyboard just to browse the suggested questions.
    const target = window.matchMedia("(pointer: fine)").matches ? input : log;
    target.current?.focus({ preventScroll: true });
    const viewport = window.visualViewport;
    if (!viewport) return;
    function fitKeyboard() {
      if (!viewport || !dialog) return;
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      dialog.style.setProperty("--keyboard", inset + "px");
      dialog.style.setProperty("--visible-height", viewport.height + "px");
    }
    fitKeyboard();
    viewport.addEventListener("resize", fitKeyboard);
    viewport.addEventListener("scroll", fitKeyboard);
    return () => {
      viewport.removeEventListener("resize", fitKeyboard);
      viewport.removeEventListener("scroll", fitKeyboard);
    };
  }, [open]);
  useLayoutEffect(() => {
    const node = log.current;
    if (node) {
      // Show the whole newest answer, even when the suggestions need scrolling.
      const newest = node.querySelector<HTMLElement>("[role=log] > div:last-child");
      node.scrollTop = newest ? newest.offsetTop - 12 : 0;
    }
  }, [open, thread.topics, path]);

  function minimize(returnFocus = true) {
    setDraft("");
    setThread((prev) => ({ ...prev, open: false }));
    if (returnFocus) requestAnimationFrame(() => launcher.current?.focus({ preventScroll: true }));
  }

  function ask(topic: Topic) {
    setThread((prev) => append(prev, topic));
    setDraft("");
    if (window.matchMedia("(pointer: fine)").matches) input.current?.focus({ preventScroll: true });
  }

  return (
    <>
      <button
        ref={launcher}
        data-site-help=""
        type="button"
        className={styles.launcher}
        data-game={game}
        aria-label="Help"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? "site-help" : undefined}
        onClick={() => {
          if (open) minimize();
          else {
            document.dispatchEvent(new Event("pipquiz:open-help"));
            setThread((prev) => ({ ...prev, open: true }));
          }
        }}
      >
        <ChatIcon /> <span>Help</span>
      </button>
      {open &&
        createPortal(
          <section
            ref={panel}
            id="site-help"
            role="dialog"
            aria-modal="false"
            aria-label="PipQuiz Help"
            className={styles.panel}
            onKeyDown={(event) => {
              // Game shortcuts should never interpret a Help search as a move.
              event.stopPropagation();
              if (event.key === "Escape") minimize();
            }}
          >
            <div className={styles.heading}>
              <ChatIcon />
              <h2>PipQuiz Help</h2>
              {last && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft("");
                    setThread({ open: true, topics: [] });
                    input.current?.focus();
                  }}
                >
                  Clear chat
                </button>
              )}
              <button type="button" aria-label="Minimize Help" onClick={() => minimize()}>
                <Icon name="close" size={16} />
              </button>
            </div>
            <div
              className={styles.scroll}
              role="region"
              ref={log}
              tabIndex={0}
              aria-label="Help conversation"
            >
              <div role="log" aria-live="polite" aria-relevant="additions">
                <p className={styles.reply}>
                  Hi! I can help you find your way around PipQuiz. What are you looking for?
                </p>
                {thread.topics.map((topic, index) => {
                  const { question, text, links } = answer(topic, audience);
                  return (
                    <div key={index + topic}>
                      <p className={styles.question}>{question}</p>
                      <div className={styles.reply}>
                        {text}
                        <div className={styles.links}>
                          {links.map(({ label, href }) => (
                            <Link key={href} href={href} prefetch={false} onNavigate={() => minimize(false)}>
                              {label} <Icon name="arrowRight" size={15} />
                            </Link>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className={styles.suggestions} role="group" aria-label="Suggested questions">
                {suggestions(path, audience, last)
                  .filter((topic) => topic !== last)
                  .slice(0, last ? 2 : 3)
                  .map((topic) => (
                    <button key={topic} type="button" onClick={() => ask(topic)}>
                      {answer(topic, audience).question}
                    </button>
                  ))}
              </div>
            </div>
            <form
              className={styles.compose}
              onSubmit={(event) => {
                event.preventDefault();
                if (draft.trim()) ask(matchTopic(draft));
              }}
            >
              <input
                ref={input}
                aria-label="Search Help"
                placeholder="Where do I find…"
                value={draft}
                maxLength={160}
                autoComplete="off"
                spellCheck={false}
                onChange={(event) => setDraft(event.target.value)}
              />
              <button aria-label="Send question" disabled={!draft.trim()}>
                <Icon name="arrowRight" size={20} />
              </button>
            </form>
            <small>Questions stay in this tab. Leave out passwords.</small>
          </section>,
          document.body,
        )}
    </>
  );
}
