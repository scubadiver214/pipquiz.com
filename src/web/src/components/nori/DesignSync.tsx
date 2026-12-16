"use client";

import { useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

// App Router retains the document shell when navigating. If another tab switched
// designs, reconcile at the next page change, never during a game or a form edit.
export default function DesignSync({ nori }: { nori: boolean }) {
  const path = usePathname();
  const previous = useRef(path);
  useLayoutEffect(() => {
    if (previous.current === path) return;
    previous.current = path;
    try {
      const selected = !document.cookie.split(/;\s*/).includes("pq_design=classic");
      if (selected !== nori) window.location.reload();
    } catch {
      // Some sandboxed browsers deny cookie access.
    }
  }, [nori, path]);
  return null;
}
