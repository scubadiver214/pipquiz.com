"use client";

import { useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link, { type LinkProps } from "@mui/material/Link";
import NextLink from "next/link";
import TourButton from "@/features/tour/TourButton";
import type { Audience } from "@/features/tour/Tour";
import Icon from "@/components/Icon";
import PillButton from "@/components/PillButton";

export function SiteLink({ href, ...props }: LinkProps & { href: string }) {
  return <Link component={NextLink} href={href} {...props} />;
}

type NavLink = { href: string; label: string };

type SiteNavProps = {
  links: readonly NavLink[];
  cta: NavLink;
  tour?: Audience;
};

const MENU_ID = "site-menu";

/** Header links. Inline from `md` up; below that a single "Menu" button opens the same list. */
export default function SiteNav({ links, cta, tour }: SiteNavProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <Box component="nav" aria-label="Main" ref={navRef} sx={{ display: "flex", alignItems: "center" }}>
      <Button
        ref={buttonRef}
        variant="outlined"
        color="inherit"
        aria-expanded={open}
        aria-controls={MENU_ID}
        onClick={() => setOpen((value) => !value)}
        startIcon={<Icon name={open ? "close" : "list"} size={18} />}
        sx={{
          display: { xs: "inline-flex", md: "none" },
          minHeight: 52,
          px: 2.75,
          fontSize: "1rem",
          fontWeight: 700,
          borderRadius: "var(--pq-radius-pill)",
          borderColor: "rgba(22, 22, 31, 0.2)",
          color: "text.primary",
        }}
      >
        Menu
      </Button>

      <Box
        component="ul"
        id={MENU_ID}
        sx={{
          listStyle: "none",
          m: 0,
          p: 0,
          alignItems: "center",
          gap: { xs: 1, md: 2, lg: 3 },
          display: { xs: open ? "flex" : "none", md: "flex" },
          flexDirection: { xs: "column", md: "row" },
          position: { xs: "absolute", md: "static" },
          top: { xs: "100%" },
          left: { xs: 12 },
          right: { xs: 12 },
          zIndex: 10,
          mt: { xs: 1, md: 0 },
          px: { xs: 2, md: 0 },
          py: { xs: 2, md: 0 },
          bgcolor: { xs: "background.paper", md: "transparent" },
          borderRadius: { xs: "var(--pq-radius-card)", md: 0 },
          boxShadow: { xs: "0 18px 40px rgba(22, 22, 31, 0.14)", md: "none" },
        }}
      >
        {links.map((link) => (
          <Box component="li" key={link.href} sx={{ width: { xs: "100%", md: "auto" } }}>
            <SiteLink
              href={link.href}
              onClick={close}
              underline="none"
              sx={{
                display: "flex",
                alignItems: "center",
                minHeight: 48,
                px: { xs: 1.5, md: 0 },
                fontWeight: 500,
                fontSize: "1rem",
                color: "text.primary",
                transition: "color .25s var(--pq-ease)",
                "&:hover": { color: "secondary.main" },
              }}
            >
              {link.label}
            </SiteLink>
          </Box>
        ))}
        {tour && (
          <Box component="li" sx={{ width: { xs: "100%", md: "auto" } }}>
            <TourButton audience={tour} menu={{ close, buttonRef }} />
          </Box>
        )}
        <Box component="li" sx={{ width: { xs: "100%", md: "auto" }, pt: { xs: 1, md: 0 } }}>
          <PillButton href={cta.href} onClick={close} fullWidthBelowMd>
            {cta.label}
          </PillButton>
        </Box>
      </Box>
    </Box>
  );
}
