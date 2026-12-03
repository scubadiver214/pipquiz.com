/**
 * Small client-side checks for the add/edit child form so a parent gets a message before
 * a network round-trip. The API re-checks every field; these never relax the real rules.
 */

export const CHILD_NAME_MIN = 1;
export const CHILD_NAME_MAX = 20;

export type AgeBand = "sprout" | "scout";

export const AGE_BANDS: readonly AgeBand[] = ["sprout", "scout"] as const;

/**
 * The label shown on cards and buttons for each age band. The age ranges match plan.md
 * section 2 (Sprout 4–6, Scout 7–10).
 */
export function ageBandLabel(band: AgeBand): string {
  return band === "sprout" ? "Sprout (ages 4–6)" : "Scout (ages 7–10)";
}

/** True iff the string is one of the two allowed bands. */
export function isAgeBand(raw: string): raw is AgeBand {
  return (AGE_BANDS as readonly string[]).includes(raw);
}

// Convert the typographic apostrophe phones insert (U+2019) to the straight one so
// "O'Brien" does not fail client-side before the user tabs out of the field.
export function normalizeChildName(raw: string): string {
  return raw.replace(/\u2019/g, "'").trim();
}

// Letters (any script), combining marks, numbers, spaces, straight apostrophe, hyphen.
const NAME_PATTERN = /^[\p{L}\p{M}\p{N} '\-]+$/u;

export function describeChildNameError(raw: string): string | null {
  const name = normalizeChildName(raw);
  if (name.length < CHILD_NAME_MIN) return "Enter a name.";
  if (name.length > CHILD_NAME_MAX) {
    return `Name must be at most ${CHILD_NAME_MAX} characters.`;
  }
  if (!NAME_PATTERN.test(name)) {
    return "Name can use letters, numbers, spaces, ' and -.";
  }
  return null;
}
