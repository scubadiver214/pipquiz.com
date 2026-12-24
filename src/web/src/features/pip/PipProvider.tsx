"use client";

import { createContext, useContext, useState, useCallback, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { createSchedules } from "./interaction";

const PipHost = dynamic(() => import("./PipHost"), { ssr: false });
type Attach = (node: HTMLDivElement) => () => void;
const Slots = createContext<Attach | null>(null);
const Schedules = createContext<ReturnType<typeof createSchedules> | null>(null);

export function useSchedules() {
  const sessions = useContext(Schedules);
  if (!sessions) throw new Error("Pip needs a session provider");
  return sessions;
}

// The portal target is created by the first signed-in slot, never during SSR.
// Reparent that same target on navigation, retaining the React tree and chat.
export default function PipProvider({ children }: { children: ReactNode }) {
  const [sessions] = useState(createSchedules);
  const target = useRef<HTMLDivElement | null>(null);
  const [mount, setMount] = useState<{ element: HTMLDivElement; active: boolean } | null>(null);
  const attach = useCallback<Attach>((node) => {
    const element = (target.current ??= document.createElement("div"));
    node.append(element);
    setMount({ element, active: true });
    return () => {
      if (element.parentNode !== node) return;
      element.remove();
      setMount({ element, active: false });
    };
  }, []);
  return (
    <Schedules.Provider value={sessions}>
      <Slots.Provider value={attach}>{children}</Slots.Provider>
      {mount && createPortal(<PipHost active={mount.active} />, mount.element)}
    </Schedules.Provider>
  );
}

export function PipDock({ side }: { side?: "left" | "right" }) {
  const attach = useContext(Slots);
  const path = usePathname();
  if (path === "/") return null;
  return <div data-pip-dock="" data-pip-side={side} ref={attach} />;
}
