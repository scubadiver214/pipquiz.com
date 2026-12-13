import styles from "./mascot/moods.module.css";

type Props = { mood: "idle" | "cheer" | "think" | "oops"; size: 64 | 120; calm?: boolean };

export default function Mascot({ mood, size, calm }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      aria-hidden="true"
      className={calm ? undefined : styles[mood]}
      data-mood={mood}
    >
      <g stroke="#232245" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        <path d="M20 22V14Q20 5 29 5H51Q60 5 60 14V22" fill="#ff9b94" />
        <path d="M20 23H60V55L40 74 20 55Z" fill="#ffe1bb" />
        <path d="M20 22H60V56L50 52 40 56 30 52 20 56Z" fill="#ffd23f" />
        <rect x="17" y="16" width="46" height="9" rx="4" fill="#7cd7e4" />
        <path d="M34 68H46L40 74Z" fill="#232245" />
        {mood === "cheer" ? (
          <path d="M26 37Q30 29 34 37 M46 37Q50 29 54 37" fill="none" />
        ) : (
          <path d="M30 34v3 M50 34v3" strokeWidth="5" />
        )}
        {mood === "oops" ? (
          <circle cx="40" cy="44" r="3" fill="#232245" />
        ) : (
          <path d={mood === "think" ? "M36 45L43 43" : "M34 42Q40 50 46 42"} fill="none" />
        )}
      </g>
    </svg>
  );
}
