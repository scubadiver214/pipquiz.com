"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "../Logo";
import Icon from "../Icon";
import TourButton from "@/features/tour/TourButton";
import type { Audience } from "@/features/tour/Tour";
import styles from "./shell.module.css";

type Props = {
  canSwitch: boolean;
  role: "guest" | "parent" | "child";
  audience: Audience;
  showFocus: boolean;
  play: boolean;
  cta: { href: string; label: string };
  player?: ReactNode;
  services: ReactNode;
  footerLinks: ReactNode;
  children: ReactNode;
};

export default function PreviewShell({
  canSwitch, role, audience, showFocus, play, cta, player, services, footerLinks, children,
}: Props) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    function outside(event: Event) {
      if (!nav.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);

  const links = role === "guest"
    ? [["/#activities", "Games"], ["/#how-it-works", "How it works"], ["/#for-parents", "For parents"], ["/login", "Log in"]]
    : role === "child"
      ? [
          ["/scoreboard", "Scoreboard"],
          ...(showFocus ? [["/account/focus", "Focus & Growth"]] : []),
        ]
      : [
          ["/#activities", "Games"],
          ...(audience !== "parent" ? [["/account/reports", "Progress"]] : []),
          ...(showFocus ? [["/account/focus", "Focus & Growth"]] : []),
        ];
  const home = path === "/";
  return (
    <div className={styles.frame} data-play={play} data-account={role !== "guest"}>
      <a className={styles.skip} href="#main">Skip to content</a>
      {services}
      <header className={styles.header}>
        <div className={`n-wrap ${styles.row}`}>
          <Link href="/" aria-label="PipQuiz home" className={styles.logo}><Logo /></Link>
          {player && <span className={styles.player}>{player}</span>}
          {play ? (
            <Link href="/hub" className={styles.back}>Go to hub</Link>
          ) : (
            <nav ref={nav} aria-label="Main" onKeyDown={event => {
              if (event.key === "Escape" && open) {
                close();
                buttonRef.current?.focus();
              }
            }}>
              <button type="button" className={styles.toggle} ref={buttonRef}
                aria-expanded={open} aria-controls="preview-navigation" onClick={() => setOpen(!open)}>
                <Icon name={open ? "close" : "list"} /> Menu
              </button>
              <div className={styles.links} data-open={open} id="preview-navigation">
                {links.map(([href, label]) => (
                  <Link href={href} key={href} onClick={close} aria-current={path === href ? "page" : undefined}>
                    {label}
                  </Link>
                ))}
                <TourButton audience={audience} menu={{ close, buttonRef }} />
                <Link className={`n-action ${styles.action}`} href={cta.href} onClick={close}>
                  {cta.label} <Icon name="arrowRight" size={14} />
                </Link>
              </div>
            </nav>
          )}
          {role !== "guest" && (
            <Link className={styles.account} href="/account" aria-label="Account" title="Account"
              aria-current={path === "/account" ? "page" : undefined} onClick={close}>
              <Icon name="user" size={20} /><span>Account</span>
            </Link>
          )}
        </div>
      </header>
      <main id="main" tabIndex={-1} className={play ? styles.play : home ? styles.home : "n-wrap"}>
        {children}
      </main>
      <footer className={styles.footer}>
        <div className="n-wrap">
          <div className={styles.bottom}>
            <Link href="/" aria-label="PipQuiz home"><Logo width={160} /></Link>
            {footerLinks}
          </div>
          <p>PipQuiz is practice and play. It is not a medical treatment and it does not diagnose ADHD.</p>
          <p>© 2026 PipQuiz. Parent accounts only. No ads, no player-to-player chat, no public profiles.</p>
          {!play && role !== "child" && (
            <div className={styles.review}>
              <Link href="/contact?topic=design">Give feedback on this design</Link>
              {canSwitch && <button type="button" onClick={() => {
                // A full navigation synchronizes the server layout, including deep links.
                const url = new URL(window.location.href);
                url.searchParams.set("design", "classic");
                window.location.assign(url);
              }}>Return to classic</button>}
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
