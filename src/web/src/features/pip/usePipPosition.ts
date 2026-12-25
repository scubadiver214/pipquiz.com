import { useLayoutEffect, type RefObject } from "react";

export const protectedElements =
  "[data-pip-avoid],header,footer,nav,button,a[href],summary,select,textarea,input,[contenteditable=true],[role=button],[role=alert],[role=status],[data-game-board],h1,h2,h3,p,label,img,canvas,video";
const modal = 'dialog[open],[aria-modal="true"],[role="dialog"],nav button[aria-expanded="true"]';

export function busyPage() {
  const focus = document.activeElement;
  return (
    document.hidden ||
    !!focus?.matches("input,select,textarea,[contenteditable=true]") ||
    [...document.querySelectorAll(modal)].some(
      (el) => !el.closest("[data-pip-dock]") && el.getClientRects().length > 0,
    )
  );
}

export function usePipPosition(root: RefObject<HTMLDivElement | null>, path: string) {
  useLayoutEffect(() => {
    const stage = root.current;
    if (!stage) return;
    function update() {
      stage!.hidden = [...document.querySelectorAll(modal)].some(
        (el) => !el.closest("[data-pip-dock], #site-help") && el.getClientRects().length > 0,
      );
    }
    const observer = new MutationObserver(update);
    observer.observe(document.body, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ["open", "aria-expanded", "aria-modal"],
    });
    update();
    return () => observer.disconnect();
  }, [path, root]);
}
