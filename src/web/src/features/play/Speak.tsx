"use client";

import { useEffect, useRef, useState } from "react";
import { readSpeed, voiceFile, voiceKey, type Speed } from "./voiceSpeed";
import clips from "./speakClips.json";

// One MP3 per game and speed. Times are in seconds, independent of the device sample rate.
const cues: Record<string, { file: string; start: number; duration: number }> = clips;

type Props = { parts: readonly (string | number)[]; playerId?: string; preview?: Speed };

export default function Speak({ parts, playerId, preview }: Props) {
  const label = preview ? "Preview voice" : "Speak";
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

  async function toggle() {
    if (active.current) {
      active.current.abort();
      active.current = null;
      setStatus("idle");
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setStatus("speaking");
    try {
      const sequence = parts.map(part => cues[part]);
      const original = sequence[0]?.file;
      if (!original || sequence.some(clip => clip?.file !== original)) throw new Error("Missing voice clip");

      // Start on the button gesture, before waiting for the audio on mobile.
      const context = new AudioContext();
      signal.addEventListener("abort", () => void context.close(), { once: true });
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
        if (index === sequence.length - 1) {
          source.onended = () => {
            if (signal.aborted) return;
            active.current = null;
            setStatus("idle");
            void context.close();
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

  return <>
    <button type="button" onClick={toggle} aria-label={status === "speaking" ? "Stop speaking" : label}>
      {status === "speaking" ? "Stop" : label}
    </button>
    {status === "failed" && <span role="status">Couldn’t play the voice. Tap {label} to try again.</span>}
  </>;
}
