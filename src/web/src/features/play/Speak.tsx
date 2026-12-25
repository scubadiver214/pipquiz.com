"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { readSpeed, voiceFile, voiceKey, type Speed } from "./voiceSpeed";
import type { useHintAudio } from "./useHintAudio";
import HintFeedback, { type HintLocation } from "./HintFeedback";
import clips from "./speakClips.json";

// One MP3 per game and speed. Times are in seconds, independent of the device sample rate.
const cues: Record<string, { file: string; start: number; duration: number }> = clips;

let speaking: AbortController | null = null;

type Props = {
  parts: readonly (string | number)[];
  playerId?: string;
  preview?: Speed;
  autoHint?: string;
  rating?: HintLocation;
  turn?: number;
  hintParts?: readonly (string | number)[];
  hintOnly?: boolean;
  hintAudio?: ReturnType<typeof useHintAudio>;
  onReplayHint?: (text: string, button: HTMLButtonElement) => void;
};

export default function Speak({ parts, playerId, preview, autoHint, turn, hintAudio, hintParts, hintOnly, rating, onReplayHint }: Props) {
  const label = hintOnly ? "Read hint again" : preview ? "Preview voice" : "Speak";
  const [status, setStatus] = useState<"idle" | "speaking" | "failed">("idle");
  const active = useRef<AbortController | null>(null);
  const decoded = useRef<{ file: string; buffer: AudioBuffer } | null>(null);

  useEffect(() => {
    function hide() {
      if (document.hidden && active.current) {
        active.current.abort();
        active.current = null;
        setStatus("idle");
      }
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      active.current?.abort();
    };
  }, []);

  const readHint = useEffectEvent((text: string) => {
    if (!hintAudio?.requested.current) return;
    if (onReplayHint) {
      hintAudio.requested.current = false;
      return;
    }
    hintAudio.requested.current = false;
    void play(hintParts ?? [text], hintAudio.context.current);
  });
  useEffect(() => {
    if (!autoHint) return;
    // React can mount and immediately clean up effects before the committed read.
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) readHint(autoHint); });
    return () => {
      cancelled = true;
      active.current?.abort();
    };
  }, [autoHint, turn]);

  async function play(phrases: Props["parts"], unlocked?: AudioContext | null) {
    speaking?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    active.current = speaking = controller;
    signal.addEventListener("abort", () => {
      if (speaking === controller) speaking = null;
      if (active.current === controller) {
        active.current = null;
        setStatus("idle");
      }
    }, { once: true });
    setStatus("speaking");
    try {
      const sequence = phrases.map(part => cues[part]);
      const original = sequence[0]?.file;
      if (!original || sequence.some(clip => clip?.file !== original)) throw new Error("Missing voice clip");

      // Start on the button gesture, before waiting for the audio on mobile.
      const context = unlocked ?? new AudioContext();
      if (!unlocked) signal.addEventListener("abort", () => void context.close(), { once: true });
      await context.resume();
      const speed = preview ?? readSpeed(await voiceKey(playerId), playerId);
      const file = voiceFile(original, speed);
      if (signal.aborted) return;
      if (decoded.current?.file !== file) {
        const response = await fetch("/speak/" + file, { signal, cache: "force-cache" });
        if (!response.ok) throw new Error("Could not load voice");
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        if (signal.aborted) return;
        decoded.current = { file, buffer };
      }
      let when = context.currentTime + 0.025;
      for (const [index, { start, duration }] of sequence.entries()) {
        const source = context.createBufferSource();
        source.buffer = decoded.current.buffer;
        source.connect(context.destination);
        if (unlocked) signal.addEventListener("abort", () => source.stop(), { once: true });
        if (index === sequence.length - 1) {
          source.onended = () => {
            if (signal.aborted) return;
            if (speaking === controller) speaking = null;
            active.current = null;
            setStatus("idle");
            if (!unlocked) void context.close();
          };
        }
        source.start(when, start / speed, duration / speed);
        when += duration / speed;
      }
    } catch {
      if (signal.aborted) return;
      controller.abort();
      active.current = null;
      setStatus("failed");
    }
  }

  const replayParts = hintParts ?? (autoHint ? [autoHint] : parts);
  return <>
    <button type="button"
      data-teaching-launch={hintOnly && onReplayHint ? "" : undefined}
      onClick={(event) => {
        if (active.current) active.current.abort();
        else if (hintOnly && autoHint && onReplayHint) onReplayHint(autoHint, event.currentTarget);
        else void play(hintOnly ? replayParts : parts);
      }}
      aria-label={status === "speaking" ? "Stop speaking" : label}>
      {label === "Speak" && status !== "speaking" && <span aria-hidden="true">📣 </span>}
      {status === "speaking" ? "Stop" : label}
    </button>
    {!hintOnly && autoHint && status !== "speaking" && (
      <button type="button" data-teaching-launch={onReplayHint ? "" : undefined} onClick={(event) => onReplayHint ? onReplayHint(autoHint, event.currentTarget) : void play(replayParts)}>Read hint again</button>
    )}
    {rating && autoHint && <HintFeedback location={rating} hint={autoHint} />}
    {status === "failed" && <span role="status">Couldn’t play the voice. Tap {label} to try again.</span>}
  </>;
}
