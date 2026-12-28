// "Real, legend or a bit of both?" (v0.105.0): claims to judge, written by hand (scripts/data/legends/quiz/claims.json,
// checked and packed by scripts/data/legends/build-legends.mjs). No browser code here: scripts/test/legends.mjs checks the
// choice of questions with Node.
export type Verdict = 'real' | 'legend' | 'both';
export const VERDICTS: Verdict[] = ['real', 'legend', 'both'];
export interface Claim {
  id: string; icon: string;
  /** The answer. */
  a: Verdict;
  /** The claim, and what is known about it. */
  q: { en: string; es: string }; no: { en: string; es: string };
  at: [number, number];
  /** The big story that tells it (Time travel, Myths and legends) and its step counted from 0, or its legend on the map. */
  st?: [string, number]; lg?: string;
  /** The name of that step or legend (English, Spanish; a legend's in Portuguese, French and German too). */
  t?: string[];
}

/** `n` claims at random, with each answer as often as the others (within one), in no telling order. */
export function claimQs(all: Claim[], n: number, r: () => number): Claim[] {
  const mix = <T>(a: T[]) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const piles = mix(VERDICTS).map((v) => mix(all.filter((c) => c.a === v)));
  const out: Claim[] = [];
  for (let i = 0; out.length < n && piles.some((p) => p.length); i++) { const c = piles[i % piles.length].pop(); if (c) out.push(c); }
  return mix(out);
}
