import { useEffect, useRef, useState, type RefObject } from "react";
import { pointFrame, waypoint, type Guide } from "./guidance";
import { busyPage, protectedElements } from "./usePipPosition";
import { pipConfig } from "./pipConfig";

type Frame = ReturnType<typeof pointFrame> & { guide: Guide; radius: string; coaching: boolean };

function visible(node: Element) {
  const r = node.getBoundingClientRect();
  if (!r.width || !r.height || r.bottom < 0 || r.right < 0 || r.left > innerWidth || r.top > innerHeight)
    return false;
  // A practice button can exist below the fold inside the scrolling bubble.
  return node.contains(document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2));
}

function measure(anchor: HTMLElement, target: Element) {
  const r = anchor.getBoundingClientRect();
  const home = { x: r.left + r.width / 2, y: r.top + r.height / 2, size: r.width };
  const box = target.getBoundingClientRect();
  // The game reserves a strip beside the problem for Pip. Stay within it
  // even if the lesson moves or the answer board changes size.
  const coach = anchor.closest("[data-pip-coach]");
  if (coach) {
    const stop = getComputedStyle(coach).getPropertyValue("--pip-lane")
      ? { ...home, y: (box.top + box.bottom) / 2 }
      : home;
    return { home, stop };
  }
  // Pip's own close control overlaps the starting position.
  const character = anchor.closest("[data-pip-character]") ?? anchor;
  const obstacles = Array.from(document.querySelectorAll(protectedElements))
    .filter((el) => !el.contains(anchor) && !character.contains(el))
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width && r.height && r.bottom > 0 && r.top < innerHeight);
  const stop = waypoint(home, box, obstacles, {
    width: document.documentElement.clientWidth,
    height: innerHeight,
  });
  return { home, stop };
}

function nearestInRow(nodes: Element[], anchor: HTMLElement) {
  const first = nodes.find(visible);
  if (!first) return;
  const row = first.getBoundingClientRect().top;
  const x = anchor.getBoundingClientRect().left;
  const distance = (el: Element) => {
    const r = el.getBoundingClientRect();
    return Math.abs(x - (r.left + r.right) / 2);
  };
  return nodes
    .filter((el) => Math.abs(el.getBoundingClientRect().top - row) < 2 && visible(el))
    .sort((a, b) => distance(a) - distance(b))[0];
}

// Only controls and artwork marked by the app are eligible. Generated text
// and quiz choices never supply selectors, coordinates or instructions.
export function usePointing(ref: RefObject<HTMLElement | null>, guide?: Guide) {
  const [frame, setFrame] = useState<Frame | null>(null);
  const shown = useRef<Element | null>(null);
  useEffect(() => {
    const anchor = ref.current;
    if (!guide || !anchor) return;
    const selector = '[data-pip-point="' + guide + '"]';
    const menu = guide === "activity" || guide === "level";
    const coach = anchor.closest("[data-pip-coach]");
    const root = menu ? document : (coach ?? anchor.closest("[data-pip-stage]"));
    if (!root) return;
    let timer: ReturnType<typeof setTimeout>;
    let raf = 0;
    let last = -Infinity;
    let dirty = false;
    function cancel() {
      clearTimeout(timer);
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        setFrame(null);
      }
    }
    const start = (node: Element, prompt = false) => {
      if (raf || busyPage() || !visible(anchor) || !visible(node) || node.matches(":disabled")) return;
      shown.current = node;
      last = performance.now();
      const radius = prompt ? "1rem" : getComputedStyle(node).borderRadius;
      let { home, stop } = measure(anchor, node);
      const run = (now: number) => {
        const t = Math.max(0, (now - last) / pipConfig.motion.point);
        if (
          t >= 1 ||
          (!prompt && !node.matches(selector)) ||
          busyPage() ||
          !visible(node) ||
          !visible(anchor)
        ) {
          cancel();
          return;
        }
        if (dirty) {
          ({ home, stop } = measure(anchor, node));
          dirty = false;
        }
        setFrame({
          ...pointFrame(t, home, stop, node.getBoundingClientRect()),
          guide,
          radius,
          coaching: !!coach,
        });
        raf = requestAnimationFrame(run);
      };
      raf = requestAnimationFrame(run);
    };
    const suggest = () => {
      if (raf) return;
      clearTimeout(timer);
      // Wait for the bubble's height transition before checking clipping.
      timer = setTimeout(
        () => {
          const prompt =
            guide === "clue" && coach && getComputedStyle(coach).getPropertyValue("--pip-lane")
              ? coach.closest("[data-pip-play]")?.querySelector('[data-pip-point="problem"]')
              : null;
          const node = prompt ?? nearestInRow(Array.from(root.querySelectorAll(selector)), anchor);
          if (node && node !== shown.current) start(node, !!prompt);
        },
        menu ? 650 : 350,
      );
    };
    // Navigation can be smooth-scrolling to a level list when it mounts.
    // Defer a pending introduction until scrolling settles. Once the child
    // moves away from an active gesture, retire it immediately.
    function moved() {
      if (raf) cancel();
      else if (!shown.current || !shown.current.isConnected || !shown.current.matches(selector)) suggest();
    }
    const inspect = (event: Event) => {
      const node = event.target instanceof Element && event.target.closest(selector);
      if (!node || !root.contains(node) || raf || performance.now() - last < pipConfig.motion.point + 600)
        return;
      if (event instanceof PointerEvent && event.pointerType === "touch") return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (node.matches(":hover,:focus-visible")) start(node);
      }, 350);
    };
    const observer = new MutationObserver((entries) => {
      if (raf) dirty = true;
      else if (
        entries.some(
          (e) =>
            e.attributeName === "data-pip-point" ||
            [...e.addedNodes].some(
              (n) => n instanceof Element && (n.matches(selector) || n.querySelector(selector)),
            ),
        )
      )
        suggest();
    });
    observer.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-pip-avoid", "data-pip-point"],
    });
    suggest();
    document.addEventListener("focusin", inspect);
    document.addEventListener("pointerover", inspect);
    document.addEventListener("visibilitychange", cancel);
    window.addEventListener("resize", moved);
    window.addEventListener("scroll", moved, true);
    return () => {
      cancel();
      observer.disconnect();
      document.removeEventListener("focusin", inspect);
      document.removeEventListener("pointerover", inspect);
      document.removeEventListener("visibilitychange", cancel);
      window.removeEventListener("resize", moved);
      window.removeEventListener("scroll", moved, true);
    };
  }, [ref, guide]);
  return frame && frame.guide === guide ? frame : null;
}
