import type { GameChannel } from "../pip/gameEvents";

type Kind = "pulse" | "pause" | "return" | "exit" | "encourage" | "suggest";

export function recordSample(session: string, kind: Kind, seconds = 0, active = 0) {
  if (!globalThis.crypto?.randomUUID) return;
  // Timing cannot change a score or block play. Never send prompts or responses.
  void fetch("/api/reports/sessions/" + session, {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: crypto.randomUUID(), kind, seconds, active }),
  }).catch(() => undefined);
}

export function trackActivity(game: GameChannel) {
  let session: string | undefined;
  let playing = false;
  let last = performance.now();
  let lastInput = last;
  let active = 0;

  function flush(kind: Kind) {
    const now = performance.now();
    if (session && playing) {
      const elapsed = Math.min(30, Math.floor((now - last) / 1000));
      const engaged = active + Math.max(0, Math.min(now, lastInput + 30000) - Math.max(measured, last));
      if (elapsed || kind !== "pulse")
        recordSample(session, kind, elapsed, Math.min(elapsed, Math.floor(engaged / 1000)));
    }
    last = now;
    active = 0;
  }

  let measured = last;
  function input() {
    const now = performance.now();
    if (playing) active += Math.max(0, Math.min(now, lastInput + 30000) - Math.max(measured, last));
    lastInput = measured = now;
  }
  function visibility() {
    flush("pulse");
    playing = !document.hidden && game.snapshot().phase === "playing";
    if (playing) lastInput = performance.now();
  }
  const unsubscribe = game.subscribe((state) => {
    if (state.event === "GAME_STARTED") {
      session = state.sessionId;
      lastInput = measured = last = performance.now();
      playing = !document.hidden;
    } else if (state.event === "GAME_PAUSED") {
      flush("pause");
      playing = false;
    } else if (state.event === "GAME_RESUMED" && !playing) {
      if (session) recordSample(session, "return");
      lastInput = measured = last = performance.now();
      playing = !document.hidden;
    } else if (state.event === "GAME_COMPLETED" || state.event === "USER_EXITING_GAME") {
      flush("exit");
      playing = false;
    }
  });
  const timer = setInterval(() => flush("pulse"), 20000);
  document.addEventListener("visibilitychange", visibility);
  document.addEventListener("pointerdown", input);
  document.addEventListener("keydown", input);
  return () => {
    flush("exit");
    clearInterval(timer);
    unsubscribe();
    document.removeEventListener("visibilitychange", visibility);
    document.removeEventListener("pointerdown", input);
    document.removeEventListener("keydown", input);
  };
}
