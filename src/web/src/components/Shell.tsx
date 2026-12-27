import { pathEnabled } from "@/features/learning-path/server";
import PreviewShell from "./nori/PreviewShell";
import type { ReactNode } from "react";
import FooterLinks from "@/components/FooterLinks";
import { getSession } from "@/features/auth/session";
import SessionSync from "@/features/auth/SessionSync";
import { getChildren } from "@/features/children/server";
import { focusEnabled } from "@/features/star-watch/server";
import SiteHelp from "@/features/help/SiteHelp";

/**
 * Site chrome for every page.
 *
 * - `signedIn` (default `false`): the parent has a session. The top bar shows "Account" (`/account`)
 *   for a parent. The primary link follows email confirmation and player selection.
 * - `hideTour`: keep the tour off game surfaces.
 * - `headerSlot`: optional content in the header row, between the logo and the links.
 *   Meant for "Playing as {name}". Keep it short; it wraps below the row on small screens.
 */
export type ShellProps = {
  children: ReactNode;
  signedIn?: boolean;
  emailVerified?: boolean;
  hideTour?: boolean;
  headerSlot?: ReactNode;
};

export default async function Shell({
  children,
  signedIn = false,
  emailVerified = false,
  hideTour = false,
  headerSlot,
}: ShellProps) {
  const session = signedIn ? await getSession() : null;
  const profiles = signedIn && emailVerified && !hideTour ? await getChildren() : null;
  const playing = profiles?.children.some((child) => child.active) ?? false;
  const audience = !signedIn ? "guest" : !emailVerified ? "parent" : playing ? "verified" : "setup";
  const cta = !signedIn
    ? { href: "/register", label: "Get started" }
    : session?.childMode || hideTour
      ? { href: "/hub", label: "Go to hub" }
      : emailVerified
        ? { href: "/hub?choose=1", label: "Choose a player" }
        : { href: "/account", label: "Finish setup" };

  return (
    <PreviewShell
      role={session?.childMode ? "child" : session ? "parent" : "guest"}
      cta={cta}
      audience={audience}
      showSupport={!!session && !session.childMode && session.supportEnabled}
      showAdmin={!!session && !session.childMode && !!session.canReviewSupport && session.email.toLowerCase() === "mattmozer@gmail.com"}
      showPath={!!session?.emailVerified && pathEnabled(session.id)}
      showFocus={focusEnabled && Boolean(session?.emailVerified) && !session?.childMode}
      play={hideTour}
      player={headerSlot}
      services={<>
        {session && <SessionSync id={session.id} childMode={session.childMode} />}
        <SiteHelp />
      </>}
      footerLinks={<FooterLinks />}
    >
      {children}
    </PreviewShell>
  );
}
