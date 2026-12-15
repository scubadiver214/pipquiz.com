import variants from "./speakSpeeds.json";

export const speeds = [0.7, 0.85, 1, 1.2] as const;
export type Speed = (typeof speeds)[number];
export const defaultSpeed: Speed = 0.7;

const temporary = new Map<string, Speed>();

// Keep the guest setting separate and avoid writing profile IDs to device storage.
export async function voiceKey(playerId?: string) {
  if (!playerId) return "pipquiz.speak.guest";
  if (!globalThis.crypto?.subtle) return null;
  const bytes = new TextEncoder().encode("speak:" + playerId);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return "pipquiz.speak." + Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, "0")).join("");
}

export function readSpeed(key: string | null, playerId = "guest"): Speed {
  const fallback = temporary.get(playerId);
  if (fallback || !key) return fallback ?? defaultSpeed;
  try {
    const saved = localStorage.getItem(key);
    return speeds.find(rate => String(rate) === saved) ?? defaultSpeed;
  } catch {
    return defaultSpeed;
  }
}

export function saveSpeed(key: string | null, playerId: string | undefined, speed: Speed) {
  const scope = playerId ?? "guest";
  if (key) {
    try {
      localStorage.setItem(key, String(speed));
      temporary.delete(scope);
      return true;
    } catch {
      // The player can still use a different speed until the page closes.
    }
  }
  temporary.set(scope, speed);
  return false;
}

// Each file has the same cue boundaries scaled by tempo, with Pip's pitch preserved.
export function voiceFile(original: string, speed: Speed) {
  if (speed === 1) return original;
  return variants[original as keyof typeof variants][speed];
}
