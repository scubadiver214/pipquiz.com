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
      <path d="M66 72v5" strokeWidth="7" />
      <path d={face === "wink" ? "M88 76l9-3" : "M94 72v5"} strokeWidth={face === "wink" ? 4 : 7} />
      {face === "surprised" ? <ellipse cx="80" cy="90" rx="5" ry="7" fill="#66394a" /> : <path d="M72 88Q80 98 88 88" fill="none" />}
      {paint === "blush" && <g fill="#eb8892" stroke="none"><ellipse cx="58" cy="85" rx="7" ry="4" /><ellipse cx="102" cy="85" rx="7" ry="4" /></g>}
      {paint === "tiger" && <path d="m48 76 12 5-12 2m64-7-12 5 12 2M70 55l5 10 2-10m7 0 2 10 5-10" fill="#be6526" stroke="none" />}
      {face === "freckles" && (
        <path d="M55 83h1m5 4h1m1-5h1M96 83h1m5 4h1m1-5h1" stroke="#ae5224" strokeWidth="3" />
      )}
      {glasses === "glasses-round" && <g fill="none"><circle cx="65" cy="75" r="10" /><circle cx="95" cy="75" r="10" /><path d="M75 75q5-5 10 0" /></g>}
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
