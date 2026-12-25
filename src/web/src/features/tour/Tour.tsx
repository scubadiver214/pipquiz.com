"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import tour from "./chapters.json";
import { useCaptions } from "./useCaptions";
import styles from "./tour.module.css";

const { chapters, duration, version } = tour;
export type Audience = "guest" | "parent" | "setup" | "verified";
const media = `/tour/${version}`;
const key = `pipquiz:tour:${version}`;

function timestamp(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}

function readPosition() {
  try {
    const seconds = Number(localStorage.getItem(key));
    return seconds > 0 && seconds < duration ? seconds : 0;
  } catch {
    return 0;
  }
}

function savePosition(seconds: number) {
  try {
    if (seconds > 0 && seconds < duration) localStorage.setItem(key, String(seconds));
    else localStorage.removeItem(key);
  } catch {
    // Storage is optional. Private browsing must not prevent playback.
  }
}

function NextSteps({ audience, close }: { audience: Audience; close: () => void }) {
  return (
    <div className={styles.actions}>
      {audience === "verified" || audience === "setup" ? (
        <>
          {audience === "setup" ? (
            <Link href="/hub?choose=1" onClick={close}>Choose a player</Link>
          ) : (
            <Link href="/hub" onClick={close}>Go to hub</Link>
          )}
          <Link href="/account/reports" onClick={close}>Parent Dashboard</Link>
        </>
      ) : (
        <>
          <Link href="/bonus/pattern-lab" prefetch={false} onClick={close}>Try Pattern Lab</Link>
          {audience === "guest" ? (
            <Link href="/register" onClick={close}>Create a parent account</Link>
          ) : (
            <Link href="/account" onClick={close}>Finish setup</Link>
          )}
        </>
      )}
    </div>
  );
}

