/**
 * Shape of an RFC 7807 problem-details response the API returns. Every error field a
 * parent sees in the browser comes from `detail`; it is written as a plain sentence.
 */
export type ProblemDetails = {
  title?: string;
  status?: number;
  detail?: string;
};

/**
 * Pulls a parent-facing message out of an API response. Always prefer `detail`; fall
 * back to `title`, then a generic message. Never surfaces fields we did not send.
 */
export function parseProblemDetail(
  body: unknown,
  fallback: string,
): string {
  if (!isObject(body)) return fallback;

  const detail = body["detail"];
  if (typeof detail === "string" && detail.length > 0) return detail;

  const title = body["title"];
  if (typeof title === "string" && title.length > 0) return title;

  return fallback;
}

/**
 * Tries to read a problem-details JSON body off a Response. If it is not JSON, the
 * fallback is returned so a fetch error never surfaces as an empty alert.
 */
export async function readProblemMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("json")) return fallback;
  try {
    const body = (await response.json()) as unknown;
    return parseProblemDetail(body, fallback);
  } catch {
    return fallback;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
