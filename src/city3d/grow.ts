// The plants of the 3D city, grown by rule (Look 4), as the look target's are (scripts/data/city3d/lookdev/plants.py):
// a trunk, branches that fork and bend upward, clusters of leaf cards at their ends (squares of leaves, cut out by a
// picture drawn here too) and a dark lumpy mass inside; cypresses, stone pines and shrubs by their own shapes. What grew
// in Pompeii's gardens is from Jashemski's excavations: root cavities cast in plaster, pollen, the paintings of gardens.
import * as THREE from 'three';
import type { DateId } from './seasons';

/** The kinds, numbered as scripts/data/city3d/land.mjs has them. */
export const KINDS = ['fig', 'laurel', 'olive', 'cypress', 'pine', 'plane', 'box', 'myrtle', 'oleander', 'oak', 'reed', 'apple', 'pomegranate', 'rick'] as const;
export type Kind = (typeof KINDS)[number];
/** What is grown in rows and beds (Phase 4, step 2; crops.ts): the first six are numbered as land.mjs has them, the others
 * are strewn round the walker. A bed, an arbour's bay or a patch of stubble is one piece, its rows along z. */
export const ROWED = ['vine', 'pergola', 'cabbage', 'onions', 'salad', 'flowers', 'stubble', 'grass', 'wheat', 'sheaf'] as const;
export type Rowed = (typeof ROWED)[number];
export const isShrub = (k: number) => (k >= 6 && k <= 8) || k === 10;

export type RGB = [number, number, number];
export interface Broad { trunk: number; r: number; levels: number; fork: [number, number]; angle: [number, number]; ratio: [number, number]; length: number; up: number; cards: number; spread: number; leaf: number }
const BROAD: Partial<Record<Kind, Broad>> = {
  // A fig: low, spreading, big leaves.
  fig: { trunk: 1.3, r: 0.18, levels: 3, fork: [2, 3], angle: [25, 50], ratio: [0.6, 0.8], length: 2.2, up: 0.12, cards: 24, spread: 0.42, leaf: 0.6 },
  // A laurel: dense, upright.
  laurel: { trunk: 1, r: 0.18, levels: 3, fork: [2, 4], angle: [15, 35], ratio: [0.65, 0.85], length: 2, up: 0.3, cards: 21, spread: 0.36, leaf: 0.55 },
  // An olive: open, its trunk twisted and short.
  olive: { trunk: 1.2, r: 0.2, levels: 3, fork: [2, 3], angle: [30, 55], ratio: [0.6, 0.8], length: 2, up: 0.1, cards: 26, spread: 0.44, leaf: 0.52 },
  // A plane tree, for shade: tall, on a clear trunk.
  plane: { trunk: 3, r: 0.3, levels: 3, fork: [3, 3], angle: [25, 48], ratio: [0.65, 0.85], length: 3, up: 0.16, cards: 27, spread: 0.62, leaf: 0.78 },
  // An apple, a pear or a plum: small, round, kept low for picking.
  apple: { trunk: 1, r: 0.12, levels: 3, fork: [2, 3], angle: [28, 52], ratio: [0.6, 0.8], length: 1.55, up: 0.14, cards: 19, spread: 0.34, leaf: 0.46 },
  // A pomegranate: many-stemmed, thin and twiggy.
  pomegranate: { trunk: 0.35, r: 0.09, levels: 3, fork: [2, 3], angle: [20, 42], ratio: [0.65, 0.85], length: 1.25, up: 0.2, cards: 17, spread: 0.3, leaf: 0.4 },
  // An evergreen oak: broad and round.
  oak: { trunk: 1.8, r: 0.26, levels: 3, fork: [2, 4], angle: [28, 52], ratio: [0.65, 0.82], length: 2.7, up: 0.12, cards: 23, spread: 0.52, leaf: 0.68 },
};
/** The leaves' two colours (sRGB; each card somewhere between them), the bark's, and which quarter of the picture of
 * leaves they are cut from: broad, narrow, needles, small. */
