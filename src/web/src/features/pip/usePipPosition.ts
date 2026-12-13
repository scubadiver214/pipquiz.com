import { useLayoutEffect, useEffectEvent, type RefObject } from "react";
import { placePip, safeTravel, type PipPosition, type Side } from "./placePip";
import { pipConfig } from "./pipConfig";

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

export function usePipPosition(
  root: RefObject<HTMLDivElement | null>,
  path: string,
  open: boolean,
  still: boolean,
  moved: () => void,
) {
  const reposition = useEffectEvent(moved);
  useLayoutEffect(() => {
    const node = root.current;
    const dock = node?.closest<HTMLElement>("[data-pip-dock]");
    if (!node || !dock) return;
    let last: PipPosition | null = null;
    let inlineAt = "";
    let frame = 0;
    let travel: Animation | undefined;
    let recent: Side | undefined;
    const requested =
      dock.dataset.pipSide ??
      document.querySelector<HTMLElement>("main [data-pip-prefer]")?.dataset.pipPrefer;
    const base: Side =
      requested === "left" || requested === "right"
        ? requested
        : path === "/scoreboard" || path.startsWith("/bonus")
          ? "left"
          : "right";
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    const stage = node;
    function update() {
      frame = 0;
      const blocked = [...document.querySelectorAll(modal)].some(
        (el) => !el.closest("[data-pip-dock]") && el.getClientRects().length > 0,
      );
      stage.hidden = blocked;
      if (blocked) return;
      const w = innerWidth,
        h = innerHeight;
      const screen = w + "x" + h;
      if (inlineAt === screen) return;
      const style = getComputedStyle(stage);
      const inset = (name: string) => parseFloat(style.getPropertyValue("--safe-" + name)) || 0;
      const size = { width: stage.offsetWidth, height: stage.offsetHeight };
      const obstacles =
        w < pipConfig.placement.breakpoint
          ? []
          : [...document.querySelectorAll(protectedElements)]
              .filter((el) => !el.closest("[data-pip-dock]") && !stage.contains(el))
              .map((el) => el.getBoundingClientRect())
              .filter((b) => b.width && b.height && b.bottom > 0 && b.top < h);
      const position = placePip({
        viewport: { width: document.documentElement.clientWidth, height: h },
        size,
        insets: {
          top: inset("top"),
          right: inset("right"),
          bottom: inset("bottom"),
          left: inset("left"),
        },
        obstacles,
        prefer: recent ?? base,
      });
      if (
        position &&
        last &&
        position.top === last.top &&
        position.left === last.left &&
        position.side === last.side
      ) {
        if (travel?.playState === "running" && obstacles.length) travel.cancel();
        return;
      }
      travel?.cancel();
      inlineAt = position ? "" : screen;
      stage.dataset.side = position?.side ?? base;
      stage.dataset.placement = position ? "floating" : "inline";
      stage.style.left = position ? position.left + "px" : "";
      stage.style.top = position ? position.top + "px" : "";
      if (position && last && !still && !open && safeTravel(last, position, size, obstacles)) {
        const x = last.left - position.left,
          y = last.top - position.top;
        if (Math.hypot(x, y) > 30) {
          reposition();
          travel = stage.animate(
            [{ transform: "translate(" + x + "px," + y + "px)" }, { transform: "translate(0,0)" }],
            { duration: pipConfig.motion.move, easing: "cubic-bezier(.2,.75,.25,1)" },
          );
        }
      }
      last = position;
    }
    function pointer(e: PointerEvent) {
      if (!open && e.target instanceof Element && !e.target.closest("[data-pip-dock]"))
        recent = e.clientX > innerWidth / 2 ? "left" : "right";
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(stage);
    observer.observe(document.body);
    const watch = new MutationObserver((entries) => {
      // A protected region can be registered or removed without a viewport resize.
      if (
        entries.some(
          (e) =>
            e.attributeName === "data-pip-avoid" ||
            [...e.removedNodes].some((n) => n instanceof Element && n.matches("[data-pip-avoid]")),
        )
      )
        inlineAt = "";
      if (entries.some((e) => e.target instanceof Element && !e.target.closest("[data-pip-dock]")))
        schedule();
    });
    watch.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open", "aria-expanded", "aria-modal", "hidden", "data-pip-avoid"],
    });
    update();
    const events = ["scroll", "resize", "focusin", "focusout", "toggle"];
    events.forEach((name) => window.addEventListener(name, schedule, true));
    window.addEventListener("pointerdown", pointer, true);
    window.visualViewport?.addEventListener("resize", schedule);
    return () => {
      observer.disconnect();
      watch.disconnect();
      cancelAnimationFrame(frame);
      travel?.cancel();
      events.forEach((name) => window.removeEventListener(name, schedule, true));
      window.removeEventListener("pointerdown", pointer, true);
      window.visualViewport?.removeEventListener("resize", schedule);
    };
  }, [path, root, open, still]);
}
