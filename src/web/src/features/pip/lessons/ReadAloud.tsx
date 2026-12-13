"use client";

import { useEffect, useRef, useState } from "react";

export function localEnglishVoice(voices: SpeechSynthesisVoice[]) {
  return voices.find((voice) => voice.localService && /^en(?:[-_]|$)/i.test(voice.lang));
}

export default function ReadAloud({
  text,
  label = "Read aloud",
  onRead,
}: {
  text: string;
  label?: string;
  onRead?: () => void;
}) {
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const [status, setStatus] = useState<"idle" | "reading" | "unavailable">("idle");

  useEffect(() => {
    return () => {
      if (!active.current) return;
      active.current.onend = active.current.onerror = null;
      active.current = null;
      window.speechSynthesis.cancel();
    };
  }, [text]);

  function read() {
    const synthesis = window.speechSynthesis;
    const voice = synthesis && localEnglishVoice(synthesis.getVoices());
    if (!voice || !window.SpeechSynthesisUtterance) {
      setStatus("unavailable");
      return;
    }
    synthesis.cancel();
    if (active.current) {
      active.current = null;
      setStatus("idle");
      return;
    }
    onRead?.();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.9;
    utterance.onend = utterance.onerror = (event: SpeechSynthesisEvent) => {
      if (active.current !== utterance) return;
      active.current = null;
      setStatus(event.type === "end" ? "idle" : "unavailable");
    };
    active.current = utterance;
    setStatus("reading");
    synthesis.speak(utterance);
  }

  return (
    <>
      <button type="button" onClick={read}>
        {status === "reading" ? "Stop reading" : label}
      </button>
      {status === "unavailable" && <span role="status">No local English voice available.</span>}
    </>
  );
}
