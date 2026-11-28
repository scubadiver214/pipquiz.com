import type { CSSProperties } from "react";

// Code points from the template's Flaticon and Caseicon fonts.
const glyphs = {
  arrowRight: ["flaticon", "f101"],
  search: ["flaticon", "f103"],
  clock: ["flaticon", "f114"],
  bricks: ["flaticon", "f113"],
  checkCircle: ["flaticon", "f118"],
  doubleUser: ["flaticon", "f120"],
  boy: ["flaticon", "f126"],
  hand: ["flaticon", "f128"],
  drawnArrow: ["flaticon", "f12c"],
  user: ["caseicon", "f131"],
  envelope: ["caseicon", "f102"],
  comment: ["caseicon", "f10b"],
  longArrowRight: ["caseicon", "f10c"],
  refresh: ["caseicon", "f10d"],
  close: ["caseicon", "f12b"],
  heart: ["caseicon", "f139"],
  list: ["caseicon", "f13b"],
  grid: ["caseicon", "f13c"],
  view: ["caseicon", "f138"],
  clockSolid: ["caseicon", "f14a"],
  time: ["caseicon", "f14b"],
  map: ["caseicon", "f14f"],
  star: ["caseicon", "f156"],
  home: ["caseicon", "f101"],
} as const satisfies Record<string, readonly ["flaticon" | "caseicon", string]>;

export type IconName = keyof typeof glyphs;

type IconProps = {
  name: IconName;
  size?: number | string;
  className?: string;
  style?: CSSProperties;
  /** Set only when the icon is the sole content of a control and carries meaning. */
  label?: string;
};

/** Decorative by default (`aria-hidden`). Pass `label` when nothing else names it. */
export default function Icon({ name, size = "1em", className, style, label }: IconProps) {
  const [family, codePoint] = glyphs[name];
  const glyphStyle = {
    "--pq-glyph": `"\\${codePoint}"`,
    fontSize: size,
    ...style,
  } as CSSProperties;
  const classes = ["pq-icon", `pq-icon--${family}`, className].filter(Boolean).join(" ");

  if (label) {
    return <span className={classes} style={glyphStyle} role="img" aria-label={label} />;
  }
  return <span className={classes} style={glyphStyle} aria-hidden="true" />;
}
