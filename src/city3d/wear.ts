// What the people of the 3D cities look like (people.ts, crowd.ts; the bodies and the clothes' cut are
// scripts/data/city3d/townsfolk.py's): their clothes' colours follow what Roman paintings and writers show: belted tunics
// of undyed wool, brown, red, ochre or blue-green, some with two narrow stripes; women in long gowns, married ones in the
// stola, many with the mantle over the head; a few citizens in the white toga; children in what their parents wear.
import type { Look, RGB } from './folk';
import { pick, weighted, type Rand } from './walkers';

const lin = (c: RGB): RGB => c.map((v) => Math.pow(v, 2.2)) as RGB;

// ---- what they wear (colours as on a screen)
const UNDYED: RGB[] = [[0.87, 0.82, 0.71], [0.82, 0.76, 0.63], [0.74, 0.66, 0.52], [0.6, 0.48, 0.35], [0.47, 0.37, 0.28], [0.55, 0.52, 0.48]];
const DYED: RGB[] = [[0.64, 0.24, 0.17], [0.8, 0.6, 0.29], [0.36, 0.48, 0.46], [0.34, 0.4, 0.55], [0.68, 0.38, 0.27], [0.46, 0.5, 0.33], [0.44, 0.3, 0.37]];
/** Stripes and borders: dark, purple above all. */
const TRIMS: RGB[] = [[0.42, 0.12, 0.25], [0.4, 0.14, 0.2], [0.45, 0.17, 0.13], [0.2, 0.25, 0.36], [0.27, 0.2, 0.16]];
const WHITE: RGB = [0.89, 0.87, 0.81], PURPLE: RGB = [0.42, 0.12, 0.25];
const LEATHER: RGB[] = [[0.38, 0.26, 0.17], [0.28, 0.19, 0.13], [0.5, 0.36, 0.23]];
/** How the skins' picture, of pale people, is tinted. */
const SKINS: [RGB, number][] = [[[0.93, 0.87, 0.82], 3], [[0.87, 0.79, 0.73], 4], [[0.77, 0.68, 0.61], 3], [[0.62, 0.52, 0.45], 1.4], [[0.44, 0.35, 0.3], 0.8]];
const HAIRS: [RGB, number][] = [[[0.2, 0.15, 0.12], 5], [[0.28, 0.2, 0.15], 4], [[0.14, 0.11, 0.1], 3], [[0.36, 0.25, 0.17], 1.6], [[0.45, 0.33, 0.21], 0.4]];
const GREY: RGB[] = [[0.62, 0.6, 0.57], [0.78, 0.76, 0.72], [0.45, 0.43, 0.41]];

export const PEOPLE_NOW: [string, number][] = [['tee', 5], ['shorts', 4], ['visitor', 5], ['sundress', 4], ['kid', 2]];

export function wearThen(r: Rand, kind: string): Look {
  const skin = weighted(r, SKINS), old = kind === 'old', woman = ['woman', 'matron', 'veiled', 'girl'].includes(kind);
  let cloth = pick(r, r() < (woman ? 0.6 : 0.3) ? DYED : UNDYED), cloth2 = pick(r, r() < 0.65 ? DYED : UNDYED), trim = pick(r, TRIMS);
  if (kind === 'worker' || kind === 'porter') cloth = r() < 0.8 ? pick(r, UNDYED.slice(1)) : pick(r, DYED);
  if (kind === 'toga') { cloth = WHITE; cloth2 = WHITE; trim = r() < 0.4 ? PURPLE : WHITE; }
  if (kind === 'matron') { cloth2 = pick(r, [WHITE, UNDYED[0], DYED[1]]); }
  return { cloth: lin(cloth), cloth2: lin(cloth2), skin: lin(skin), hair: lin(old || (kind === 'toga' && r() < 0.5) ? pick(r, GREY) : weighted(r, HAIRS)), trim: lin(trim), leather: lin(pick(r, LEATHER)),
    stripes: kind === 'toga' || (kind === 'citizen' && r() < 0.6) || (kind === 'boy' && r() < 0.4) || ((kind === 'worker' || old) && r() < 0.2) };
}
/** One of the four to follow (lives.ts): always in the same clothes. */
export function wearLife(r: Rand, kind: string, wear: { cloth: RGB; cloth2?: RGB; stripes?: boolean }): Look {
  return { ...wearThen(r, kind), cloth: lin(wear.cloth), ...(wear.cloth2 ? { cloth2: lin(wear.cloth2), trim: lin(wear.cloth2) } : {}), stripes: wear.stripes ?? false };
}
const SHIRT: RGB[] = [[0.93, 0.93, 0.92], [0.66, 0.24, 0.22], [0.27, 0.39, 0.58], [0.84, 0.72, 0.38], [0.3, 0.5, 0.36], [0.85, 0.58, 0.62], [0.16, 0.17, 0.2], [0.58, 0.72, 0.84], [0.84, 0.5, 0.28]];
const LEGS: RGB[] = [[0.24, 0.31, 0.45], [0.7, 0.62, 0.48], [0.17, 0.17, 0.19], [0.32, 0.39, 0.53], [0.5, 0.47, 0.42]];
const STRAW: RGB = [0.86, 0.76, 0.55];
export function wearNow(r: Rand, kind: string): Look {
  const guide = kind === 'guide';
  return { cloth: lin(guide ? [0.13, 0.3, 0.52] : pick(r, SHIRT)), cloth2: lin(guide ? [0.72, 0.65, 0.52] : pick(r, LEGS)), skin: lin(weighted(r, SKINS)),
    hair: lin(kind === 'shorts' && r() < 0.7 ? pick(r, GREY) : weighted(r, [...HAIRS, [[0.68, 0.52, 0.32], 2]])), trim: lin(kind === 'shorts' || kind === 'sundress' ? STRAW : pick(r, SHIRT)),
    leather: lin(pick(r, [[0.86, 0.86, 0.84], [0.2, 0.2, 0.22], [0.45, 0.33, 0.24], [0.5, 0.5, 0.52], [0.22, 0.27, 0.38]] as RGB[])) };
}
