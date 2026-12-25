import { readProblemMessage } from "./problemDetails";

/** Thrown by the client helpers when a call did not succeed. `message` is safe to show. */
export class AuthApiError extends Error {
  /** The HTTP status, or 0 when no answer arrived at all. */
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "AuthApiError";
    this.status = status;
  }
}

/** The body of `GET /api/auth/me`. */
export type Parent = {
  childMode?: false;
  canReviewHints?: boolean;
  supportEnabled?: boolean;
  canReviewSupport?: boolean;
  id: string;
  email: string;
  displayName: string;
  plan: string;
  /** True once the parent has confirmed the address through the emailed link. */
  emailVerified: boolean;
};

export type Session = Parent | { childMode: true; id: string; emailVerified: boolean };

type LoginInput = { email: string; password: string };
type RegisterInput = LoginInput & { displayName: string; parentConfirmed: boolean };
type PasswordChangeInput = { currentPassword: string; newPassword: string };
type DeleteAccountInput = { password: string };
type VerifyEmailInput = { token: string };
type ResetPasswordInput = { token: string; newPassword: string };

const NO_ANSWER = "Could not reach PipQuiz. Check your connection and try again.";
const SERVER_TROUBLE = "Something went wrong on our side. Try again in a minute.";

/**
 * Every browser call goes to a relative `/api/...` path on this origin, which the Next
 * route relays to the API. The session cookie is HttpOnly, so this code never sees it.
 *
 * A 4xx carries a sentence the API wrote for the parent, and that is shown. A 5xx body
 * describes the server, not something the parent can act on, so it is replaced.
 */
async function call(path: string, init: RequestInit, fallback: string): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, { ...init, credentials: "same-origin" });
  } catch {
    throw new AuthApiError(0, NO_ANSWER);
  }
  if (response.ok) return response;
  const message =
    response.status >= 500 ? SERVER_TROUBLE : await readProblemMessage(response, fallback);
  throw new AuthApiError(response.status, message);
}

function json(method: "POST" | "DELETE", body: unknown): RequestInit {
  return {
    method,
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  };
}

export async function registerParent(input: RegisterInput): Promise<void> {
  await call("/api/auth/register", json("POST", input), "Could not create the account. Try again.");
}

export async function loginParent(input: LoginInput): Promise<void> {
  await call("/api/auth/login", json("POST", input), "The email or password did not match.");
}

export async function switchToParent(password: string): Promise<void> {
  await call("/api/auth/parent", json("POST", { password }), "Could not switch to parent.");
}

export async function logoutParent(): Promise<void> {
  await call("/api/auth/logout", { method: "POST" }, "Could not log out.");
}

export async function changeParentPassword(input: PasswordChangeInput): Promise<void> {
  await call("/api/account/password", json("POST", input), "Could not change the password.");
}

export async function deleteParentAccount(input: DeleteAccountInput): Promise<void> {
  await call("/api/account", json("DELETE", input), "Could not delete the account.");
}

export async function fetchMe(): Promise<Parent> {
  const response = await call(
    "/api/auth/me",
    { method: "GET", headers: { accept: "application/json" } },
    "Sign in to continue.",
  );
  const session = (await response.json()) as Session;
  if (session.childMode) {
    window.location.reload();
    throw new AuthApiError(403, "Switch to parent to continue.");
  }
  return session;
}

/**
 * Confirms the parent's email with the token from the link. 204 on success; the API's
 * sentence otherwise. Does not need or create a session: a parent can open the link in
 * a browser that was never logged in.
 */
export async function verifyEmail(input: VerifyEmailInput): Promise<void> {
  await call(
    "/api/auth/verify",
    json("POST", input),
    "This confirmation link no longer works. Log in and send yourself a new one.",
  );
}

/**
 * Asks for a new confirmation link for the signed-in parent. 204 on success, 204 (and
 * no mail) when already verified, 429 inside the 60-second window or with five live
 * links. The 429 sentence from the API is surfaced to the parent through the error.
 */
export async function resendVerificationEmail(): Promise<void> {
  await call("/api/auth/verify/resend", { method: "POST" }, "Could not send the email. Try again.");
}

/** Asks for a reset link. 204 whether or not the address has an account. 429 when recovery is paused. */
export async function requestPasswordReset(email: string): Promise<void> {
  await call(
    "/api/auth/recover",
    json("POST", { email }),
    "Could not send the email. Try again.",
  );
}

/** Sets a new password from the emailed link and signs this browser in. */
export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  await call(
    "/api/auth/recover/reset",
    json("POST", input),
    "This reset link no longer works. Request a new one.",
  );
}
