const base = "/brand/theme/ornament";

const star = `${base}/star-ic.svg`;

/** sx for a star ornament painted in `color` through the star SVG's alpha. */
export function starSx(color: string, size: number) {
  return {
    width: size,
    height: size,
    bgcolor: color,
    mask: `url(${star}) center / contain no-repeat`,
    WebkitMask: `url(${star}) center / contain no-repeat`,
  } as const;
}
