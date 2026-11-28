type CloudWaveProps = {
  /** Fill color of the wave. Default is white paper, matching the template hero divider. */
  color?: string;
  /** Height of the wave band in px. */
  height?: number;
  className?: string;
};

/**
 * Soft cloud divider used under the marketing hero. Drawn as SVG so it
 * scales cleanly and never depends on a photo asset.
 */
export default function CloudWave({
  color = "#FFFFFF",
  height = 72,
  className,
}: CloudWaveProps) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      focusable="false"
      width="100%"
      height={height}
      viewBox="0 0 1440 72"
      preserveAspectRatio="none"
      style={{ display: "block" }}
    >
      {/* Lobes stay near the top of the band so the cream gap above them stays even. */}
      <path
        d="M0 20C80 20 130 8 200 10C280 2 340 6 420 14C500 4 580 6 660 16C740 6 840 4 920 14C1020 6 1100 10 1200 16C1280 10 1360 16 1440 18V72H0Z"
        fill={color}
      />
    </svg>
  );
}