export interface Look { leaf: [RGB, RGB]; bark: RGB; cut: number; /** the share of the leaves that are there, how large they are, and how much of the dark mass inside */ keep?: number; size?: number; core?: number; /** twigs in place of leaves */ bare?: boolean }
const LOOKS: Record<Kind | Rowed, Look> = {
  fig: { leaf: [[0.2, 0.32, 0.1], [0.33, 0.45, 0.14]], bark: [0.55, 0.52, 0.46], cut: 0 },
  laurel: { leaf: [[0.1, 0.19, 0.07], [0.19, 0.28, 0.1]], bark: [0.36, 0.32, 0.27], cut: 1 },
  olive: { leaf: [[0.24, 0.29, 0.19], [0.36, 0.4, 0.28]], bark: [0.36, 0.32, 0.27], cut: 1 },
  cypress: { leaf: [[0.07, 0.12, 0.05], [0.13, 0.19, 0.08]], bark: [0.3, 0.24, 0.2], cut: 2 },
  pine: { leaf: [[0.12, 0.19, 0.08], [0.21, 0.28, 0.11]], bark: [0.42, 0.3, 0.22], cut: 2 },
  plane: { leaf: [[0.2, 0.3, 0.1], [0.36, 0.42, 0.15]], bark: [0.55, 0.52, 0.42], cut: 0 },
  box: { leaf: [[0.1, 0.19, 0.07], [0.18, 0.28, 0.1]], bark: [0.3, 0.25, 0.2], cut: 3 },
  myrtle: { leaf: [[0.13, 0.22, 0.08], [0.24, 0.33, 0.12]], bark: [0.3, 0.25, 0.2], cut: 1 },
  oleander: { leaf: [[0.16, 0.25, 0.11], [0.27, 0.36, 0.17]], bark: [0.3, 0.25, 0.2], cut: 1 },
  oak: { leaf: [[0.14, 0.21, 0.08], [0.25, 0.31, 0.13]], bark: [0.34, 0.3, 0.25], cut: 3 },
  reed: { leaf: [[0.25, 0.3, 0.12], [0.43, 0.42, 0.2]], bark: [0.5, 0.46, 0.27], cut: 1 },
  // (October: the fruit trees and the vines begin to turn.)
  apple: { leaf: [[0.21, 0.29, 0.1], [0.37, 0.38, 0.14]], bark: [0.38, 0.34, 0.29], cut: 3 },
  pomegranate: { leaf: [[0.25, 0.32, 0.1], [0.47, 0.43, 0.13]], bark: [0.42, 0.37, 0.3], cut: 1 },
  rick: { leaf: [[0.62, 0.53, 0.32], [0.72, 0.63, 0.4]], bark: [0.68, 0.58, 0.36], cut: 1 },
  vine: { leaf: [[0.2, 0.28, 0.08], [0.46, 0.39, 0.12]], bark: [0.33, 0.27, 0.21], cut: 0 },
  pergola: { leaf: [[0.2, 0.29, 0.08], [0.43, 0.39, 0.12]], bark: [0.42, 0.34, 0.25], cut: 0 },
  cabbage: { leaf: [[0.27, 0.37, 0.26], [0.42, 0.5, 0.35]], bark: [0.4, 0.45, 0.3], cut: 0 },
  onions: { leaf: [[0.26, 0.38, 0.16], [0.42, 0.5, 0.24]], bark: [0.5, 0.45, 0.3], cut: 1 },
  salad: { leaf: [[0.33, 0.45, 0.15], [0.5, 0.58, 0.24]], bark: [0.4, 0.45, 0.25], cut: 0 },
  flowers: { leaf: [[0.16, 0.26, 0.1], [0.28, 0.37, 0.14]], bark: [0.3, 0.25, 0.2], cut: 3 },
  stubble: { leaf: [[0.6, 0.51, 0.3], [0.78, 0.69, 0.45]], bark: [0.7, 0.6, 0.38], cut: 1 },
  grass: { leaf: [[0.26, 0.33, 0.12], [0.52, 0.5, 0.26]], bark: [0.4, 0.4, 0.2], cut: 1 },
  wheat: { leaf: [[0.62, 0.5, 0.27], [0.82, 0.69, 0.4]], bark: [0.7, 0.6, 0.38], cut: 1 },
  sheaf: { leaf: [[0.64, 0.53, 0.3], [0.82, 0.7, 0.43]], bark: [0.6, 0.5, 0.3], cut: 1 },
};
/** Bare twigs, for what sheds its leaves. */
const BARE: Partial<Look> = { leaf: [[0.27, 0.23, 0.18], [0.39, 0.34, 0.28]], bare: true };
/** How they look on the other dates of the farming year (seasons.ts), where that is not as in October. */
const YEAR: Partial<Record<DateId, Partial<Record<Kind | Rowed, Partial<Look>>>>> = {
  january: {
    fig: BARE, plane: BARE, apple: BARE, pomegranate: BARE, vine: { keep: 0 }, pergola: { ...BARE, keep: 0.7 },
    reed: { leaf: [[0.42, 0.37, 0.24], [0.58, 0.52, 0.36]] }, flowers: { leaf: [[0.14, 0.22, 0.1], [0.24, 0.31, 0.13]], keep: 0.6 }, grass: { leaf: [[0.22, 0.31, 0.1], [0.4, 0.45, 0.2]] }, wheat: { leaf: [[0.24, 0.38, 0.12], [0.36, 0.5, 0.17]] },
  },
  april: {
    fig: { leaf: [[0.3, 0.44, 0.12], [0.46, 0.58, 0.2]], keep: 0.55, size: 0.7, core: 0.6 }, plane: { leaf: [[0.3, 0.42, 0.13], [0.46, 0.56, 0.2]], keep: 0.7, size: 0.75, core: 0.75 },
    apple: { leaf: [[0.32, 0.44, 0.16], [0.45, 0.55, 0.22]], size: 0.85, core: 0.75 }, pomegranate: { leaf: [[0.42, 0.36, 0.14], [0.5, 0.52, 0.18]], keep: 0.7, size: 0.8, core: 0.7 },
    vine: { leaf: [[0.36, 0.48, 0.14], [0.52, 0.6, 0.22]], keep: 0.45, size: 0.62 }, pergola: { leaf: [[0.36, 0.48, 0.14], [0.52, 0.6, 0.22]], keep: 0.5, size: 0.65 },
    reed: { leaf: [[0.28, 0.38, 0.14], [0.42, 0.46, 0.2]] }, flowers: { leaf: [[0.18, 0.31, 0.1], [0.32, 0.44, 0.15]] }, grass: { leaf: [[0.2, 0.36, 0.09], [0.38, 0.5, 0.17]] }, wheat: { leaf: [[0.17, 0.34, 0.09], [0.31, 0.48, 0.15]] },
    salad: { leaf: [[0.36, 0.5, 0.16], [0.54, 0.63, 0.26]] },
  },
  july: {
    fig: { leaf: [[0.15, 0.28, 0.08], [0.28, 0.4, 0.12]] }, plane: { leaf: [[0.15, 0.27, 0.08], [0.28, 0.38, 0.13]] }, apple: { leaf: [[0.16, 0.28, 0.09], [0.28, 0.38, 0.13]] }, pomegranate: { leaf: [[0.18, 0.3, 0.09], [0.3, 0.42, 0.13]] },
    vine: { leaf: [[0.15, 0.29, 0.07], [0.3, 0.43, 0.12]], size: 1.08 }, pergola: { leaf: [[0.15, 0.29, 0.07], [0.3, 0.43, 0.12]], size: 1.08 },
    reed: { leaf: [[0.2, 0.32, 0.12], [0.34, 0.42, 0.18]] }, grass: { leaf: [[0.48, 0.45, 0.25], [0.7, 0.62, 0.38]] }, onions: { leaf: [[0.4, 0.44, 0.2], [0.58, 0.55, 0.3]] }, stubble: { leaf: [[0.66, 0.56, 0.33], [0.84, 0.74, 0.48]] },
  },
  september: {
    fig: { leaf: [[0.18, 0.3, 0.09], [0.31, 0.42, 0.13]] }, apple: { leaf: [[0.18, 0.28, 0.09], [0.32, 0.38, 0.13]] }, pomegranate: { leaf: [[0.21, 0.31, 0.09], [0.38, 0.42, 0.13]] }, vine: { leaf: [[0.18, 0.29, 0.08], [0.38, 0.42, 0.13]] }, pergola: { leaf: [[0.18, 0.29, 0.08], [0.36, 0.41, 0.13]] },
    grass: { leaf: [[0.41, 0.41, 0.2], [0.62, 0.56, 0.32]] },
  },
};
type Bloom = Partial<Record<Kind | Rowed, { share: number; of: RGB[] }>>;
type Crop = Partial<Record<Kind | Rowed, { n: number; r: number; of: [RGB, RGB] }>>;
const ROSES: RGB[] = [[0.74, 0.2, 0.22], [0.86, 0.76, 0.68], [0.82, 0.42, 0.44]], PINK: RGB[] = [[0.62, 0.3, 0.36]];
/** What is in flower (a share of the leaves' cards), and what bears fruit: how many, how big, in which colours. */
const FLOWERS: Record<DateId, Bloom> = {
  january: {}, april: { apple: { share: 0.6, of: [[0.8, 0.7, 0.7], [0.84, 0.78, 0.76], [0.78, 0.6, 0.63]] }, flowers: { share: 0.4, of: ROSES } }, july: { oleander: { share: 0.34, of: PINK }, pomegranate: { share: 0.07, of: [[0.78, 0.2, 0.08]] }, flowers: { share: 0.24, of: ROSES } },
  september: { oleander: { share: 0.24, of: PINK }, flowers: { share: 0.26, of: ROSES } }, october: { oleander: { share: 0.14, of: PINK }, flowers: { share: 0.3, of: ROSES } },
};
const RIPE: Crop = { apple: { n: 46, r: 0.043, of: [[0.62, 0.2, 0.1], [0.66, 0.56, 0.16]] }, pomegranate: { n: 34, r: 0.052, of: [[0.6, 0.15, 0.08], [0.68, 0.33, 0.14]] } };
const FRUIT: Record<DateId, Crop> = {
  january: {}, april: {}, july: { apple: { n: 40, r: 0.028, of: [[0.36, 0.46, 0.14], [0.5, 0.52, 0.18]] }, fig: { n: 24, r: 0.026, of: [[0.33, 0.42, 0.16], [0.3, 0.24, 0.22]] } },
  september: { ...RIPE, fig: { n: 34, r: 0.03, of: [[0.22, 0.12, 0.19], [0.36, 0.32, 0.18]] } }, october: RIPE,
};

