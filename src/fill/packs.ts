// Fill the map (v0.58.0): the add-ons' sets. Each target is a question (several may share a country): its name, or an
// item's, with the item's picture and sound unless the target gives its own, its clues and its note. What is found is
// kept per target in Fill the map's state (so a set left half-way goes on where it was) and per country in the
// add-on's progress (its achievements read that). A target counts as found only while both have it, so forgetting
// either one (Settings → Reset progress, or the add-on's "Forget my progress") empties it.
import type { Live } from '../addons/addons';
import type { Fill, FillTarget, MediaRef, Text } from '../addons/format';
import { packProgress } from '../addons/progress';
import { fillState, saveFill } from './store';

export interface PackTarget {
  /** Its place in the set's list, and the key its stars are kept under. */
  i: number; key: string;
  country: string; name: Text;
  img?: MediaRef; audio?: MediaRef;
  clues: Text[]; note?: Text;
}
export interface PackSet {
  live: Live; set: Fill; key: string;
  /** The targets whose country the map has, and their countries (once each). */
  targets: PackTarget[]; ids: string[];
}

const first = (t: Text | undefined) => (t == null ? '' : typeof t === 'string' ? t : t.en ?? Object.values(t).find((x) => !!x) ?? '');
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** A target's key: its country and what is asked, so a new version of the pack that reorders them keeps what was found. */
export function targetKey(t: FillTarget): string { return `${t.country}|${t.item ?? fold(first(t.name))}`; }

/** A set as Fill the map plays it (the countries the map does not have are left out). */
export function packSet(live: Live, set: Fill, known: (id: string) => boolean): PackSet {
  const targets: PackTarget[] = [];
  set.targets.forEach((t, i) => {
    if (!known(t.country)) return;
    const it = t.item ? live.items.get(t.item) : undefined;
    targets.push({
      i, key: targetKey(t), country: t.country, name: t.name ?? it?.name ?? t.country,
      img: t.img ?? it?.img, audio: t.audio ?? it?.audio, clues: t.clues ?? [],
      // An item's own words when the target has no note.
      note: t.note ?? it?.text,
    });
  });
  return { live, set, key: `${live.id}/${set.id}`, targets, ids: [...new Set(targets.map((t) => t.country))] };
}

/** A target's stars (0 when it was shown), or undefined while it is still to find. */
export function targetStars(ps: PackSet, t: PackTarget): number | undefined {
  const mine = fillState().packs[ps.key]?.[t.key];
  if (mine == null) return undefined;
  return packProgress(ps.live.id).fills[ps.set.id]?.[t.country] != null ? mine : undefined;
}

/** A country's best stars among its targets found, or undefined. */
export function countryStars(ps: PackSet, id: string): number | undefined {
  let best: number | undefined;
  for (const t of ps.targets) {
    if (t.country !== id) continue;
    const v = targetStars(ps, t);
    if (v != null) best = Math.max(best ?? 0, v);
  }
  return best;
}

/** Keeps a target's best stars. */
export function keepTarget(ps: PackSet, t: PackTarget, stars: number) {
  const st = fillState();
  const m = (st.packs[ps.key] ??= {});
  m[t.key] = Math.max(m[t.key] ?? 0, stars);
  saveFill();
}

/** How far a set is: targets found, stars, at the first try, shown. */
export function packTally(ps: PackSet) {
  let n = 0, stars = 0, three = 0, zero = 0;
  for (const t of ps.targets) { const v = targetStars(ps, t); if (v == null) continue; n++; stars += v; if (v === 3) three++; if (v === 0) zero++; }
  return { n, total: ps.targets.length, stars, three, zero };
}
