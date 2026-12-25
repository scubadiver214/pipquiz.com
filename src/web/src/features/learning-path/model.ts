export type Entry = {
  revision: number; actionId: string; turn: number; kind: string; resolved: boolean;
  target: number; choice: number | null; at: string;
};
export type PathState = {
  goal:string; run: string; history: {id:string; finished:string; turns:number; lessons:string[]}[];
  revision: number; lessons: string[]; enrolledAt: string; turn: number;
  target: number; choices: number[]; actions: Entry[]; paused: boolean;
};
export const symbols = ["●", "▲", "■", "◆", "★"];
export const names = ["circle", "triangle", "square", "diamond", "star"];

export function evidence(actions: Entry[]) {
  const counts = { independent: 0, retry: 0, supported: 0 };
  for (const finish of actions.filter(a => a.resolved)) {
    const turn = actions.filter(a => a.turn === finish.turn);
    if (turn.some(a => a.kind === "hint" || a.kind === "guide")) counts.supported++;
    else if (turn.some(a => a.kind === "choose" && !a.resolved)) counts.retry++;
    else counts.independent++;
  }
  return counts;
}

export const stops: Record<string,string> = {
  "find-it":"Find it", "look-closer":"Look closer", "sort-it":"Sort it",
  "switch-it":"Switch it", "new-set":"Try a new set",
};
export function boardFor(lesson: string, turn: number) {
  if (lesson === "switch-it" || lesson === "new-set" && turn%2 === 1)
    return { icons:["▤","▥","▦","▧","▨"], labels:["horizontal stripes","vertical stripes","grid","left slants","right slants"], instruction:"Now match the pattern.", basket:false };
  const basket = lesson === "sort-it" || lesson === "new-set";
  if (lesson === "look-closer") return { icons:["■","▮","◆","⬥","⬟","⬢"], labels:["square","rectangle","diamond","wide diamond","pentagon","hexagon"], instruction:"Look closer. Check the sides and corners.", basket:false };
  return {icons:symbols, labels:names, basket, instruction:basket ? "Tap the matching basket." : "Touch the shape that matches my card."};
}
export function bookmark(s: PathState) {
  if (s.turn === s.lessons.length*5) return "See my journey";
  const started = s.actions.some(a => a.turn === s.turn) || s.turn%5 > 0;
  return (started ? "Continue" : "Start")+" lesson "+(Math.floor(s.turn/5)+1);
}
