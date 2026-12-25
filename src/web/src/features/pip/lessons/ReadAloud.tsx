"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

export function localEnglishVoice(voices: SpeechSynthesisVoice[]) {
  return voices.find((voice) => voice.localService && /^en(?:[-_]|$)/i.test(voice.lang));
}

function listenForVoices(update: () => void) {
  const synthesis = window.speechSynthesis;
  synthesis?.addEventListener("voiceschanged", update);
  return () => synthesis?.removeEventListener("voiceschanged", update);
}

function canRead() {
  return !!window.SpeechSynthesisUtterance && !!localEnglishVoice(window.speechSynthesis?.getVoices() ?? []);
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
  const available = useSyncExternalStore(listenForVoices, canRead, () => false);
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
    utterance.onend = () => {
      if (active.current !== utterance) return;
      active.current = null;
      setStatus("idle");
    };
    utterance.onerror = (event) => {
      if (active.current !== utterance) return;
      active.current = null;
      setStatus(event.error === "canceled" || event.error === "interrupted" ? "idle" : "unavailable");
    };
    active.current = utterance;
    setStatus("reading");
    try {
      synthesis.speak(utterance);
    } catch {
      active.current = null;
      setStatus("unavailable");
    }
  }

  if (!available || status === "unavailable") return null;
  return (
    <button type="button" onClick={read}>
      {status === "reading" ? "Stop reading" : label}
    </button>
  );
}
