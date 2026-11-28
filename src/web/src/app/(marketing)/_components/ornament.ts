const base = "/brand/theme/ornament";

export const ornament = {
  panel: `${base}/bg-portfolio.png`,
  blob: `${base}/mask-bg-whyh3.png`,
  border: `${base}/border-couter3.png`,
  badge: `${base}/date-cricle.png`,
  dots: `${base}/group1.svg`,
  star: `${base}/star-ic.svg`,
  sun: `${base}/circle-setting.png`,
  cookie: `${base}/cookie.png`,
  rings: `${base}/el-icon.png`,
  wave: `${base}/sea-mask-teacher.png`,
  arrow: `${base}/arrow-slide.svg`,
  softPanel: `${base}/mask-service4.png`,
  pinkPanel: `${base}/pricing2.png`,
} as const;

/** sx for a star ornament painted in `color` through the star SVG's alpha. */
export function starSx(color: string, size: number) {
  return {
    width: size,
    height: size,
    bgcolor: color,
    mask: `url(${ornament.star}) center / contain no-repeat`,
    WebkitMask: `url(${ornament.star}) center / contain no-repeat`,
  } as const;
}
