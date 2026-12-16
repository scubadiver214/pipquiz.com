"use client";

import { useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import Button from "@mui/material/Button";
import type { Audience } from "./Tour";

const Tour = dynamic(() => import("./Tour"), {
  ssr: false,
  loading: () => <span role="status">Loading tour…</span>,
});

type Props = {
  audience: Audience;
  menu?: { close: () => void; buttonRef: RefObject<HTMLButtonElement | null> };
};

export default function TourButton({ audience, menu }: Props) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
    // In the collapsed menu the trigger is hidden once the tour opens.
    const target = trigger.current?.getClientRects().length ? trigger : menu?.buttonRef;
    target?.current?.focus({ preventScroll: true });
  }

  return (
    <>
      <Button
        ref={trigger}
        aria-haspopup="dialog"
        color="secondary"
        onClick={() => {
          menu?.close();
          setOpen(true);
        }}
        startIcon={
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="11" fill="currentColor" />
            <path fill="white" d="M9.5 6.8 17 12l-7.5 5.2Z" />
          </svg>
        }
        sx={{
          fontSize: menu ? "1rem" : "1.0625rem",
          minHeight: menu ? 48 : 52,
          px: menu ? 1.5 : 2.5,
          justifyContent: "flex-start",
          width: menu ? "100%" : "auto",
          whiteSpace: "nowrap",
          'html[data-design="nori"] &': { whiteSpace: "normal", maxWidth: "100%" },
          color: "#4e38c1",
          bgcolor: "#f1efff",
          "&:hover": { bgcolor: "#e6e2ff" },
        }}
      >
        Watch the Tour
      </Button>
      {open && createPortal(<Tour audience={audience} onClose={close} />, document.body)}
    </>
  );
}
