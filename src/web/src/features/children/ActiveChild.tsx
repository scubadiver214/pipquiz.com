// Server Component. Rendered by the (app) layout into Shell's `headerSlot`. The server
// is the source of truth for who is playing: the "active" flag comes from the API's
// response to GET /api/children, which reads `pq_child` for this request. React `cache`
// in `server.ts` dedupes with any other caller in the same render pass.
import { getChildren } from "./server";

/**
 * Renders "Playing as {name}" in the signed-in header when a child is active.
 * Renders nothing otherwise, so the header falls back to the logo and links.
 *
 * After add, edit, delete, or select, a Client Component calls `router.refresh()` so
 * this server tree re-renders and the header reflects the newest selection without a
 * manual reload.
 */
export default async function ActiveChild() {
  const list = await getChildren();
  if (!list) return null;

  const active = list.children.find((c) => c.active);
  if (!active) return null;

  return <>Playing as {active.displayName}</>;
}
