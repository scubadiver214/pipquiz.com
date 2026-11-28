const VIEW_WIDTH = 3840;

type ScallopProps = {
  /** Any CSS color, e.g. `var(--pq-purple)`. */
  color: string;
  /** Depth of each bump in px. The template bar uses a deeper wave than a thin divider. */
  depth?: number;
  /** Width of each bump in px. Keep it a divisor of 3840 so the row ends on a whole bump. */
  bump?: number;
  /** `down` hangs bumps below the edge it is attached to; `up` points them upward. */
  direction?: "down" | "up";
  className?: string;
};

/**
 * A scalloped edge strip. The viewBox is wider than any screen and uses `slice`,
 * so the bumps keep their size and are cropped instead of stretched.
 */
export default function Scallop({
  color,
  depth = 14,
  bump = 28,
  direction = "down",
  className,
}: ScallopProps) {
  const radius = bump / 2;
  const arcs = Array.from(
    { length: Math.ceil(VIEW_WIDTH / bump) },
    (_, i) => `A${radius} ${depth} 0 0 0 ${(i + 1) * bump} 0`,
  ).join("");

  return (
    <svg
      className={className}
      aria-hidden="true"
      focusable="false"
      width="100%"
      height={depth}
      viewBox={`0 0 ${VIEW_WIDTH} ${depth}`}
      preserveAspectRatio="xMidYMin slice"
      style={{
        display: "block",
        transform: direction === "up" ? "scaleY(-1)" : undefined,
      }}
    >
      <path d={`M0 0${arcs}Z`} fill={color} />
    </svg>
  );
}
