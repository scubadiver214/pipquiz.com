import { rotate } from "./engine";
import styles from "./lab.module.css";

const names: Record<string, string> = {
  o: "circle",
  s: "square",
  d: "diamond",
  p: "plus",
  x: "star",
  0: "up arrow",
  1: "right arrow",
  2: "down arrow",
  3: "left arrow",
};

export function describe(pattern: string) {
  return [...pattern].map((symbol) => names[symbol]).join(", ");
}

function Glyph({ symbol }: { symbol: string }) {
  switch (symbol) {
    case "o":
      return <circle r="17" fill="#fa6557" stroke="#be393b" />;
    case "s":
      return <rect x="-15" y="-15" width="30" height="30" rx="5" fill="#23b899" stroke="#0b806d" />;
    case "d":
      return <path d="M0 -19 18 0 0 19 -18 0Z" fill="#ffc344" stroke="#bf7811" />;
    case "p":
      return <path d="M-6 -17H6V-6H17V6H6V17H-6V6H-17V-6H-6Z" fill="#9960e4" stroke="#6b36b0" />;
    case "x":
      return (
        <path
          d="M0 -19 5 -6 19 -5 8 4 11 18 0 10 -11 18 -8 4 -19 -5 -5 -6Z"
          fill="#f263a6"
          stroke="#bd3376"
        />
      );
    default:
      return (
        <path
          transform={`rotate(${Number(symbol) * 90})`}
          d="M0 -18 18 2H8V16H-8V2H-18Z"
          fill="#4888ee"
          stroke="#2054bb"
        />
      );
  }
}

export function Tile({ pattern, turns = 0 }: { pattern: string; turns?: number }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={styles.tile}
      aria-hidden="true"
      strokeWidth="2.6"
      strokeLinejoin="round"
    >
      <path d="M50 6V94M6 50H94" stroke="#e6dfef" strokeWidth="2" />
      {[...rotate(pattern, turns)].map((symbol, i) => (
        <g key={i} transform={`translate(${26 + (i % 2) * 48} ${26 + Math.floor(i / 2) * 48})`}>
          <Glyph symbol={symbol} />
        </g>
      ))}
    </svg>
  );
}