/** Numbers by chance, the same for the same seed (mulberry32). */
function dice(seed: number) {
  let a = seed * 0x9e3779b1;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** The leaves' light over their colours above: those are leaves as they look on a tree, half in each other's shade. */
const LEAFY = 1.6;
const V = THREE.Vector3;
type Vec = THREE.Vector3;
/** Some direction square to one. */
const across = (d: Vec) => (Math.abs(d.y) < 0.9 ? new V(0, 1, 0) : new V(1, 0, 0)).cross(d).normalize();

/** How a plant is grown: whole; simplified, for the middle distance; or whole for its far picture, with more of the dark mass
 * inside, which would show between the leaves close by. */
export type Detail = 'near' | 'mid' | 'picture';
/** A plant: y up, its foot at the origin. */
export interface Plant { geometry: THREE.BufferGeometry; /** The middle of the ball round it (its height) and its radius. */ middle: number; radius: number }

/** What a plant that isn't among the kinds here brings along (lake-plants.ts): its look, what it has in flower and in fruit, whether it is as low
 * as a shrub, whether its crown is broad. */
export interface Own { look: Look; flowers?: { share: number; of: RGB[] }; fruit?: { n: number; r: number; of: [RGB, RGB] }; low?: boolean; broad?: Broad }

export class Grower {
  private pos: number[] = []; private nrm: number[] = []; private uv: number[] = []; private col: number[] = []; private aux: number[] = []; private idx: number[] = [];
  private cards: { c: Vec; size: number; n: Vec }[] = [];
  readonly r: () => number;
  readonly near: boolean;
  readonly look: Look;
  private readonly own: Own;
  constructor(kind: Kind | Rowed | Own, seed: number, readonly detail: Detail, date: DateId) {
    this.r = dice(seed); this.near = detail !== 'mid';
    this.own = typeof kind === 'object' ? kind : { look: { ...LOOKS[kind], ...YEAR[date]?.[kind] }, flowers: FLOWERS[date][kind], fruit: FRUIT[date][kind], low: isShrub(KINDS.indexOf(kind as Kind)), broad: BROAD[kind as Kind] };
    this.look = this.own.look;
  }
  between = (a: number, b: number) => a + (b - a) * this.r();
  /** (No further than two and a bit, or a tuft of leaves hangs in the air by itself.) */
  gauss = () => Math.max(-2.1, Math.min(2.1, Math.sqrt(-2 * Math.log(1 - this.r())) * Math.cos(2 * Math.PI * this.r())));

  /** A corner: aux is what it is (0 bark, 0.5 the mass inside the crown, 1 leaves), how open to the sky (0 to 1) and how much it sways. Colours are kept as
   * square roots of light, three times it, so that dark leaves have steps enough. */
  private vert(p: Vec, n: Vec, u: number, v: number, c: RGB, what: number, open: number, sway: number) {
    this.pos.push(p.x, p.y, p.z); this.nrm.push(n.x, n.y, n.z); this.uv.push(u, v);
    this.col.push(...c.map((x) => Math.round(255 * Math.sqrt(Math.min(1, 3 * (what ? (this.own.low ? 1.2 : LEAFY) : 1) * Math.pow(x, 2.2))))));
    this.aux.push(Math.round(what * 255), Math.round(open * 255), Math.round(sway * 255), 0);
    return this.pos.length / 3 - 1;
  }

  /** A tapered limb from p0 along d, bending upward a little at each part of it. */
  limb(p0: Vec, d0: Vec, length: number, r0: number, r1: number, segs: number, up: number, drawn = true) {
    const pts = [p0.clone()], d = d0.clone().normalize(), sides = this.near ? 6 : 4, step = length / segs, { bark } = this.look;
    for (let i = 0; i < segs; i++) {
      d.add(new V(this.between(-0.15, 0.15), up, this.between(-0.15, 0.15))).normalize();
      pts.push(pts[i].clone().addScaledVector(d, step));
    }
    if (drawn) {
      let was: number[] = [];
      for (let i = 0; i <= segs; i++) {
        if (!this.near && i > 0 && i < segs) continue;
        const r = r0 + ((r1 - r0) * i) / segs, a = pts[Math.min(i + 1, segs)].clone().sub(pts[Math.max(i - 1, 0)]).normalize(), u = across(a), v = a.clone().cross(u);
        const ring = Array.from({ length: sides }, (_, k) => {
          const n = u.clone().multiplyScalar(Math.cos((k * 2 * Math.PI) / sides)).addScaledVector(v, Math.sin((k * 2 * Math.PI) / sides));
          return this.vert(pts[i].clone().addScaledVector(n, r), n, 0, 0, bark.map((x) => x * (0.72 + 0.4 * this.r())) as RGB, 0, 0.75, 0);
        });
        if (was.length) for (let k = 0; k < sides; k++) { const l = (k + 1) % sides; this.idx.push(was[k], was[l], ring[l], was[k], ring[l], ring[k]); }
        was = ring;
      }
    }
    return { pts, end: d };
  }

  card(c: Vec, size: number, n?: Vec) {
    this.cards.push({ c: c.clone(), size, n: n ?? new V(this.between(-1, 1), this.between(-0.3, 1), this.between(-1, 1)).normalize() });
  }

  branch(p0: Vec, d: Vec, length: number, r0: number, level: number, k: Broad) {
    const { pts, end } = this.limb(p0, d, length, r0, r0 * 0.6, 3, k.up, this.near || level < 3);
    const along = (t: number) => pts[0].clone().lerp(pts[pts.length - 1], t);
    if (level >= k.levels) {
      // Leaves: a cluster round the tip and along the outer part of the twig.
      for (let i = 0; i < k.cards; i++) this.card(along(this.between(0.4, 1)).add(new V(this.gauss(), this.gauss(), this.gauss()).multiplyScalar(k.spread)), k.leaf * this.between(0.75, 1.25));
      return;
    }
    const n = k.fork[0] + Math.floor(this.r() * (k.fork[1] - k.fork[0] + 1));
    for (let i = 0; i < n; i++) {
      const q = along(i ? this.between(0.45, 1) : 1), axis = across(end).applyAxisAngle(end, this.between(0, 6.28));
      const nd = end.clone().applyAxisAngle(axis, THREE.MathUtils.degToRad(this.between(...k.angle)));
      this.branch(q, nd, length * this.between(...k.ratio), r0 * 0.62, level + 1, k);
    }
  }

  /** A skin through rings of points, one above the other (a rick's). */
  shell(rings: Vec[][]) {
    const n = rings[0].length;
    let was: number[] = [];
    rings.forEach((ring, j) => {
      const now = Array.from({ length: n + 1 }, (_, i) => { const p = ring[i % n], a = rings[Math.max(0, j - 1)][i % n], b = rings[Math.min(rings.length - 1, j + 1)][i % n], up = b.clone().sub(a).normalize(), out = new V(p.x, 0, p.z).normalize(), nrm = out.addScaledVector(up, -out.dot(up)).normalize(); return this.vert(p, nrm, 0, 0, this.look.bark.map((x) => x * (0.78 + 0.28 * this.r())) as RGB, 0, 0.6 + 0.35 * Math.min(1, p.y / 1.4), 0); });
      if (was.length) for (let i = 0; i < n; i++) this.idx.push(was[i], now[i + 1], was[i + 1], was[i], now[i], now[i + 1]);
      was = now;
    });
  }

  /** A narrow leaf or a cane: a strip from `p` along `d`, bending down by `droop` of its length, widest near its foot. */
  blade(p: Vec, d: Vec, long: number, wide: number, droop: number, c: RGB, sway: number) {
    const side = across(d).applyAxisAngle(d, this.between(0, 6.28)), face = d.clone().cross(side).normalize(), n = (face.y < 0 ? face.negate() : face).add(new V(0, 0.6, 0)).normalize(), parts = this.near ? 3 : 2;
    let was: [number, number] | null = null;
    for (let i = 0; i <= parts; i++) {
      const t = i / parts, q = p.clone().addScaledVector(d, long * t).add(new V(0, -droop * long * t * t, 0)), w = (wide / 2) * (i === parts ? 0.12 : 1 - 0.35 * t), shade = c.map((x) => x * (0.82 + 0.25 * t)) as RGB, open = 0.55 + 0.45 * Math.min(1, q.y / 1.6);
      const now: [number, number] = [this.vert(q.clone().addScaledVector(side, -w), n, 0, 0, shade, 0, open, sway * Math.min(1, q.y / 2)), this.vert(q.clone().addScaledVector(side, w), n, 0, 0, shade, 0, open, sway * Math.min(1, q.y / 2))];
      if (was) this.idx.push(was[0], was[1], now[1], was[0], now[1], now[0]);
      was = now;
    }
  }

  /** A straight pole; from further off, a flat strip that faces two ways. */
  pole(a: Vec, b: Vec, r: number, c: RGB) {
    const d = b.clone().sub(a).normalize(), u = across(d), v = d.clone().cross(u), sides = this.near ? 4 : 2;
    const ring = (p: Vec) => Array.from({ length: sides }, (_, k) => { const n = u.clone().multiplyScalar(Math.cos((k * 2 * Math.PI) / sides + 0.6)).addScaledVector(v, Math.sin((k * 2 * Math.PI) / sides + 0.6)); return this.vert(p.clone().addScaledVector(n, this.near ? r : r * 1.3), n, 0, 0, c.map((x) => x * (0.8 + 0.3 * this.r())) as RGB, 0, 0.8, 0); });
    const p = ring(a), q = ring(b);
    for (let k = 0; k < (this.near ? sides : 1); k++) { const l = (k + 1) % sides; this.idx.push(p[k], p[l], q[l], p[k], q[l], q[k]); }
  }
  /** One stalk: a thin upright triangle, lit as the ground it stands on, dark at its foot among the others. */
  stalk(p: Vec, tip: Vec, wide: number, c: RGB, sway: number) {
    const f = this.between(0, 6.28), s = new V(Math.cos(f) * wide, 0, Math.sin(f) * wide), up = new V(0.25 * Math.cos(f + 1.57), 1, 0.25 * Math.sin(f + 1.57)).normalize(), dark = c.map((x) => x * 0.6) as RGB;
    this.idx.push(this.vert(p.clone().sub(s), up, 0, 0, dark, 0, 0.6, 0), this.vert(p.clone().add(s), up, 0, 0, dark, 0, 0.6, 0), this.vert(tip, up, 0, 0, c, 0, 1, sway));
  }
  /** A small ball: an apple, the heart of a cabbage. */
  ball(p: Vec, r: number, c: RGB, open = 0.85, detail = 0) {
    const g = new THREE.IcosahedronGeometry(1, detail), at = g.getAttribute('position');
    for (let i = 0; i < at.count; i += 3) this.idx.push(...[0, 1, 2].map((e) => { const n = new V().fromBufferAttribute(at, i + e); return this.vert(p.clone().addScaledVector(n, r), n, 0, 0, c.map((x) => x * (0.82 + 0.2 * n.y)) as RGB, 0, open, 0); }));
    g.dispose();
  }
  /** A broad stiff leaf (an agave's) through places with half its width there, hollow along its middle; `side`: across it. */
  leafBlade(along: (readonly [Vec, number])[], side: Vec, c: RGB) {
    let was: number[] | null = null;
    const d = along[along.length - 1][0].clone().sub(along[0][0]).normalize(), up = side.clone().cross(d).normalize();
    if (up.y < 0) up.negate();
    along.forEach(([p, w], i) => {
      const k = i / (along.length - 1), open = 0.45 + 0.5 * k, edge = c.map((x) => x * (0.92 + 0.2 * k)) as RGB, row = [-1, 0, 1].map((e) => this.vert(p.clone().addScaledVector(side, e * w).addScaledVector(up, e ? 0.3 * w : 0), up.clone().addScaledVector(side, -0.55 * e).normalize(), 0, 0, e ? edge : c, 0, open, 0));
      if (was) for (const e of [0, 1]) this.idx.push(was[e], was[e + 1], row[e + 1], was[e], row[e + 1], row[e]);
      was = row;
    });
  }
  /** A flat pad (a prickly pear's), its foot at `p`, upward along `d`, facing `n`. */
  pad(p: Vec, d: Vec, n: Vec, r: number, c: RGB) {
    const side = d.clone().cross(n).normalize(), mid = p.clone().addScaledVector(d, r), sides = this.near ? 10 : 6, t = 0.13 * r;
    for (const f of [1, -1]) {
      const out = n.clone().multiplyScalar(f), heart = this.vert(mid.clone().addScaledVector(out, t), out, 0, 0, c, 0, 0.9, 0), ring = Array.from({ length: sides }, (_, k) => { const a = (k / sides) * 6.283, e = side.clone().multiplyScalar(Math.cos(a) * 0.72).addScaledVector(d, Math.sin(a)); return this.vert(mid.clone().addScaledVector(e, r), e.clone().multiplyScalar(0.6).add(out).normalize(), 0, 0, c.map((x) => x * 0.82) as RGB, 0, 0.8, 0); });
      for (let k = 0; k < sides; k++) { const l = (k + 1) % sides; if (f > 0) this.idx.push(heart, ring[k], ring[l]); else this.idx.push(heart, ring[l], ring[k]); }
    }
    return mid.addScaledVector(d, r * 0.9);
  }
  /** Any colour between the two its leaves have. */
  tone = (k = this.r(), up = 1) => this.look.leaf[0].map((x, i) => (x + (this.look.leaf[1][i] - x) * k) * up) as RGB;

  /** The leaves set out, and the dark mass inside them: from afar a crown of cut-out cards alone is mostly holes. The
   * leaves' directions are the crown's own there, so that it is lit as one round thing. */
  done(core: number): Plant {
    const { leaf, cut, keep = 1, size: large = 1, core: inside = 1, bare } = this.look;
    if (!this.cards.length || !keep) return this.made(0);
    if (bare) {
      // Where its leaves would be, the twigs they hung on, growing outward; from further off fewer, longer and thicker.
      const mid = this.cards.reduce((a, c) => a.add(c.c), new V()).divideScalar(this.cards.length), wide = this.detail === 'near' ? 0.0055 : this.detail === 'mid' ? 0.017 : 0.011, every = this.near ? 1 : 4;
      this.cards.forEach(({ c, size, n }, i) => {
        if (i % every || (keep < 1 && this.r() > keep)) return;
        const d = c.clone().sub(mid).normalize().multiplyScalar(0.9).addScaledVector(n, 0.55).add(new V(0, 0.45, 0)).normalize(), h = size * (this.near ? 0.62 : 0.95), foot = c.clone().addScaledVector(d, -h);
        this.stalk(foot, c.clone().addScaledVector(d, h), wide, this.tone(undefined, 1.25), 0.3);
        if (this.near) this.stalk(c.clone().addScaledVector(d, -h * 0.3), c.clone().addScaledVector(d, h * 0.45).addScaledVector(n, h * 0.6), wide * 0.75, this.tone(undefined, 1.3), 0.3);
      });
      return this.made(Math.max(...this.cards.map((c) => c.c.y)));
    }
    core *= (this.detail === 'near' ? 0.66 : this.detail === 'mid' ? 0.74 : 0.95) * inside;
    const q = (f: (c: Vec) => number, t: number) => { const s = this.cards.map((c) => f(c.c)).sort((a, b) => a - b); return s[Math.floor(t * (s.length - 1))]; };
    const lo = new V(q((c) => c.x, 0.04), q((c) => c.y, 0.04), q((c) => c.z, 0.04)), hi = new V(q((c) => c.x, 0.96), q((c) => c.y, 0.96), q((c) => c.z, 0.96));
    const mid = lo.clone().add(hi).multiplyScalar(0.5), half = hi.clone().sub(lo).multiplyScalar(0.5);
    const tall = Math.max(hi.y, 0.1), { flowers, fruit } = this.own;
    // In the middle distance a few big cards stand for many.
    const every = this.near ? 1 : 5, grown = this.near ? 1 : Math.sqrt(every) * 0.8;
    this.cards.forEach(({ c, size, n }, i) => {
      if (i % every || (keep < 1 && this.r() > keep)) return;
      const from = c.clone().sub(mid).divide(half), out = from.clone().divide(half).normalize(), deep = Math.min(1, from.length());
      const lit = out.clone().multiplyScalar(0.8).addScaledVector(n.dot(out) < 0 ? n.clone().negate() : n, 0.35).normalize();
      const u = across(n).applyAxisAngle(n, this.between(0, 6.28)), v = n.clone().cross(u), h = (size * grown * large) / 2, t = this.r();
      const open = (0.5 + 0.5 * THREE.MathUtils.smoothstep(deep, 0.35, 1.05)) * (0.78 + 0.22 * THREE.MathUtils.clamp(0.5 + 0.7 * from.y, 0, 1));
      const base = flowers && this.r() < flowers.share ? flowers.of[Math.floor(this.r() * flowers.of.length)] : (leaf[0].map((x, k) => x + (leaf[1][k] - x) * t) as RGB), sway = Math.min(1, Math.max(0, c.y / 12) + 0.12 * deep);
      const at = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => this.vert(c.clone().addScaledVector(u, a * h).addScaledVector(v, b * h), lit,
        ((cut % 2) + 0.5 + a * 0.492) / 2, (Math.floor(cut / 2) + 0.5 + b * 0.492) / 2, base, 1, open, sway));
      this.idx.push(at[0], at[1], at[2], at[0], at[2], at[3]);
    });
    // The fruit, on the outside of the crown, most of it low; from further off, fewer and bigger.
    if (fruit) for (let i = 0; i < (this.near ? fruit.n : 7); i++) {
      const a = this.between(0, 6.28), y = this.between(-0.75, 0.55), s = Math.sqrt(1 - y * y) * this.between(0.84, 1.04), k = this.r();
      this.ball(new V(mid.x + Math.cos(a) * s * half.x, mid.y + y * half.y, mid.z + Math.sin(a) * s * half.z), fruit.r * (this.near ? 1 : 2), fruit.of[0].map((x, e) => x + (fruit.of[1][e] - x) * k) as RGB);
    }
    // (None in a vine or a rose: one sees through them.)
    if (!core) return this.made(tall);
    // The mass inside: every face of it a scrap of the same leaves, or it shows as a smooth ball.
    const ball = new THREE.IcosahedronGeometry(1, this.near ? 2 : 1), p = ball.getAttribute('position'), k0 = this.r() * 6;
    // (Under a broad crown it would show from below, so there it is flatter.)
    const flat = new V(1, !this.own.broad || this.detail === 'picture' ? 1 : this.near ? 0.6 : 0.7, 1);
    for (let f = 0; f < p.count; f += 3) {
      const turn = this.r() * 6.28, cu = ((cut % 2) + 0.5) / 2, cv = (Math.floor(cut / 2) + 0.5) / 2, shade = 0.5 + 0.4 * this.r();
      for (let e = 0; e < 3; e++) {
        const d = new V().fromBufferAttribute(p, f + e), lump = 1 + 0.2 * Math.sin(3.1 * d.x + k0) * Math.sin(2.7 * d.y + 1.3) + 0.16 * Math.sin(6.3 * d.z + k0) * Math.sin(5.1 * d.x);
        this.idx.push(this.vert(d.clone().multiply(half).multiplyScalar(core * lump).multiply(flat).add(mid), d.clone().divide(half).normalize(), cu + 0.2 * Math.cos(turn + e * 2.094), cv + 0.2 * Math.sin(turn + e * 2.094),
          leaf[0].map((x, k) => x + (leaf[1][k] - x) * shade * 0.6) as RGB, 0.5, 0.5 + 0.2 * THREE.MathUtils.clamp(0.5 + 0.5 * d.y, 0, 1), 0));
      }
    }
    ball.dispose();
    return this.made(tall);
  }

  /** The plant as it is: `tall`, how high it stands at least. */
  private made(tall: number): Plant {
    const g = new THREE.BufferGeometry(), n = this.pos.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    // The rest in one block, four bytes each: the direction, the colour with what it is, the way open and the sway.
    const b = new Uint8Array(n * 12), s = new Int8Array(b.buffer);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { s[i * 12 + k] = Math.round(this.nrm[i * 3 + k] * 127); b[i * 12 + 4 + k] = this.col[i * 3 + k]; }
      b[i * 12 + 7] = this.aux[i * 4]; b[i * 12 + 8] = Math.round(this.uv[i * 2] * 255); b[i * 12 + 9] = Math.round(this.uv[i * 2 + 1] * 255); b[i * 12 + 10] = this.aux[i * 4 + 1]; b[i * 12 + 11] = this.aux[i * 4 + 2];
    }
    const signed = new THREE.InterleavedBuffer(s, 12), plain = new THREE.InterleavedBuffer(b, 12);
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(signed, 4, 0, true));
    g.setAttribute('tint', new THREE.InterleavedBufferAttribute(plain, 4, 4, true));
    g.setAttribute('leaf', new THREE.InterleavedBufferAttribute(plain, 4, 8, true));
    g.setIndex(n > 65535 ? this.idx : new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    // The ball round it all, on the trunk's line, for its picture.
    let top = 0, wide = 0;
    for (let i = 0; i < n; i++) { top = Math.max(top, this.pos[i * 3 + 1]); wide = Math.max(wide, Math.hypot(this.pos[i * 3], this.pos[i * 3 + 2])); }
    const middle = top / 2;
    let radius = 0;
    for (let i = 0; i < n; i++) radius = Math.max(radius, Math.hypot(this.pos[i * 3], this.pos[i * 3 + 1] - middle, this.pos[i * 3 + 2]));
    return { geometry: g, middle, radius: Math.max(radius, tall / 2) };
  }
}

