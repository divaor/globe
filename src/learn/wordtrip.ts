// "Where did this word come from?" (v0.110.0): questions made from Words that travelled (public/data/tongues/gifts.json and
// trips.json): which language lent a word, and which language says it like this. No browser code here: scripts/test/tongues.mjs
// checks the choice of questions with Node.
type T2 = { en: string; es: string };
interface GiftIn { to: string; from: string; y: [number, number]; how: T2; words: { w: string; of: string; m: T2; x?: T2 }[] }
interface TripIn { id: string; icon: string; kind: string; stops: { y: number; lang: string; w: string; at: [number, number]; x?: T2 }[] }
export interface WordQ {
  ask: 'lent' | 'says';
  /** The languages to choose from, and the right one. */
  options: string[]; answer: string;
  /** lent: who took the word. says: the date it was said like that. */
  to?: string; y: number;
  w: string; of?: string; m?: T2; x?: T2; how?: T2; trip?: string; at?: [number, number];
}
/** Languages too close to each other to be a fair choice: `kin` says which family group a code is in. */
export type Kin = (code: string) => string;

const plain = (w: string) => w.replace(/^\*/, '').toLowerCase();
export function wordQs(gifts: GiftIn[], trips: TripIn[], n: number, r: () => number, kin: Kin): WordQ[] {
  const mix = <T>(a: T[]) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const lent: WordQ[] = [], says: WordQ[] = [], givers = [...new Set(gifts.map((g) => g.from))];
  // One question a pair at the most, so that ten questions tell of ten meetings.
  for (const g of mix(gifts)) {
    const words = mix(g.words).filter((w) => plain(w.w) !== plain(w.of)), w = words[0];
    if (!w) continue;
    // Never a relative of the lender, nor of the one who took the word.
    const seen = new Set([kin(g.from), kin(g.to)]), others: string[] = [];
    for (const f of mix(givers)) if (!seen.has(kin(f))) { seen.add(kin(f)); others.push(f); if (others.length === 3) break; }
    if (others.length === 3) lent.push({ ask: 'lent', answer: g.from, options: mix([g.from, ...others]), to: g.to, y: g.y[1], w: w.w, of: w.of, m: w.m, x: w.x, how: g.how });
  }
  for (const t of mix(trips.filter((t) => t.kind === 'heir'))) {
    // Only what one language alone says, at any date, against three others of the same journey that say it another way.
    const last = [...new Map(t.stops.slice(1).map((s) => [s.lang, s])).values()], alone = last.filter((s) => !t.stops.some((o) => o.lang !== s.lang && plain(o.w) === plain(s.w)));
    if (alone.length < 4) continue;
    const [s, ...rest] = mix(alone);
    says.push({ ask: 'says', answer: s.lang, options: mix([s.lang, ...rest.slice(0, 3).map((o) => o.lang)]), y: s.y, w: s.w, of: t.stops[0].w, x: s.x, trip: t.id, at: s.at });
  }
  const k = Math.min(says.length, Math.floor(n * 0.4));
  return mix([...says.slice(0, k), ...lent.slice(0, n - k)]);
}
