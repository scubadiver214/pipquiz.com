/**
 * Goes to another page with a full page load.
 *
 * Logging in, logging out, and deleting the account change who the visitor is. A
 * client-side `router.push()` keeps the layout that was rendered for the old state and
 * the data cached for it, so a signed-out page could still show the signed-in header, or
 * the reverse. A full load asks the server again with the cookie as it is now.
 *
 * Next's lint rule steers `window.location.assign("/page")` toward the router. The full
 * load is the point here, so the navigation lives in this one function.
 */
export function leaveTo(path: "/account" | "/login" | "/"): void {
  window.location.assign(path);
}