/** A tree of trunk, forks and clusters of leaves. */
export function broad(g: Grower, k: Broad, core: number): Plant {
  const { pts } = g.limb(new V(), new V(g.between(-0.1, 0.1), 1, g.between(-0.1, 0.1)), k.trunk, k.r, k.r * 0.8, 3, 0.3);
  const n = 3 + Math.floor(g.r() * 2);
  for (let i = 0; i < n; i++) { const a = (i * 2 * Math.PI) / n + g.r() * 0.7; g.branch(pts[3], new V(Math.cos(a), 1.2, Math.sin(a)).normalize(), k.length, k.r * 0.7, 1, k); }
  return g.done(core);
}
/** One of the kinds, whole (`near`) or simplified: the same plant both ways. */
export function grow(kind: Kind, detail: Detail, date: DateId = 'october', seed = 7): Plant {
  const g = new Grower(kind, seed + KINDS.indexOf(kind) * 13, detail, date), O = new V(), up = new V(0, 1, 0), k = BROAD[kind];
  if (k) return broad(g, k, kind === 'olive' ? 0.62 : 0.72);
  if (kind === 'cypress') {
    // As build-city.mjs has them, 8.5 m.
    const H = 8.5, R = H * 0.09;
    g.limb(O, up, H * 0.95, 0.19, 0.03, 5, 0);
    for (let i = 0; i < 760; i++) {
      const y = g.between(0.4, H), t = y / H, r = R * Math.pow(1 - t, 0.7) * (1 + 0.6 * Math.sin(t * Math.PI)) * Math.sqrt(g.r()), a = g.between(0, 6.28);
      g.card(new V(Math.cos(a) * r, y, Math.sin(a) * r), 0.55 * g.between(0.7, 1.2));
    }
    return g.done(0.8);
  }
  if (kind === 'pine') {
    // A stone pine: an umbrella on a tall trunk.
    const H = 10, R = 4.1, { pts } = g.limb(O, new V(0.1, 1, -0.08), H * 0.72, 0.24, 0.13, 5, 0.02), top = pts[5];
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + g.r() * 0.4; g.limb(top, new V(Math.cos(a), 0.5, Math.sin(a)), R * 0.8, 0.09, 0.03, 3, 0.05); }
    for (let i = 0; i < 900; i++) {
      const a = g.between(0, 6.28), r = R * Math.sqrt(g.r()), y = top.y + 0.8 + 1.7 * Math.sqrt(1 - (r / R) ** 2) * g.between(0.45, 1);
      g.card(new V(top.x + Math.cos(a) * r, y, top.z + Math.sin(a) * r), 0.9 * g.between(0.7, 1.2), new V(g.between(-0.5, 0.5), 1, g.between(-0.5, 0.5)).normalize());
    }
    return g.done(0.8);
  }
  if (kind === 'reed') {
    // Reeds, a stand of them some 1.6 m across: canes, their long leaves, a plume on top (Phase 4: the marshes).
    const [lo, hi] = g.look.leaf, thick = g.near ? 1 : 2, tone = (k: number, up = 1) => lo.map((x, i) => (x + (hi[i] - x) * k) * 1.7 * up) as RGB;
    for (let i = 0; i < (g.near ? 44 : 20); i++) {
      const a = g.between(0, 6.28), r = 0.85 * Math.sqrt(g.r()), H = g.between(1.5, 2.6), foot = new V(Math.cos(a) * r, 0, Math.sin(a) * r), d = new V(Math.cos(a) * 0.1 * r + g.between(-0.08, 0.08), 1, Math.sin(a) * 0.1 * r + g.between(-0.08, 0.08)).normalize(), dry = g.r();
      g.blade(foot, d, H, 0.018 * thick, 0, tone(0.4 + 0.6 * dry), 0.7);
      for (let k = 0; k < (g.near ? 6 : 4); k++) {
        const t = 0.18 + 0.72 * ((k + g.r()) / 6), f = g.between(0, 6.28);
        g.blade(foot.clone().addScaledVector(d, H * t), new V(Math.cos(f) * 0.62, 1, Math.sin(f) * 0.62).normalize(), g.between(0.45, 0.8), 0.034 * thick, g.between(0.15, 0.5), tone(g.r() * 0.6 + 0.4 * dry), 0.9);
      }
      // The plume, brown and a little to one side.
      if (g.r() < 0.6) for (let k = 0; k < 3; k++) g.blade(foot.clone().addScaledVector(d, H * 0.97), new V(d.x * 3 + g.between(-0.12, 0.2), 1, d.z * 3 + g.between(-0.12, 0.2)).normalize(), g.between(0.24, 0.36), 0.05 * thick, 0.25, [0.5, 0.42, 0.31], 1);
    }
    return g.done(0);
  }
  if (kind === 'rick') {
    // A rick of straw, piled round a pole, its top drawn in to shed the rain.
    // (Used up by spring: until the next threshing only its foot is left.)
    const spent = date === 'april' || date === 'july', sides = g.near ? 14 : 8, PROFILE = spent ? [[1.3, 0], [1.25, 0.14], [0.9, 0.3], [0.3, 0.42], [0.05, 0.45]] : [[1.5, 0], [1.78, 0.5], [1.82, 1.2], [1.5, 1.9], [0.8, 2.6], [0.12, 3.1]], seam = PROFILE.map(([r, y]) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * 6.283, w = r * (1 + 0.05 * Math.sin(a * 3 + y * 2)); return new V(Math.cos(a) * w, y, Math.sin(a) * w); }));
    g.shell(seam);
    for (let i = 0; i < (g.near ? 420 : 60); i++) {
      const t = g.r() * (PROFILE.length - 1.01), j = Math.floor(t), r = PROFILE[j][0] + (PROFILE[j + 1][0] - PROFILE[j][0]) * (t - j), y = PROFILE[j][1] + (PROFILE[j + 1][1] - PROFILE[j][1]) * (t - j), a = g.between(0, 6.28), foot = new V(Math.cos(a) * r, y + 0.1, Math.sin(a) * r);
      g.stalk(foot, foot.clone().add(new V(Math.cos(a) * g.between(0.05, 0.14) + g.between(-0.12, 0.12), -g.between(0.1, 0.34), Math.sin(a) * g.between(0.05, 0.14) + g.between(-0.12, 0.12))), g.near ? 0.014 : 0.04, g.tone(g.r(), 1.1), 0);
    }
    g.pole(new V(0, spent ? 0.3 : 2.9, 0), new V(0.04, spent ? 2.9 : 3.7, 0), 0.045, [0.36, 0.3, 0.23]);
    return g.done(0);
  }
  // The shrubs: box, clipped round; myrtle, looser; oleander, taller, in flower here and there.
  const R = kind === 'box' ? 0.55 : 0.62, tall = kind === 'oleander' ? 1.7 : kind === 'myrtle' ? 1.25 : 1.05;
  for (let i = 0; i < 150; i++) {
    const v = new V(g.gauss(), g.gauss(), g.gauss()).normalize().multiplyScalar(R * Math.pow(g.r(), kind === 'box' ? 0.18 : 0.35));
    g.card(new V(v.x, Math.abs(v.y) * tall + 0.05, v.z), (kind === 'box' ? 0.28 : 0.36) * g.between(0.7, 1.2));
  }
  return g.done(kind === 'box' ? 0.82 : 0.66);
}

