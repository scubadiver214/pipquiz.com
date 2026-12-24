import { useCallback, useEffect, useRef } from "react";

const clipUrls = [
  "/sounds/celebration-sparkle-2e954008fcaa-soft.mp3",
  "/sounds/celebration-wood-8c4028107a54.mp3",
  "/sounds/celebration-bell-cbb9940ffca2.mp3",
  "/sounds/celebration-bubble-22a03476f7e4.mp3",
];
const rotationKey = "pipquiz.celebration.sound";
let nextClip = 0;

type Player = { context: AudioContext; buffers: Promise<AudioBuffer | null>[] };
export type CelebrationSound = (signal: AbortSignal) => Promise<void>;

function readNextClip() {
  try {
    const saved = sessionStorage.getItem(rotationKey);
    const index = Number(saved);
    if (saved !== null && Number.isInteger(index) && index >= 0 && index < clipUrls.length) return index;
  } catch { /* Use the in-memory rotation when browser storage is unavailable. */ }
  return nextClip;
}

function advanceClip(index: number) {
  nextClip = (index + 1) % clipUrls.length;
  try { sessionStorage.setItem(rotationKey, String(nextClip)); } catch { /* Keep rotating in memory. */ }
}

function loadClips(signal?: AbortSignal) {
  return clipUrls.map((url) => fetch(url, { signal, cache: "force-cache" })
    .then((response) => response.ok ? response.arrayBuffer() : null)
    .catch(() => null));
}

// Unlock Web Audio on the player's gesture, before an answer round trip starts.
// Preload the rotation so each celebration can play immediately, including offline bonus games.
export function useCelebrationSound(enabled: boolean): CelebrationSound {
  const encoded = useRef<ReturnType<typeof loadClips> | null>(null);
  const player = useRef<Player | null>(null);

  const prepare = useCallback(() => {
    if (!enabled || typeof AudioContext === "undefined") return null;
    try {
      if (!player.current) {
        const context = new AudioContext();
        encoded.current ??= loadClips();
        const buffers = encoded.current.map((clip) => clip.then((bytes) => bytes ? context.decodeAudioData(bytes) : null).catch(() => null));
        player.current = { context, buffers };
      }
      if (player.current.context.state !== "running") void player.current.context.resume().catch(() => {});
      return player.current;
    } catch {
      return null;
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const request = new AbortController();
    encoded.current = loadClips(request.signal);
    function unlock() { prepare(); }
    document.addEventListener("pointerup", unlock, true);
    document.addEventListener("keydown", unlock, true);
    document.addEventListener("click", unlock, true);
    return () => {
      document.removeEventListener("pointerup", unlock, true);
      document.removeEventListener("keydown", unlock, true);
      document.removeEventListener("click", unlock, true);
      request.abort();
      void player.current?.context.close().catch(() => {});
      player.current = null;
      encoded.current = null;
    };
  }, [enabled, prepare]);

  return useCallback(async (signal: AbortSignal) => {
    if (signal.aborted || document.hidden) return;
    const active = prepare();
    if (!active) return;
    try {
      if (active.context.state !== "running") await active.context.resume();
      const first = readNextClip();
      for (let offset = 0; offset < clipUrls.length; offset++) {
        const index = (first + offset) % clipUrls.length;
        const buffer = await active.buffers[index];
        if (signal.aborted || document.hidden) return;
        if (!buffer) continue;
        const source = active.context.createBufferSource();
        source.buffer = buffer;
        source.connect(active.context.destination);
        function stop() { try { source.stop(); } catch { /* Already stopped. */ } }
        signal.addEventListener("abort", stop, { once: true });
        source.onended = () => {
          signal.removeEventListener("abort", stop);
          source.disconnect();
        };
        source.start();
        advanceClip(index);
        return;
      }
    } catch {
      // The visual celebration still works if audio is unavailable.
    }
  }, [prepare]);
}
