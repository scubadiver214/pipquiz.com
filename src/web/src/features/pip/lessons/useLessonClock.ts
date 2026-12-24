import { useEffect, useEffectEvent, useState } from "react";
import type { Mouth } from "../PipArt";

// Word intervals are [start, end, mouth] in transcript order, relative to the clip.
export type Clip = {
  start: number;
  audio?: string;
  duration: number;
  speech: number;
  text: string;
  words: (string | number)[][];
  mouths?: [number, number, Mouth][];
  markers: Record<string, number>;
};
export type Track = { audio: string; clips: Record<string, Clip> };
export type Run = { beat: string; offset?: number; paused?: boolean; audioContext?: AudioContext | null };
export type Lesson = {
  track: Track;
  next: Record<string, string>;
  start: string;
};
const silent: Record<string, number> = {
  rise: 0.67,
  help: 0.67,
  repeat: 2.8,
  nod: 0.55,
  fold: 1.02,
  tuck: 0.48,
  practice: 3.5,
};

export function mouthAt(clip: Clip | undefined, t: number): Mouth {
  if (clip?.mouths) return clip.mouths.find(([start, end]) => t >= start && t < end)?.[2] ?? "closed";
  const word = clip?.words.find(([start, end]) => t >= Number(start) && t < Number(end));
  if (!word) return "closed";
  const [start, end, pose] = word;
  const progress = (t - Number(start)) / (Number(end) - Number(start));
  return progress < 0.08 || progress > 0.89 ? "closed" : (pose as Mouth);
}

function position(run: Run | null) {
  return { run, beat: run?.beat ?? "peek", t: run?.offset ?? 0, paused: !!run?.paused, seek: 0 };
}

export function useLessonClock(
  lesson: Lesson,
  run: Run | null,
  finish: () => void,
  sound: boolean,
  speed: number,
  missing: boolean,
) {
  const [frame, setFrame] = useState(() => position(run));
  const [muted, setMuted] = useState(false);
  const [failed, setFailed] = useState(false);
  if (frame.run !== run) {
    setFrame(position(run));
    setFailed(false);
  }
  const { beat, paused, seek } = frame;
  const clip = lesson.track.clips[beat];
  const duration = clip?.duration ?? silent[beat];
  const audible = sound && !muted && !failed;
  const src = missing ? "/speak/motion-unavailable.mp3" : clip?.audio ?? lesson.track.audio;
  const audioContext = run?.audioContext;
  function jump(beat: string) {
    setFrame((f) => ({ ...f, beat, paused: false, t: 0, seek: f.seek + 1 }));
  }
  const end = useEffectEvent(() => {
    const next = lesson.next[beat];
    if (next) jump(next);
    else finish();
  });
  const current = useEffectEvent(() => frame.t);
  useEffect(() => {
    function hide() {
      if (document.hidden) setFrame((f) => ({ ...f, paused: true }));
    }
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);

  useEffect(() => {
    if (!duration || paused) return;
    // Each seek owns its frame and audio. Late play() rejections can never
    // change a later line, a different child, or a released game.
    let cancelled = false;
    let id = 0;
    const start = current();
    const origin = performance.now();
    let lastProgress = origin;
    let lastTime = start;
    const audio = audible && clip && src && !audioContext ? new Audio(src) : null;
    const request = audible && clip && src && audioContext ? new AbortController() : null;
    let source: AudioBufferSourceNode | undefined;
    let startedAt: number | undefined;
    function fallback() {
      if (!cancelled) setFailed(true);
    }
    if (audible && clip && !src) queueMicrotask(fallback);
    if (request && audioContext && clip) {
      // Use the context unlocked by the hint click, even after the API and entrance animation.
      void (async () => {
        const response = await fetch(src, { signal: request.signal, cache: "force-cache" });
        if (!response.ok) throw new Error("Could not load lesson audio");
        const buffer = await audioContext.decodeAudioData(await response.arrayBuffer());
        if (cancelled) return;
        const node = audioContext.createBufferSource();
        node.buffer = buffer;
        node.playbackRate.value = speed;
        const when = audioContext.currentTime;
        node.start(when, clip.start + start, duration - start);
        node.connect(audioContext.destination);
        source = node;
        startedAt = when;
      })().catch(fallback);
    }
    if (audio) {
      try {
        audio.currentTime = clip.start + start;
        audio.playbackRate = speed;
        audio.onerror = fallback;
        void audio.play().catch(fallback);
      } catch {
        fallback();
      }
    }
    function tick(now: number) {
      if (cancelled) return;
      let t = start + (Math.max(0, now - origin) * speed) / 1000;
      if (audio) {
        t = Math.max(start, audio.currentTime - clip.start);
        if (audio.ended) t = duration;
      }
      if (request && audioContext)
        t = startedAt === undefined ? start : start + Math.max(0, audioContext.currentTime - startedAt) * speed;
      if (audio || request) {
        if (t > lastTime) lastProgress = now;
        if (now - lastProgress > 2500) return fallback();
      }
      if (t >= duration) {
        audio?.pause();
        end();
        return;
      }
      if (t !== lastTime) setFrame((f) => ({ ...f, t }));
      lastTime = t;
      id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(id);
      request?.abort();
      if (source) {
        source.stop();
        source.disconnect();
      }
      if (audio) {
        audio.onerror = null;
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
    };
  }, [audible, audioContext, clip, duration, paused, run, seek, speed, src]);

  return {
    ...frame,
    clip,
    audible,
    failed,
    jump,
    timed: !!duration,
    pause: () => setFrame((f) => ({ ...f, paused: !f.paused })),
    toggleSound: () => {
      setFailed(false);
      setMuted(audible);
    },
  };
}
export type Clock = ReturnType<typeof useLessonClock>;
