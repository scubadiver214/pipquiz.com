import type { Shape as SymbolName } from "./scoring";

export default function Shape({ name }: { name: SymbolName }) {
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={name === "star" ? "Star" : "Moon"}
      stroke="#252249" strokeWidth="4" strokeLinejoin="round">
      {name === "star"
        ? <path fill="#ffd34a" d="M50 4 64 33 96 38 73 61 79 94 50 78 21 94 27 61 4 38 36 33Z" />
        : <path fill="#bdb6ff" d="M64 7A44 44 0 1 0 93 67A38 38 0 0 1 64 7Z" />}
    </svg>
  );
}
