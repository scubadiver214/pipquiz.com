import { pipConfig } from "./pipConfig";
export function advance(
  text: string,
  shown: number,
  finish = false,
  reduced = false,
  speed: number = pipConfig.typing,
) {
  const letters = Array.from(text);
  return letters.slice(0, finish || reduced || speed === 0 ? letters.length : shown + 1).join("");
}