export default function Tour({ audience, onClose }: { audience: Audience; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<HTMLTrackElement>(null);
  const captions = useCaptions(video, track);
  const transcript = useRef<HTMLDetailsElement>(null);
  const [resume, setResume] = useState(readPosition);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [rate, setRate] = useState(1);
  const index = chapters.findLastIndex((chapter) => chapter.start <= time + 0.0005);
  const active = chapters[index];
  const playLabel = playing ? "Pause" : ended ? "Replay" : resume ? `Resume at ${timestamp(resume)}` : "Play";

  useEffect(() => {
    const player = video.current!;
    if (!dialog.current!.open) dialog.current!.showModal();
    function unavailable() {
      setFailed(true);
      if (transcript.current) transcript.current.open = true;
    }
    // Attach before setting src. A cached failure can arrive before the dialog opens.
    player.addEventListener("error", unavailable);
    if (!player.hasAttribute("src")) player.src = media + "/tour.mp4";
    if (player.error) queueMicrotask(unavailable);
    return () => {
      player.removeEventListener("error", unavailable);
      // The native pause event can arrive after React has detached its listeners.
      player.pause();
      if (player.currentTime > 0 && !player.ended) savePosition(player.currentTime);
    };
  }, []);

  function close() {
    video.current?.pause();
    dialog.current?.close();
  }

  function seek(seconds: number) {
    const player = video.current!;
    player.currentTime = seconds;
    setTime(seconds);
    setResume(0);
    setEnded(false);
    savePosition(seconds);
    // Bring the film back into view when a chapter is tapped far down the list.
    if (dialog.current!.scrollTop > 0) {
      player.focus({ preventScroll: true });
      dialog.current!.scrollTop = 0;
    }
  }

  function toggle() {
    const player = video.current!;
    if (!player.paused) return player.pause();
    if (ended) seek(0);
    else if (resume) seek(resume);
    // If the platform requires its own media controls, leave them available.
    void player.play().catch(() => setPlaying(false));
  }

  return (
    <dialog
      ref={dialog}
      className={styles.tour}
      aria-labelledby="tour-title"
      onCancel={() => video.current?.pause()}
      onClose={onClose}
    >
      <div className={styles.heading}>
        <h2 id="tour-title">PipQuiz tour</h2>
        <span>{timestamp(duration)}</span>
        <button type="button" aria-label="Close tour" onClick={close}>
          <Icon name="close" size={16} /> Close
        </button>
      </div>
      <div className={styles.body}>
        <div className={failed ? styles.fallback : styles.film}>
          <video
            ref={video}
            aria-label="PipQuiz tour"
            controls
            playsInline
            preload="metadata"
            poster={media + "/poster.jpg"}
            hidden={failed}
            onPlay={() => {
              setResume(0);
              setPlaying(true);
              setEnded(false);
            }}
            onTimeUpdate={(event) => {
              const player = event.currentTarget;
              setTime(player.currentTime);
              if (!player.paused && Math.floor(player.currentTime / 5) !== Math.floor(time / 5)) {
                savePosition(player.currentTime);
              }
            }}
            onSeeked={(event) => {
              const at = event.currentTarget.currentTime;
              setTime(at);
              setResume(0);
              setEnded(event.currentTarget.ended);
              savePosition(at);
            }}
            onPause={(event) => {
              setPlaying(false);
              savePosition(event.currentTarget.currentTime);
            }}
            onEnded={() => {
              setEnded(true);
              savePosition(0);
            }}
            onRateChange={(event) => setRate(event.currentTarget.playbackRate)}
          >
            <track ref={track} kind="captions" srcLang="en" label="English" src={media + "/captions.vtt"} default />
            <track kind="chapters" srcLang="en" label="Chapters" src={media + "/chapters.vtt"} />
            Read the transcript below for the full tour.
          </video>
          {failed ? (
            <p role="alert">The video couldn’t load. You can read the full tour below.</p>
          ) : (
            <>
              <div className={styles.caption}>
                {captions.line || ((!playing || !captions.enabled) && active.description)}
              </div>
              <div className={styles.timeline} aria-hidden="true">
                {chapters.map(({ id, start, end }) => {
                  const fraction = Math.max(0, Math.min(1, (time - start) / (end - start)));
                  return (
                    <span key={id} style={{ flex: end - start }}>
                      <i style={{ width: fraction * 100 + "%" }} />
                    </span>
                  );
                })}
              </div>
              <div className={styles.controls}>
                <button type="button" className={styles.play} onClick={toggle}>
                  {playLabel}
                </button>
                <button type="button" disabled={!index} onClick={() => seek(chapters[index - 1].start)}>
                  Previous
                </button>
                <button
                  type="button"
                  disabled={index === chapters.length - 1}
                  onClick={() => seek(chapters[index + 1].start)}
                >
                  Next
                </button>
                <button type="button" onClick={() => seek(0)}>Restart</button>
                <button
                  type="button"
                  aria-label="English captions"
                  aria-pressed={captions.enabled}
                  onClick={captions.toggle}
                >
                  CC
                </button>
                <label>
                  Speed
                  <select
                    value={rate}
                    onChange={(event) => {
                      video.current!.playbackRate = Number(event.target.value);
                    }}
                  >
                    {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((speed) => (
                      <option key={speed} value={speed}>{speed}×</option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}
          <details
            ref={transcript}
            className={styles.transcript}
            onToggle={(event) => {
              if (event.currentTarget.open) video.current?.pause();
            }}
          >
            <summary>Transcript</summary>
            <a href={media + "/transcript.txt"} download>Download as text</a>
            {chapters.map((chapter) => (
              <section key={chapter.id}>
                <h3>{timestamp(chapter.start)} · {chapter.title}</h3>
                <p>{chapter.transcript}</p>
              </section>
            ))}
          </details>
          <nav aria-label="Family walkthrough">{["Choose a goal","Pass the device","Come back","See progress"].map((title,i) => <a key={title} href={"/how-it-works?chapter="+(i+1)}>{title} </a>)}</nav>
          <NextSteps audience={audience} close={close} />
        </div>
        {!failed && (
          <div className={styles.chapters}>
            <h3>Explore the chapters</h3>
            <ol aria-label="Chapters">
              {chapters.map((chapter, i) => (
                <li key={chapter.id}>
                  <button
                    type="button"
                    aria-current={i === index ? "true" : undefined}
                    onClick={() => seek(chapter.start)}
                  >
                    <span>{timestamp(chapter.start)}</span>
                    {chapter.title}
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </dialog>
  );
}
