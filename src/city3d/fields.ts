// The fields round the 3D city, how they lie and what grows in them (Phase 4, step 2). Plain numbers, nothing imported but the
// chance by place: scripts/data/city3d/land.mjs works out from it which field has what and paints them; the app (crops.ts,
// scenery.ts) finds the same rows again to stand the plants in.
// A patchwork along the lines of the Roman land division, about 20 degrees off north. Which crop is where is imagined.
// @ts-expect-error TS5097: Node reads this file as it is (land.mjs), and there an import needs its ending.
import { chance } from './site.ts';

/** Half the side of the map of the fields (m), and its side in squares. */
export const REACH = 2400, PX = 2048;
/** How the fields lie: turned so much from north (radians). */
export const TURN = (-20 * Math.PI) / 180;
const C = Math.cos(TURN), S = Math.sin(TURN);
/** A place across the rows (u) and along them (v), and back (x east, z south). */
export const across = (x: number, z: number): [number, number] => [x * C + z * S, -x * S + z * C];
export const back = (u: number, v: number): [number, number] => [u * C - v * S, u * S + v * C];

/** What the map of the crops says of a square: its number here. (The last two are never in the file, which is October's: the
 * standing grain and the resting land of the other dates, seasons.ts.) */
export const CROPS = ['none', 'vines', 'stubble', 'ploughed', 'pasture', 'olives', 'orchard', 'cabbage', 'onions', 'salad', 'wheat', 'fallow'] as const;
export type Crop = (typeof CROPS)[number];
export const cropCode = (c: Crop) => CROPS.indexOf(c);
/** Which card a crop has (scripts/data/city3d/pompeii/plots.mjs). */
export const cardOf = (c: Crop) => (c === 'none' ? '' : `field-${c === 'cabbage' || c === 'onions' || c === 'salad' ? 'vegetables' : c}`);

/** How far apart the rows are (m), a row's middle at (n + 1/2) times that across; and the plants along them. */
export const ROWS = { vines: { gap: 2.1, step: 1.5 }, beds: { gap: 1.7, step: 2.4 }, furrows: 0.95 };
/** Across the vines every so many metres a way is left to turn the plough on (Columella has them at 18 feet), so wide. */
const WAY = { every: 72, wide: 5.4 };
export const onWay = (v: number) => { const k = v - Math.floor(v / WAY.every) * WAY.every; return k < WAY.wide; };

/** The field a place lies in: its number, how far to its edges, the place in it, its own chances. */
export function field(x: number, z: number, now = false) {
  const [u, v] = across(x, z), long = now ? 130 : 210, row = Math.floor(v / long), w = now ? 24 + 46 * chance(row, 3, 1) : 45 + 80 * chance(row, 3, 1);
  const shift = 300 * chance(row, 7, 1), u2 = u + shift, col = Math.floor(u2 / w), iu = u2 - col * w, iv = v - row * long;
  const side = Math.min(iu, w - iu), edge = Math.min(side, iv, long - iv);
  return { kind: chance(col, row, now ? 12 : 11), tone: chance(col, row, 13), id: [col, row] as [number, number], u: u2, v, iu, iv, w, long, edge, side, /** its middle */ mid: back((col + 0.5) * w - shift, (row + 0.5) * long) };
}

type Share = [Crop | 'vegetables', number][];
const ON: Record<'hill' | 'close' | 'plain' | 'damp', Share> = {
  // The volcano's slopes: wine above all.
  hill: [['vines', 0.46], ['olives', 0.13], ['orchard', 0.12], ['stubble', 0.12], ['ploughed', 0.08], ['pasture', 0.06], ['vegetables', 0.03]],
  // Right outside the walls: what has to be sold fresh.
  close: [['vines', 0.32], ['vegetables', 0.25], ['orchard', 0.2], ['olives', 0.08], ['stubble', 0.07], ['ploughed', 0.05], ['pasture', 0.03]],
  // The plain of the Sarno: grain, and gardens watered from the river.
  plain: [['stubble', 0.25], ['ploughed', 0.2], ['vines', 0.17], ['vegetables', 0.14], ['orchard', 0.08], ['olives', 0.05], ['pasture', 0.11]],
  damp: [['pasture', 0.62], ['vegetables', 0.2], ['stubble', 0.1], ['ploughed', 0.08]],
};
/** What a field has: by its own chance (`kind`), and by where it lies. */
export function cropIn(kind: number, where: keyof typeof ON): Crop | 'vegetables' {
  let t = 0;
  for (const [c, share] of ON[where]) { t += share; if (kind < t) return c; }
  return ON[where][0][0];
}
/** Which vegetable a strip of beds has: five beds of a kind side by side. */
export const vegetable = (u: number, id: [number, number]): Crop => { const r = chance(Math.floor(u / (ROWS.beds.gap * 5)), id[0] * 31 + id[1], 14); return r < 0.42 ? 'cabbage' : r < 0.7 ? 'onions' : 'salad'; };
