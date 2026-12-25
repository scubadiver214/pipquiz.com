import { AuthApiError } from "../auth/api";
import { readProblemMessage } from "../auth/problemDetails";

/**
 * The body of <c>GET /api/children</c> for one child. Matches the DTO in
 * `src/api/.../Children/Child.cs`. `active` is true for the child selected in this browser session.
 */
export type Child = {
  id: string;
  displayName: string;
  ageBand: import("./validation").AgeBand;
  calmMode: boolean;
  soundOn: boolean;
  active: boolean;
};

export type ChildrenList = { children: Child[] };

type NewChildInput = { soundOn?:boolean; avatarColor?:string; displayName: string; ageBand: import("./validation").AgeBand };
export type PatchChildInput = {
  displayName?: string;
  ageBand?: import("./validation").AgeBand;
  calmMode?: boolean;
  soundOn?: boolean;
};

const NO_ANSWER = "Could not reach PipQuiz. Check your connection and try again.";
const SERVER_TROUBLE = "Something went wrong on our side. Try again in a minute.";

/**
 * Browser caller for `/api/children` on this origin. Pattern-for-pattern copy of
 * `features/auth/api.ts`'s `call()`. Reuses `AuthApiError` by import rather than
 * defining a second error type, so a caller catching `AuthApiError` catches both.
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

function jsonInit(method: "POST" | "PATCH" | "DELETE", body?: unknown): RequestInit {
  return {
    method,
    headers: { "content-type": "application/json", accept: "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}

/** Lists children for the signed-in household. 200 on success; the client cache may use `active` to mark who is playing. */
export async function fetchChildrenFromBrowser(): Promise<ChildrenList> {
  const response = await call(
    "/api/children",
    { method: "GET", headers: { accept: "application/json" } },
    "Could not load child profiles.",
  );
  return (await response.json()) as ChildrenList;
}

export async function addChild(input: NewChildInput): Promise<Child> {
  const response = await call(
    "/api/children",
    jsonInit("POST", input),
    "Could not add the child profile.",
  );
  return (await response.json()) as Child;
}

export async function patchChild(id: string, input: PatchChildInput): Promise<Child> {
  const response = await call(
    `/api/children/${encodeURIComponent(id)}`,
    jsonInit("PATCH", input),
    "Could not update the child profile.",
  );
  return (await response.json()) as Child;
}

export async function deleteChild(id: string): Promise<void> {
  await call(
    `/api/children/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    "Could not delete the child profile.",
  );
}

export async function selectChild(id: string): Promise<void> {
  await call(
    `/api/children/${encodeURIComponent(id)}/select`,
    { method: "POST" },
    "Could not switch who is playing.",
  );
  try { sessionStorage.removeItem("watch-skipped"); } catch { /* Optional visit preference. */ }
}
