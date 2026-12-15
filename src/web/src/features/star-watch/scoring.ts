// Each symbol is one opportunity. Form order is illustrative until reviewed.
const form = "SMMSSMSMMS" + "MSMSSMMSMS" + "MSSMMSMSMS" + "SMMSMSSMMS";
export const slots = Array.from(form, (letter) => letter === "S" ? "star" : "moon");

export type Shape = typeof slots[number];
export type Form = "A" | "B";
// Reverse the order for B to preserve balance, runs and transition counts.
export const forms = { A: slots, B: slots.slice().reverse() } as const;

export type Half = { stars: number; moons: number };
export type Counts = { first: Half; last: Half };
export type Period = "whole" | keyof Counts;
export const reasons = {
  input: "Controls changed",
  stopped: "Stopped",
  break: "Took a break",
  hidden: "Page hidden",
  timing: "Timing lost",
  interrupted: "Interrupted",
  help: "Help reported",
  incomplete: "Incomplete responses",
} as const;
export type Exclusion = keyof typeof reasons;
export type Result = { counts: Counts } | { excluded: Exclusion };

// Only the controlled child flow issues a measured attempt. No client totals.
export function score(presses: readonly boolean[], reason?: Exclusion, order: Form = "A"): Result {
  if (reason) return { excluded: reason };
  if (presses.length !== 40) return { excluded: "incomplete" };
  const counts: Counts = { first: { stars: 0, moons: 0 }, last: { stars: 0, moons: 0 } };
  for (const [index, target] of forms[order].entries()) {
    if (typeof presses[index] !== "boolean") return { excluded: "incomplete" };
    if (presses[index]) {
      const half = index < 20 ? counts.first : counts.last;
      if (target === "star") half.stars++;
      else half.moons++;
    }
  }
  return { counts };
}

export function pool(rounds: readonly Counts[], period: Period) {
  let stars = 0, moons = 0;
  for (const round of rounds) {
    const halves = period === "whole" ? [round.first, round.last] : [round[period]];
    for (const half of halves) {
      stars += half.stars;
      moons += half.moons;
    }
  }
  return { stars, moons, outOf: rounds.length * (period === "whole" ? 20 : 10) };
}

export function extreme(round: Counts) {
  const { stars, moons } = pool([round], "whole");
  return stars + moons === 0 || stars + moons === 40;
}

export function rate(count: number, outOf: number) {
  return count * 100 / outOf;
}

export function percent(count: number, outOf: number) {
  return Number(rate(count, outOf).toFixed(1)) + "%";
}

// Compare equal-size sets using the count difference, before display rounding.
export function difference(change: number, outOf: number) {
  const sign = change < 0 ? "−" : change > 0 ? "+" : "";
  return sign + Number(rate(Math.abs(change), outOf).toFixed(1)) + " percentage points";
}
