import { siteDesign } from "@/server/siteDesign";
import { isNori } from "@/server/design";
import PreviewShell from "./nori/PreviewShell";
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { SiteLink as Link } from "@/components/SiteNav";
import Typography from "@mui/material/Typography";
import FooterLinks from "@/components/FooterLinks";
import Icon from "@/components/Icon";
import Logo from "@/components/Logo";
import Scallop from "@/components/Scallop";
import { getSession } from "@/features/auth/session";
import SessionSync from "@/features/auth/SessionSync";
import { getChildren } from "@/features/children/server";
import { focusEnabled } from "@/features/star-watch/server";
import SiteNav from "@/components/SiteNav";
import SiteHelp from "@/features/help/SiteHelp";

/**
 * Site chrome for every page.
 *
 * - `signedIn` (default `false`): the parent has a session. The top bar shows "Account" (`/account`)
 *   for a parent. The primary link follows email confirmation and player selection.
 * - `hideTour`: keep the tour off game surfaces.
 * - `headerSlot`: optional content in the white header row, between the logo and the links.
 *   Meant for "Playing as {name}". Keep it short; it wraps below the row on small screens.
 */
export type ShellProps = {
  children: ReactNode;
  signedIn?: boolean;
  emailVerified?: boolean;
  hideTour?: boolean;
  headerSlot?: ReactNode;
};

const NAV_LINKS = [
  { href: "/#activities", label: "Activities" },
  { href: "/#how-it-works", label: "How it works" },
] as const;

const inner = {
  width: "100%",
  maxWidth: "var(--pq-column)",
  mx: "auto",
  px: { xs: 2, sm: 3 },
} as const;

