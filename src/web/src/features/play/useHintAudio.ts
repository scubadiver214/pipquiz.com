import { useEffect, useRef } from "react";

// Unlock playback on the hint button gesture, before a saved or server-backed
// game delivers its clue. Previously saved clues remain available for replay.
export function useHintAudio() {
  const context = useRef<AudioContext | null>(null);
  const requested = useRef(false);
  useEffect(() => () => { void context.current?.close(); }, []);
  function prepare() {
    requested.current = true;
    if (typeof AudioContext !== "undefined") {
      context.current ??= new AudioContext();
      void context.current.resume().catch(() => {});
    }
  }
  return { context, requested, prepare };
}
