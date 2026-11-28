/**
 * Picks the token the `/verify` page should post from the search-params value for the
 * `token` key. Next's `searchParams` gives one of three shapes for a key:
 *
 * - `string` for `?token=abc`
 * - `string[]` for `?token=a&token=b` (the server cannot tell which the parent meant;
 *   we take the first because that is what the mail client almost always produces)
 * - `undefined` when the parent landed on `/verify` with no `?token`
 *
 * An empty string or an array whose first entry is empty becomes `null`: the page shows
 * the "link is incomplete" branch rather than a disabled-looking button.
 */
export function pickVerifyToken(raw: string | string[] | undefined): string | null {
  if (typeof raw === "string") {
    return raw.length > 0 ? raw : null;
  }
  if (Array.isArray(raw)) {
    const first = raw[0];
    return typeof first === "string" && first.length > 0 ? first : null;
  }
  return null;
}
