// Share one channel per document so only other tabs receive the notification.
export const sessionChannel =
  typeof window !== "undefined" && typeof BroadcastChannel === "function"
    ? new BroadcastChannel("pq-session")
    : null;

// A full page load drops the old layout, client router history and cached account
// data. Reload in place after a parent switch to keep report filters and anchors.
export function leaveTo(path?: "/account" | "/login" | "/" | "/hub" | "/star-watch" | `/account/support/${string}` | `/play/${string}`): void {
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith("pq-support:")) sessionStorage.removeItem(key);
  } catch { /* Storage is optional on shared devices. */ }
  sessionChannel?.postMessage("changed");
  if (path) window.location.assign(path);
  else window.location.reload();
}