export default async function Shell({
  children,
  signedIn = false,
  emailVerified = false,
  hideTour = false,
  headerSlot,
}: ShellProps) {
  const session = signedIn ? await getSession() : null;
  const account = signedIn
    ? { href: "/account", label: "Account" }
    : { href: "/login", label: "Log in" };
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

  if (await isNori()) {
    return (
      <PreviewShell
        canSwitch={siteDesign() === "compare"}
        role={session?.childMode ? "child" : session ? "parent" : "guest"}
        cta={cta}
        audience={audience}
        showFocus={focusEnabled && Boolean(session?.emailVerified)}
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

  return (
    <Box sx={{ minHeight: "100vh", display: "flex", flexDirection: "column", bgcolor: "background.default" }}>
      <Link
        href="#main"
        underline="none"
        sx={{
          position: "absolute",
          left: 12,
          top: -80,
          zIndex: 20,
          px: 2,
          py: 1.5,
          borderRadius: "var(--pq-radius-pill)",
          bgcolor: "background.paper",
          color: "text.primary",
          fontWeight: 700,
          "&:focus": { top: 12 },
        }}
      >
        Skip to content
      </Link>
      {session && <SessionSync id={session.id} childMode={session.childMode} />}
      <SiteHelp />

      <Box component="header" sx={{ bgcolor: "background.paper", position: "relative", zIndex: 5 }}>
        <Box sx={{ bgcolor: "secondary.main", color: "#FFFFFF", containerType: "inline-size" }}>
          <Box
            sx={{
              ...inner,
              minHeight: { xs: 44, md: 48 },
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 2,
              fontSize: { xs: "0.8125rem", md: "0.875rem" },
              fontWeight: 500,
            }}
          >
            <Box
              component="ul"
              sx={{
                listStyle: "none",
                m: 0,
                p: 0,
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: { xs: 1.5, md: 3 },
                minWidth: 0,
              }}
            >
              <Box component="li" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Icon name="star" size={14} />
                <span>Practice and play, ages 7 to 12</span>
              </Box>
              <Box
                component="li"
                sx={{ display: { xs: "none", sm: "flex" }, alignItems: "center", gap: 1 }}
              >
                <Icon name="clock" size={14} />
                <span>About ten minutes a day</span>
              </Box>
              <Box
                component="li"
                sx={{ display: { xs: "none", md: "flex" }, alignItems: "center", gap: 1 }}
              >
                <Icon name="heart" size={14} />
                <span>Stars stay in the family</span>
              </Box>
            </Box>
            <Link
              href={account.href}
              underline="hover"
              sx={{
                ...(signedIn && {
                  position: "relative",
                  left: { sm: "calc(max(0px, (100cqw - var(--pq-column)) / 2) + 8px)" },
                }),
                display: "inline-flex",
                alignItems: "center",
                gap: 1,
                minHeight: 40,
                flex: "none",
                color: "#FFFFFF",
                fontWeight: 600,
                "&:focus-visible": { outlineColor: "#FFFFFF" },
              }}
            >
              <Icon name="user" size={16} />
              {account.label}
            </Link>
          </Box>
          <Box sx={{ bgcolor: "background.paper", mt: "-1px", lineHeight: 0 }}>
            <Scallop color="var(--pq-purple)" depth={14} bump={28} />
          </Box>
        </Box>

        <Box
          sx={{
            ...inner,
            position: "relative",
            display: "flex",
            alignItems: "center",
            flexWrap: { xs: "wrap", md: "nowrap" },
            gap: { xs: 1.5, md: 2, lg: 4 },
            py: { xs: 1.75, md: 2.25 },
          }}
        >
          <Link href="/" aria-label="PipQuiz home" sx={{ display: "inline-flex", borderRadius: 2 }}>
            <Logo width={160} />
          </Link>
          {headerSlot ? (
            <Box
              sx={{
                order: { xs: 3, md: 0 },
                minWidth: 0,
                overflowWrap: "anywhere",
                width: { xs: "100%", md: "auto" },
                color: "text.secondary",
                fontWeight: 500,
              }}
            >
              {headerSlot}
            </Box>
          ) : null}
          <Box sx={{ ml: "auto", flexShrink: 0 }}>
            <SiteNav
              links={focusEnabled && session?.emailVerified
                ? [...NAV_LINKS, { href: "/account/focus", label: "Focus & Growth" }]
                : NAV_LINKS}
              cta={cta}
              tour={hideTour ? undefined : audience}
            />
          </Box>
        </Box>
      </Box>

      <Box component="main" id="main" tabIndex={-1} sx={{ ...inner, flex: 1, outline: "none" }}>
        {children}
      </Box>

      <Box
        component="footer"
        sx={{ color: "navy.main", borderTop: "1px solid rgba(56, 84, 105, 0.18)", mt: 10, py: 5 }}
      >
        <Box
          sx={{
            ...inner,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            alignItems: "center",
            columnGap: 3,
            rowGap: 1,
          }}
        >
          <Box sx={{ display: "grid", gap: 0.5, minWidth: 0, textAlign: "center", textWrap: "pretty" }}>
            <Typography variant="body2" sx={{ color: "inherit", fontWeight: 500, px: "26px" }}>
              <Box component="span" sx={{ display: "inline-block", position: "relative" }}>
                <Icon name="heart" size={18} style={{ position: "absolute", right: "100%", marginRight: 8, top: 2 }} />
                <span>
                  PipQuiz is practice and play. It is not a medical treatment and it does not diagnose
                  ADHD.
                </span>
              </Box>
            </Typography>
            <Typography variant="body2" sx={{ color: "inherit" }}>
              © 2026 PipQuiz. Parent accounts only. No ads, no player-to-player chat, no public profiles.
            </Typography>
          </Box>
          <FooterLinks />
          {siteDesign() === "classic" && !hideTour && !session?.childMode && (
            <Link href="/contact?topic=design" sx={{ color: "#4e38c1", fontWeight: 700, py: 1.5 }}>
              Give feedback on this design
            </Link>
          )}
        </Box>
      </Box>
    </Box>
  );
}