/** The spring flowers in the grass: poppies, daisies, marigolds. */
const MEADOW: RGB[] = [[0.76, 0.16, 0.09], [0.86, 0.85, 0.76], [0.84, 0.68, 0.14]];
/** One of what is grown in rows (ROWED), whole or simplified. */
export function growRow(kind: Rowed, detail: 'near' | 'mid', date: DateId = 'october', seed = 3): Plant {
  const g = new Grower(kind, seed + ROWED.indexOf(kind) * 17, detail, date), near = g.near, STAKE: RGB = [0.44, 0.38, 0.3];
  const soft = (r: number) => new V(g.gauss() * r, g.gauss() * r, g.gauss() * r);
  if (kind === 'vine') {
    // A vine tied to its stake: a crooked trunk to the knee, its canes led up and let hang.
    g.pole(new V(0.05, 0, 0), new V(0.07, 1.72, 0.03), 0.021, STAKE);
    const { pts } = g.limb(new V(-0.03, 0, 0), new V(0.12, 1, 0.1), 0.62, 0.036, 0.024, near ? 3 : 1, 0.15), top = pts[pts.length - 1];
    if (date === 'january') {
      // Pruned: a few canes of last year's, cut short and tied up.
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + g.between(-0.4, 0.4); g.blade(top, new V(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize(), i ? g.between(0.14, 0.24) : 0.75, near ? 0.018 : 0.034, i ? 0 : 0.06, [0.36, 0.27, 0.2], 0.1); }
      return g.done(0);
    }
    if (date === 'september') {
      // The bunches, hanging low among the leaves: each a few dark balls, narrowing downward.
      for (let i = 0; i < (near ? 8 : 4); i++) {
        const a = i * 2.4 + g.r(), c = new V(0.05 + Math.cos(a) * 0.15, g.between(0.55, 0.98), Math.sin(a) * 0.19), k = g.r(), ink: RGB = [0.17 + 0.09 * k, 0.09 + 0.04 * k, 0.2 + 0.05 * k];
        if (near) for (const [y, r, o, e] of [[0.015, 0.035, 0.028, 0.012], [0.01, 0.034, -0.026, -0.016], [-0.035, 0.034, 0.012, -0.022], [-0.045, 0.031, -0.014, 0.02], [-0.09, 0.026, 0.004, 0], [-0.13, 0.018, 0, 0.004]] as const) g.ball(c.clone().add(new V(o, y, e)), r, ink); else g.ball(c, 0.07, ink);
      }
    }
    if (near) for (let i = 0; i < 4; i++) { const a = i * 1.57 + g.between(-0.4, 0.4); g.blade(top, new V(Math.cos(a) * 0.32, 1, Math.sin(a) * 0.32).normalize(), g.between(0.7, 1.05), 0.016, 0.22, [0.4, 0.3, 0.2], 0.4); }
    for (let i = 0; i < 34; i++) { const y = 0.5 + 1.2 * g.r() ** 0.85, w = 0.17 + 0.1 * Math.sin((y - 0.4) * 2.4); g.card(new V(0.05 + g.gauss() * w, y, g.gauss() * w * 1.25), g.between(0.24, 0.42)); }
    return g.done(0);
  }
  if (kind === 'pergola') {
    // A bay of an arbour, 2.4 m long and 2.2 m wide: two posts and the bar across them, poles on to the next bay, vines over all.
    const H = 2.12, W = 1.1, L = 1.2;
    for (const s of [-1, 1]) {
      g.pole(new V(s * W, 0, -L), new V(s * W, H + 0.08, -L), 0.055, STAKE);
      g.limb(new V(s * (W + 0.1), 0, -L + 0.12), new V(-s * 0.03, 1, 0), H, 0.04, 0.022, near ? 3 : 1, 0.05);
    }
    g.pole(new V(-W - 0.15, H, -L), new V(W + 0.15, H, -L), 0.045, STAKE);
    for (const x of near ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1]) g.pole(new V(x * W, H + 0.08, -L - 0.08), new V(x * W, H + 0.08, L + 0.08), 0.028, STAKE);
    for (let i = 0; i < 170; i++) {
      const side = g.r() < 0.16, x = side ? (g.r() < 0.5 ? -1 : 1) * (W + 0.05) : g.between(-W - 0.15, W + 0.15);
      g.card(new V(x, side ? H - g.between(0, 0.55) : H + 0.12 + 0.1 * g.gauss(), g.between(-L, L)), g.between(0.3, 0.52), side ? undefined : new V(g.between(-0.45, 0.45), 1, g.between(-0.45, 0.45)).normalize());
    }
    return g.done(0);
  }
  if (kind === 'cabbage') {
    // Loose-leaved and tall: heads as tight as a ball came long after. Pliny has Pompeii's as the tall, tender kind.
    for (const x of [-0.29, 0.29]) for (let i = 0; i < 4; i++) {
      const c = new V(x + g.between(-0.04, 0.04), 0, -0.9 + i * 0.6 + g.between(-0.05, 0.05)), s = g.between(0.8, 1.15), n = near ? 15 : 4;
      if (near) g.pole(c, new V(c.x, 0.3 * s, c.z), 0.018, g.tone(0.8, 0.9));
      for (let k = 0; k < n; k++) {
        // From the big drooping leaves at the foot to the small upright ones of the heart.
        const t = k / (n - 1), a = k * 2.4 + g.between(-0.3, 0.3), up = 0.25 + 2.1 * t * t;
        g.blade(new V(c.x, (0.08 + 0.24 * t) * s, c.z), new V(Math.cos(a), up, Math.sin(a)).normalize(), (0.34 - 0.13 * t) * s * (near ? 1 : 1.15), (0.17 - 0.05 * t) * s * (near ? 1 : 1.8), 0.42 - 0.25 * t, g.tone(0.15 + 0.7 * t + g.between(-0.12, 0.12)), 0.3);
      }
    }
    return g.done(0);
  }
  if (kind === 'onions') {
    for (const x of [-0.36, 0, 0.36]) for (let i = 0; i < (near ? 11 : 4); i++) {
      const c = new V(x + g.between(-0.03, 0.03), 0, -1.1 + i * (near ? 0.22 : 0.62) + g.between(-0.03, 0.03));
      for (let k = 0; k < (near ? 4 : 2); k++) { const a = g.between(0, 6.28); g.blade(c, new V(Math.cos(a) * 0.32, 1, Math.sin(a) * 0.32).normalize(), g.between(0.24, 0.42), near ? 0.016 : 0.07, 0.18, g.tone(), 0.8); }
    }
    return g.done(0);
  }
  if (kind === 'salad') {
    for (const x of [-0.36, 0, 0.36]) for (let i = 0; i < 6; i++) {
      const c = new V(x + g.between(-0.03, 0.03), 0, -1 + i * 0.4 + g.between(-0.04, 0.04)), s = g.between(0.75, 1.2), red = g.r() < 0.2;
      for (let k = 0; k < (near ? 8 : 2); k++) { const a = k * 2.4 + g.r(), t = g.tone(0.12 * k); g.blade(new V(c.x, 0.01, c.z), new V(Math.cos(a), 0.4 + 0.12 * k, Math.sin(a)).normalize(), (near ? 0.17 : 0.2) * s, (near ? 0.11 : 0.24) * s, 0.25, red ? [t[0] * 1.05, t[1] * 0.62, t[2] * 0.8] : t, 0.15); }
    }
    return g.done(0);
  }
  if (kind === 'flowers') {
    // Roses, and lilies' and irises' leaves between them.
    for (let i = 0; i < 4; i++) { const c = new V(g.between(-0.2, 0.2), 0.34, -0.9 + i * 0.6); for (let k = 0; k < 13; k++) g.card(c.clone().add(soft(0.15)), g.between(0.2, 0.34)); }
    if (near) for (let i = 0; i < 14; i++) { const c = new V((g.r() < 0.5 ? -1 : 1) * g.between(0.3, 0.45), 0, g.between(-1.1, 1.1)); for (let k = 0; k < 4; k++) { const a = g.between(0, 6.28); g.blade(c, new V(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize(), g.between(0.25, 0.45), 0.026, 0.2, g.tone(0.6), 0.5); } }
    return g.done(0);
  }
  if (kind === 'wheat') {
    // Three metres square of corn, sown broadcast: green tufts in January, knee-high in April, and in July ripe and as tall as a
    // child, for the old kinds had long straw.
    const h = date === 'january' ? 0.13 : date === 'april' ? 0.58 : 1.12, n = near ? (date === 'january' ? 420 : date === 'april' ? 760 : 820) : 120, wide = near ? 1 : 5.5;
    for (let i = 0; i < n; i++) {
      const foot = new V(g.between(-1.55, 1.55), 0, g.between(-1.55, 1.55)), tall = h * g.between(0.82, 1.14), a = g.between(0, 6.28), lean = 0.09 * h + 0.03, tip = foot.clone().add(new V(Math.cos(a) * lean, tall, Math.sin(a) * lean)), c = g.tone(undefined, 1.05);
      if (date !== 'july') { for (let k = 0; k < (near ? 2 : 1); k++) g.stalk(foot, foot.clone().add(new V(Math.cos(a + k * 2.6) * lean * (1 + k), tall * (1 - 0.25 * k), Math.sin(a + k * 2.6) * lean * (1 + k))), 0.0085 * wide, c, 0.6); continue; }
      g.stalk(foot, tip, 0.0055 * wide, c, 0.7);
      // The ear, bending over with its beard.
      const e = tip.clone().addScaledVector(new V(Math.cos(a), -0.35, Math.sin(a)), 0.075);
      g.stalk(tip.clone().add(new V(0, -0.05, 0)), e.add(new V(0, 0.07, 0)), 0.013 * wide, g.tone(0.55 + 0.45 * g.r(), 1.12), 0.8);
    }
    return g.done(0);
  }
  if (kind === 'sheaf') {
    // Sheaves set up against each other to dry, the ears at the top.
    const m = near ? 7 : 5;
    for (let i = 0; i < m; i++) {
      const a = (i / m) * 6.283 + g.between(-0.15, 0.15), c = new V(Math.cos(a), 0, Math.sin(a)), foot = c.clone().multiplyScalar(0.5), top = c.clone().multiplyScalar(0.1).setY(1.02 * g.between(0.92, 1.05));
      for (let k = 0; k < (near ? 46 : 9); k++) {
        const o = new V(g.gauss(), 0, g.gauss()).multiplyScalar(0.075), p = foot.clone().add(o), q = top.clone().addScaledVector(o, 0.9).add(new V(0, g.between(-0.06, 0.08), 0)), mid = p.clone().lerp(q, 0.62);
        g.stalk(p, q, near ? 0.011 : 0.05, g.tone(undefined, 0.95), 0.1);
        if (near && k % 2) g.stalk(mid, q.clone().add(new V(o.x * 1.2 + c.x * 0.05, 0.05, o.z * 1.2 + c.z * 0.05)), 0.014, g.tone(1, 1.1), 0.2);
      }
      g.pole(foot.clone().lerp(top, 0.55).add(new V(-c.z * 0.1, 0, c.x * 0.1)), foot.clone().lerp(top, 0.55).add(new V(c.z * 0.1, 0, -c.x * 0.1)), 0.012, [0.5, 0.42, 0.24]);
    }
    return g.done(0);
  }
  // Stubble, 3 m square, cut to a hand's length, several stalks to a plant; or tufts of grass, with last summer's dry stalks.
  const cut = kind === 'stubble', half = cut ? 1.5 : 1.3;
  for (let i = 0; i < (cut ? 210 : 150); i++) {
    const foot = new V(g.between(-half, half), 0, g.between(-half, half)), dry = g.r(), tall = g.between(0.7, 1.25), n = cut ? 4 : 6;
    if (cut) foot.x = Math.round(foot.x / 0.24) * 0.24 + g.gauss() * 0.04;
    for (let k = 0; k < n; k++) {
      const p = foot.clone().add(new V(g.gauss() * (cut ? 0.02 : 0.035), 0, g.gauss() * (cut ? 0.02 : 0.035))), old = !cut && dry > 0.9 && date !== 'april', h = cut ? 0.15 * tall : (old ? 0.34 : date === 'april' ? 0.21 : 0.13) * tall * g.between(0.7, 1.2), lean = cut ? 0.025 : 0.06;
      g.stalk(p, p.clone().add(new V((p.x - foot.x) * 1.5 + g.gauss() * lean, h, (p.z - foot.z) * 1.5 + g.gauss() * lean)), cut ? 0.005 : 0.0075, cut ? g.tone(undefined, 1.12) : date === 'april' && k === 5 && dry > 0.72 ? MEADOW[Math.floor(dry * 97) % MEADOW.length] : g.tone(old ? 1 : dry * 0.6 + 0.2 * g.r(), 1.08), cut ? 0 : 0.5);
    }
  }
  return g.done(0);
}

