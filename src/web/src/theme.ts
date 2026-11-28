"use client";

import NextLink from "next/link";
import { createTheme } from "@mui/material/styles";

export const tokens = {
  bg: "#F6F3E6",
  paper: "#FFFFFF",
  ink: "#16161F",
  muted: "#4B5563",
  orange: "#F15F25",
  purple: "#6754E9",
  navy: "#385469",
  radius: 28,
  pill: 999,
  touch: 64,
  marketingButton: 52,
  column: 1120,
} as const;

declare module "@mui/material/styles" {
  interface Palette {
    navy: Palette["primary"];
  }
  interface PaletteOptions {
    navy?: PaletteOptions["primary"];
  }
}

// The next/font variables already carry their fallback stacks.
const headingFont = "var(--font-quicksand)";
const bodyFont = "var(--font-walsheim)";

// Easing used by the template's button and box hovers.
export const easeTemplate = "cubic-bezier(.645, .045, .355, 1)";

const globalCss = `
:root {
  --pq-bg: ${tokens.bg};
  --pq-paper: ${tokens.paper};
  --pq-ink: ${tokens.ink};
  --pq-muted: ${tokens.muted};
  --pq-orange: ${tokens.orange};
  --pq-purple: ${tokens.purple};
  --pq-navy: ${tokens.navy};
  --pq-radius-card: ${tokens.radius}px;
  --pq-radius-pill: ${tokens.pill}px;
  --pq-touch: ${tokens.touch}px;
  --pq-button-height: ${tokens.marketingButton}px;
  --pq-column: ${tokens.column}px;
  --pq-ease: ${easeTemplate};
}
html { scroll-behavior: smooth; }
[id] { scroll-margin-top: 24px; }
a { color: inherit; }
:where(a, button, summary, [tabindex]):focus-visible {
  outline: 3px solid var(--pq-ink);
  outline-offset: 3px;
}
.pq-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  font-style: normal;
  font-weight: 400;
}
.pq-icon::before { content: var(--pq-glyph); }
.pq-icon--flaticon { font-family: var(--font-flaticon); }
.pq-icon--caseicon { font-family: var(--font-caseicon); }

@keyframes pq-fade-in-up {
  0% { opacity: 0; transform: translateY(40px); }
  100% { opacity: 1; transform: translateY(0); }
}
@keyframes pq-fade-in-left {
  0% { opacity: 0; transform: translateX(-40px); }
  100% { opacity: 1; transform: translateX(0); }
}
@keyframes pq-fade-in-right {
  0% { opacity: 0; transform: translateX(40px); }
  100% { opacity: 1; transform: translateX(0); }
}
@keyframes pq-zoom-in-small {
  0% { opacity: 0; transform: scale(0.67); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes pq-rise {
  0% { transform: translateY(40px) scale(0.96); }
  100% { transform: translateY(0) scale(1); }
}
@keyframes pq-float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}
@keyframes pq-pulse-border {
  0% { transform: scale(1); opacity: 1; }
  100% { transform: scale(1.7); opacity: 0; }
}

@media (prefers-reduced-motion: no-preference) {
  .pq-enter-up, .pq-enter-left, .pq-enter-right, .pq-enter-zoom {
    animation-duration: 0.8s;
    animation-fill-mode: both;
    animation-timing-function: ease-out;
    animation-delay: var(--pq-delay, 0ms);
  }
  .pq-enter-up { animation-name: pq-fade-in-up; }
  .pq-enter-left { animation-name: pq-fade-in-left; }
  /* A start position to the right of the page widens it, and a phone keeps
     that width after the animation ends. Slide from the right only where the
     centered column leaves a margin to slide through. Below that, rise. */
  .pq-enter-right { animation-name: pq-fade-in-up; }
  @media (min-width: 1200px) {
    .pq-enter-right { animation-name: pq-fade-in-right; }
  }
  .pq-enter-zoom { animation-name: pq-zoom-in-small; }
  .pq-float { animation: pq-float 5s ease-in-out infinite; }
  @supports (animation-timeline: view()) {
    .pq-reveal {
      animation: pq-rise linear both;
      animation-timeline: view();
      animation-range: entry 0% entry 80%;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
  }
}
`;

const theme = createTheme({
  cssVariables: true,
  palette: {
    mode: "light",
    primary: { main: tokens.orange, contrastText: "#FFFFFF" },
    secondary: { main: tokens.purple, contrastText: "#FFFFFF" },
    navy: { main: tokens.navy, contrastText: "#FFFFFF" },
    text: { primary: tokens.ink, secondary: tokens.muted },
    background: { default: tokens.bg, paper: tokens.paper },
  },
  shape: { borderRadius: 16 },
  typography: {
    fontFamily: bodyFont,
    h1: {
      fontFamily: headingFont,
      fontWeight: 700,
      fontSize: "clamp(2.5rem, 1.4rem + 4vw, 4.25rem)",
      lineHeight: 1.1,
      letterSpacing: "-0.04em",
      color: tokens.ink,
    },
    h2: {
      fontFamily: headingFont,
      fontWeight: 700,
      fontSize: "clamp(2rem, 1.35rem + 2.2vw, 2.85rem)",
      lineHeight: 1.4,
      letterSpacing: "-0.04em",
      color: tokens.ink,
    },
    h3: {
      fontFamily: headingFont,
      fontWeight: 700,
      fontSize: "1.4375rem",
      lineHeight: 1.25,
      letterSpacing: "-0.04em",
      color: tokens.ink,
    },
    h4: { fontFamily: headingFont, fontWeight: 700, fontSize: "1.25rem", lineHeight: 1.3, letterSpacing: "-0.04em" },
    h5: { fontFamily: headingFont, fontWeight: 700, letterSpacing: "-0.04em" },
    h6: { fontFamily: headingFont, fontWeight: 700, letterSpacing: "-0.04em" },
    body1: { fontSize: "1.0625rem", lineHeight: 1.7 },
    body2: { fontSize: "0.9375rem", lineHeight: 1.6 },
    button: { fontFamily: bodyFont, fontWeight: 700, textTransform: "none" },
  },
  focusVisible: {
    outlineColor: tokens.ink,
    outlineWidth: "3px",
    outlineOffset: "3px",
  },
  components: {
    MuiCssBaseline: { styleOverrides: globalCss },
    MuiButtonBase: {
      defaultProps: { disableRipple: true, LinkComponent: NextLink },
    },
    MuiLink: {
      defaultProps: { component: NextLink },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: tokens.pill,
          minHeight: 56,
          paddingInline: 30,
          // 18px+ bold is WCAG large text, so white on the orange token passes AA.
          fontSize: "1.125rem",
          fontWeight: 700,
          lineHeight: 1.2,
          transition: `background-color .25s ${easeTemplate}, color .25s ${easeTemplate}, box-shadow .25s ${easeTemplate}`,
        },
      },
      variants: [
        {
          props: { variant: "contained", color: "primary" },
          style: {
            "&:hover, &.Mui-focusVisible": { backgroundColor: tokens.purple },
          },
        },
      ],
    },
  },
});

export default theme;
