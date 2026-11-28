/**
 * Small client-side checks for the register form so a parent gets a message before a
 * network round-trip. The API re-checks every field; these never relax the real rules.
 */

/** Matches the API: 10–72 characters, not trimmed. */
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 72;

/** Matches the API: 1–40 chars; letters, numbers, spaces, straight apostrophe, hyphen. */
export const DISPLAY_NAME_MAX = 40;

/**
 * Returns a plain error sentence, or null when the input would pass. Clients that have
 * already round-tripped through the API should prefer the problem-details `detail`.
 */
export function describePasswordError(raw: string): string | null {
  if (raw.length < PASSWORD_MIN) {
    return `Password must be at least ${PASSWORD_MIN} characters.`;
  }
  if (raw.length > PASSWORD_MAX) {
    return `Password must be at most ${PASSWORD_MAX} characters.`;
  }
  return null;
}

export function describeEmailError(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return "Enter your email.";
  if (trimmed.length > 254) return "That email is too long.";
  const at = trimmed.indexOf("@");
  // Exactly one @, with something on each side, and no space inside.
  if (at <= 0 || at === trimmed.length - 1 || at !== trimmed.lastIndexOf("@") || /\s/.test(trimmed)) {
    return "Enter a valid email like you@example.com.";
  }
  const domain = trimmed.slice(at + 1);
  if (!domain.includes(".") || domain.startsWith(".") || domain.endsWith(".")) {
    return "Enter a valid email like you@example.com.";
  }
  return null;
}

// Convert the typographic apostrophe phones insert (U+2019) to the straight one so
// "O'Brien" does not fail client-side before the user tabs out of the field.
export function normalizeDisplayName(raw: string): string {
  return raw.replace(/\u2019/g, "'").trim();
}

const DISPLAY_NAME_PATTERN = /^[\p{L}\p{M}\p{N} '\-]+$/u;

export function describeDisplayNameError(raw: string): string | null {
  const name = normalizeDisplayName(raw);
  if (name.length === 0) return "Enter a name.";
  if (name.length > DISPLAY_NAME_MAX) {
    return `Name must be at most ${DISPLAY_NAME_MAX} characters.`;
  }
  if (!DISPLAY_NAME_PATTERN.test(name)) {
    return "Name can use letters, numbers, spaces, ' and -.";
  }
  return null;
}