/** The picture the leaves are cut from, in four quarters: broad leaves, narrow ones, needles, small round ones. How light
 * each point is (red) and whether there is a leaf at all (alpha). */
export function leafPicture(size: number): THREE.DataTexture { return picture(size, 5, quarters); }
/** A picture of leaves, drawn in shades of red from black to full: how light each is. */
export function picture(size: number, seed: number, draw: (g: CanvasRenderingContext2D, half: number, r: () => number, size: number) => void): THREE.DataTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  draw(g, size / 2, dice(seed), size);
  const d = g.getImageData(0, 0, size, size).data, out = new Uint8Array(d.length);
  for (let i = 0; i < d.length; i += 4) { out[i] = d[i + 3] > 8 ? d[i] : 185; out[i + 3] = d[i + 3]; }
  const t = new THREE.DataTexture(out, size, size, THREE.RGBAFormat);
  t.colorSpace = THREE.NoColorSpace;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
function quarters(g: CanvasRenderingContext2D, half: number, r: () => number, size: number) {
  const leaves: [number, number, number, number][] = [[62, 0.19, 0.6, 0.12], [150, 0.17, 0.25, 0.09], [300, 0.2, 0.07, 0.06], [190, 0.1, 0.6, 0.07]]; // how many, long, wide (of long), in from the rim
  leaves.forEach(([n, long, wide, rim], k) => {
    const ox = (k % 2) * half, oy = Math.floor(k / 2) * half;
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * (0.5 - rim) * half, x = ox + half / 2 + Math.cos(a) * d, y = oy + half / 2 + Math.sin(a) * d, L = long * half * (0.7 + 0.6 * r());
      // Leaves point outward, more or less.
      g.save(); g.translate(x, y); g.rotate(a + (r() - 0.5) * 2.4);
      // (The ones underneath are darker: they are in the others' shade.)
      const t = Math.round(105 + 135 * r() ** 0.7 * (0.35 + (0.65 * i) / n)), w = Math.max(0.8, (L * wide) / 2);
      g.fillStyle = `rgb(${t},0,0)`;
      // Pointed at the tip, round at the stalk; one half of it catches less light.
      g.beginPath(); g.moveTo(-L / 2, 0); g.bezierCurveTo(-L * 0.42, -w * 1.25, L * 0.12, -w * 1.2, L / 2, 0); g.bezierCurveTo(L * 0.12, w * 1.2, -L * 0.42, w * 1.25, -L / 2, 0); g.fill();
      if (k !== 2) { g.fillStyle = `rgb(${Math.round(t * 0.84)},0,0)`; g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2, 0); g.bezierCurveTo(L * 0.12, w * 1.2, -L * 0.42, w * 1.25, -L / 2, 0); g.fill(); }
      if (k < 2) { g.strokeStyle = `rgb(${Math.min(255, t + 30)},0,0)`; g.lineWidth = Math.max(0.6, size / 512); g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2, 0); g.stroke(); }
      g.restore();
    }
  });
}
