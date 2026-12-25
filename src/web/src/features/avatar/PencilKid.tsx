export const starter = {
  face: "smile",
  paint: "none",
  hat: "none",
  color: "#FFD23F",
  cape: "none",
  sticker: "none",
  glasses: "none",
  template: "none",
};
export type Appearance = Omit<typeof starter, "paint"> & { paint?: string };
export default function PencilKid({ look, size = 132 }: { look: Appearance; size?: number }) {
  const { face, paint, hat, color, cape, sticker, glasses, template } = look;
  return (
    <svg
      role="img"
      aria-label="Pencil avatar"
      width={size}
      height={size}
      viewBox="0 0 160 160"
      fill={color}
      stroke="#252249"
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {cape !== "none" && <path d="M55 82Q25 97 13 141L80 132L147 141Q135 97 105 82" fill="#398aff" />}
      <path d="M49 49Q50 30 80 30Q110 30 111 49V118L80 151 49 118Z" fill="#ffdfb3" />
      <path d="M49 41H111V119L95 113 80 119 65 113 49 119Z" />
      <path d="M71 142H89L80 151Z" fill="#26244a" />
      <path d="M50 46V34Q50 21 63 21H97Q110 21 110 34V46" fill="#ffa39a" />
      <rect x="44" y="41" width="72" height="12" rx="5" fill="#afe6ef" />
      {template !== "none" && <path d="M58 94V114M102 94V114" stroke="white" />}
      <ellipse cx="80" cy="80" rx="36" ry="29" fill="#fff3d6" />
      {paint === "tiger" && (
        <g stroke="none">
          <ellipse cx="80" cy="80" rx="33" ry="26" fill="#ffb456" />
          <path d="M67 57l7 12 1-14Zm13-3 3 13 5-12ZM48 74l16 8-16-2Zm2 12 16 2-12 5Zm62-12-16 8 16-2Zm-2 12-16 2 12 5Z" fill="#71331e" />
        </g>
      )}
      {paint === "blush" && (
        <g fill="#ef7990" stroke="#c05270" strokeWidth="1.5">
          <ellipse cx="58" cy="89" rx="9" ry="6" />
          <ellipse cx="102" cy="89" rx="9" ry="6" />
        </g>
      )}
      <path d="M66 72v5" strokeWidth="7" />
      <path d={face === "wink" ? "M88 76l9-3" : "M94 72v5"} strokeWidth={face === "wink" ? 4 : 7} />
      {face === "surprised" ? (
        <circle cx="80" cy="93" r="8" fill="#66394a" />
      ) : (
        <path d="M72 88Q80 98 88 88" fill="none" />
      )}
      {face === "freckles" && (
        <path d="M55 83h1m5 4h1m1-5h1M96 83h1m5 4h1m1-5h1" stroke="#ae5224" strokeWidth="3" />
      )}
      {glasses === "glasses-round" && (
        <g fill="none" stroke="#245977" strokeWidth="3">
          <path d="M46 71l7 3m24 0q3-3 6 0m24 0 7-3" />
          <circle cx="65" cy="74" r="12" />
          <circle cx="95" cy="74" r="12" />
        </g>
      )}
      {glasses === "glasses-star" && (
        <g fill="none">
          <path d="M66 59L71 69L82 70L74 78L76 89L66 84L56 89L58 78L50 70L61 69Z M94 59L99 69L110 70L102 78L104 89L94 84L84 89L86 78L78 70L89 69Z" />
        </g>
      )}
      {hat === "hat-captain" && (
        <>
          <path d="M48 45Q10 8 80 8Q150 8 112 45Z" fill="white" />
          <path d="M46 38H114Q80 65 46 38Z" fill="#272555" />
          <path d="M80 19v10m-6-4q6 9 12 0" fill="none" stroke="#be651a" />
        </>
      )}
      {hat === "crown" && <path d="M49 43L39 10L63 27L80 6L97 27L121 10L111 43Z" fill="#ffd23f" />}
      {hat === "bow" && <path d="M101 28Q65 -2 72 42L101 34Q136 56 131 13Z" fill="#ff7598" />}
      {sticker !== "none" && (
        <path
          d="M106 97L111 107L123 108L114 116L116 128L106 122L96 128L98 116L89 108L101 107Z"
          fill="#ffd23f"
          strokeWidth="3"
        />
      )}
    </svg>
  );
}
