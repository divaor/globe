// The shapes of Tenochtitlan's houses and what stands about them (Phase 7, step 2; homes.ts draws them): each corner is a share of the
// piece's width, height and depth and some metres beyond, so that one shape fits every size and its door stays a door's size.
import * as THREE from 'three';

/** What the pieces are. */
export const IS = { adobe: 0, lime: 1, lord: 2, hut: 3, wall: 4, limewall: 5, bath: 6, bin: 7 };
/** What a face is: a wall, the wall with the door, a flat roof, thatch, wood, the cloth in a doorway, what is dark, painted red, stone, cane,
 * a wall's top, pottery, maize in its bin. */
export const PART = { wall: 0, front: 1, flat: 2, thatch: 3, wood: 4, cloth: 5, dark: 6, red: 7, stone: 8, cane: 9, cap: 10, clay: 11, cobs: 12 };
/** How steep a roof is (its height over its depth) and how far its eaves reach out, by kind. */
export const ROOF: Record<number, [number, number]> = { [IS.hut]: [0.62, 0.32], [IS.bath]: [0.3, 0], [IS.bin]: [0.55, 0.16] };
/** How far a hipped roof's ridge stops short of its ends, as a share of its depth. */
export const HIP = 0.3;

/** A corner: shares of the width, height and depth; of the depth upward by the roof's slope; metres; and of the depth along the width. */
type P = [fx: number, fy: number, fz: number, rise?: number, ox?: number, oy?: number, oz?: number, xd?: number];
type N = [number, number, number];
/** A measure along one side: a share of it and metres beyond. */
type At = [number, number];

export class Shape {
  private frac: number[] = []; private off: number[] = []; private nrm: number[] = []; private part: number[] = []; private idx: number[] = [];
  /** A flat piece; `open`: how much of the sky it sees, of what its place would have. */
  face(n: N, part: number, open: number, ...pts: P[]) {
    const from = this.frac.length / 4, l = Math.hypot(...n);
    for (const [fx, fy, fz, rise = 0, ox = 0, oy = 0, oz = 0, xd = 0] of pts) { this.frac.push(fx, fy, fz, rise); this.off.push(ox, oy, oz, xd); this.nrm.push(n[0] / l, n[1] / l, n[2] / l); this.part.push(part, open); }
    for (let i = 2; i < pts.length; i++) this.idx.push(from, from + i - 1, from + i);
    return this;
  }
  /** A box from corner to corner, `sides` of it: front, back, right, left, top, under. */
  box(x0: At, x1: At, y0: At, y1: At, z0: At, z1: At, part: number, open = 1, sides = 'fbrlt') {
    const p = (x: At, y: At, z: At): P => [x[0], y[0], z[0], 0, x[1], y[1], z[1]], f = (s: string, n: N, ...c: P[]) => { if (sides.includes(s)) this.face(n, part, s === 'u' ? open * 0.5 : open, ...c); };
    f('f', [0, 0, 1], p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1));
    f('b', [0, 0, -1], p(x1, y0, z0), p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0));
    f('r', [1, 0, 0], p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1));
    f('l', [-1, 0, 0], p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0));
    f('t', [0, 1, 0], p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0));
    f('u', [0, -1, 0], p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1));
    return this;
  }
  /** Something round: rings of a radius at a height (m), its foot at a place. */
  pot(x: At, y: At, z: At, rings: [number, number][], part: number, round = 8, open = 1) {
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < round; k++) {
      const [r0, h0] = rings[i - 1], [r1, h1] = rings[i], a = (k / round) * 2 * Math.PI, b = ((k + 1) / round) * 2 * Math.PI, m = (a + b) / 2, q = (r: number, h: number, t: number): P => [x[0], y[0], z[0], 0, x[1] + r * Math.cos(t), y[1] + h, z[1] - r * Math.sin(t)];
      this.face([Math.cos(m) * (h1 - h0), r0 - r1, -Math.sin(m) * (h1 - h0)], part, open, q(r0, h0, a), q(r0, h0, b), q(r1, h1, b), q(r1, h1, a));
    }
    return this;
  }
  done() {
    const g = new THREE.BufferGeometry(), put = (name: string, l: number[], n: number) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(l), n));
    put('frac', this.frac, 4); put('off', this.off, 4); put('normal', this.nrm, 3); put('part', this.part, 2);
    // (three wants a place for every corner; the material works the true ones out.)
    put('position', this.nrm.map(() => 0), 3);
    g.setIndex(this.idx);
    return g;
  }
}

const H = 0.5;
/** The plain one: four walls, and a roof of four slopes that lies flat where the piece has a flat one. */
export function plain() {
  const s = new Shape(), i = HIP, r = 1, part = PART.thatch;
  s.box([-H, 0], [H, 0], [0, 0], [1, 0], [-H, 0], [H, 0], PART.wall, 1, 'brl').box([-H, 0], [H, 0], [0, 0], [1, 0], [-H, 0], [H, 0], PART.front, 1, 'f');
  s.face([0, 0, 1], part, 1, [-H, 1, H, 0, -1, -1, 1], [H, 1, H, 0, 1, -1, 1], [H, 1, 0, r, 0, 0, 0, -i], [-H, 1, 0, r, 0, 0, 0, i]);
  s.face([0, 0, -1], part, 1, [H, 1, -H, 0, 1, -1, -1], [-H, 1, -H, 0, -1, -1, -1], [-H, 1, 0, r, 0, 0, 0, i], [H, 1, 0, r, 0, 0, 0, -i]);
  s.face([1, 0, 0], part, 1, [H, 1, H, 0, 1, -1, 1], [H, 1, -H, 0, 1, -1, -1], [H, 1, 0, r, 0, 0, 0, -i]);
  s.face([-1, 0, 0], part, 1, [-H, 1, -H, 0, -1, -1, -1], [-H, 1, H, 0, -1, -1, 1], [-H, 1, 0, r, 0, 0, 0, i]);
  return s.done();
}

const JAR: [number, number][] = [[0.1, 0], [0.19, 0.12], [0.2, 0.24], [0.13, 0.36], [0.09, 0.4], [0.12, 0.45]], BOWL: [number, number][] = [[0.07, 0], [0.17, 0.09], [0.18, 0.11], [0.12, 0.06]];
/** The roof behind its low wall: the wall's top, its inner side, the beaten floor. */
function terrace(s: Shape, t = 0.28, low = 0.26) {
  const o: P[] = [[-H, 1, H], [H, 1, H], [H, 1, -H], [-H, 1, -H]], sx = [1, -1, -1, 1], sz = [-1, -1, 1, 1], i = (k: number, y: number): P => [o[k][0], 1, o[k][2], 0, sx[k] * t, y, sz[k] * t], ns: N[] = [[0, 0, -1], [-1, 0, 0], [0, 0, 1], [1, 0, 0]];
  for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; s.face([0, 1, 0], PART.cap, 1, o[k], o[n], i(n, 0), i(k, 0)); s.face(ns[k], PART.wall, 0.95, i(n, -low), i(k, -low), i(k, 0), i(n, 0)); }
  s.face([0, 1, 0], PART.flat, 0.93, i(0, -low), i(1, -low), i(2, -low), i(3, -low));
}
/** An opening in the front wall, as deep as the wall is thick: its sides, what is dark behind it. */
function opening(s: Shape, x0: At, x1: At, y1: At, deep: number) {
  const z0: At = [H, -deep], z1: At = [H, 0], q = (x: At, y: At, z: At): P => [x[0], y[0], z[0], 0, x[1], y[1], z[1]], y0: At = [0, 0];
  s.face([1, 0, 0], PART.wall, 0.6, q(x0, y0, z1), q(x0, y0, z0), q(x0, y1, z0), q(x0, y1, z1)).face([-1, 0, 0], PART.wall, 0.6, q(x1, y0, z0), q(x1, y0, z1), q(x1, y1, z1), q(x1, y1, z0));
  s.face([0, -1, 0], PART.wood, 0.4, q(x0, y1, z0), q(x1, y1, z0), q(x1, y1, z1), q(x0, y1, z1));
}
/** Where a house's door is along its front, as a share of its width to the left or right of the middle (homes-look.ts paints the plain one's
 * there too). */
export const DOOR = 0.17;

/** A house of one room with a flat roof. `side`: where its door is (-1 left, 1 right); `thing`: what stands before it. */
export function room(side: number, thing: number) {
  const s = new Shape(), d = (o: number): At => [side * DOOR, o], W = 0.46, T = 1.66, O: At = [0, 0], top: At = [1, 0];
  s.box([-H, 0], [H, 0], O, top, [-H, 0], [H, 0], PART.wall, 1, 'brl');
  const wall = (x0: At, x1: At, y0: At) => s.box(x0, x1, y0, top, [H, 0], [H, 0], PART.wall, 1, 'f');
  wall([-H, 0], d(-W), O); wall(d(W), [H, 0], O); wall(d(-W), d(W), [0, T]);
  opening(s, d(-W), d(W), [0, T], 0.36);
  s.box(d(-W), d(W), O, [0, T], [H, -0.36], [H, -0.36], PART.dark, 0.3, 'f');
  s.box(d(-W), d(thing === 1 ? W : 0.05), [0, thing === 1 ? 0.5 : 0.06], [0, T], [H, -0.1], [H, -0.1], PART.cloth, 0.75, 'f');
  s.box(d(-W - 0.2), d(W + 0.2), [0, T], [0, T + 0.15], [H, 0], [H, 0.035], PART.wood, 1, 'frltu').box(d(-W - 0.1), d(W + 0.1), O, [0, 0.09], [H, 0], [H, 0.3], PART.stone, 1, 'frlt');
  terrace(s);
  // The roof's beams show their ends, front and back; a wooden gutter lets the rain off it.
  for (let i = 0; i < 8; i++) { const x = (i + 0.5) / 8 - H; s.box([x, -0.06], [x, 0.06], [1, -0.56], [1, -0.43], [H, 0], [H, 0.15], PART.wood, 0.95, 'frltu').box([x, -0.06], [x, 0.06], [1, -0.56], [1, -0.43], [-H, -0.15], [-H, 0], PART.wood, 0.95, 'brltu'); }
  s.box([side * -H, side > 0 ? -0.34 : 0], [side * -H, side > 0 ? 0 : 0.34], [1, -0.27], [1, -0.19], [0.1, -0.07], [0.1, 0.07], PART.wood, 1, 'fbrltu');
  const by = (o: number): At => [side * DOOR, -side * o];
  if (thing === 0) s.pot(by(0.95), O, [H, 0.28], JAR, PART.clay).pot(by(1.36), O, [H, 0.24], JAR.map(([r, h]) => [r * 0.78, h * 0.8]), PART.clay).pot(by(1.2), O, [H, 0.66], BOWL, PART.clay);
  // The stone maize is ground on, sloping on its three feet, and a mat to kneel on.
  else if (thing === 1) s.box(by(side > 0 ? 1.5 : 1.14), by(side > 0 ? 1.14 : 1.5), [0, 0.1], [0, 0.2], [H, 0.5], [H, 1.02], PART.stone, 1, 'fbrlt').box(by(side > 0 ? 1.44 : 1.2), by(side > 0 ? 1.2 : 1.44), O, [0, 0.1], [H, 0.56], [H, 0.94], PART.stone, 0.5, 'fbrl').box(by(side > 0 ? 1.95 : 0.75), by(side > 0 ? 0.75 : 1.95), O, [0, 0.015], [H, 1.06], [H, 1.9], PART.cane, 1, 't').pot(by(0.9), O, [H, 0.34], BOWL, PART.clay);
  // Firewood stacked against the wall.
  else for (let i = 0; i < 9; i++) { const r = i < 4 ? 0 : i < 7 ? 1 : 2, n = i - [0, 4, 7][r]; s.box(by(side > 0 ? 2.05 : 0.95), by(side > 0 ? 0.95 : 2.05), [0, r * 0.11], [0, r * 0.11 + 0.1], [H, 0.06 + n * 0.12 + r * 0.05], [H, 0.16 + n * 0.12 + r * 0.05], PART.wood, 0.9, 'frlt'); }
  return s.done();
}

/** A lord's hall: a porch of three openings between broad pillars, a red band with discs under the roof's edge; `ground`: on a low step, and not
 * upstairs. */
export function hall(ground: boolean) {
  const s = new Shape(), O: At = [0, 0], top: At = [1, 0], T = 2.5, deep = 1.5, half = 0.1;
  s.box([-H, 0], [H, 0], O, top, [-H, 0], [H, 0], PART.wall, 1, 'brl').box([-H, 0], [H, 0], [0, T], top, [H, 0], [H, 0], PART.wall, 1, 'f');
  const at = [-1 / 3, 0, 1 / 3];
  let x: At = [-H, 0];
  for (const c of at) { s.box(x, [c - half, 0], O, [0, T], [H, 0], [H, 0], PART.wall, 1, 'f'); opening(s, [c - half, 0], [c + half, 0], [0, T], 0.55); x = [c + half, 0]; }
  s.box(x, [H, 0], O, [0, T], [H, 0], [H, 0], PART.wall, 1, 'f');
  // The porch: its floor, its back wall with a wide door and a cloth, its pillars' backs in the dark.
  s.box([-H, 0.3], [H, -0.3], O, [0, 0.03], [H, -deep], [H, 0], PART.flat, 0.6, 't').box([-H, 0.3], [H, -0.3], O, [0, T], [H, -deep], [H, -deep], PART.wall, 0.42, 'f').box([-0.07, 0], [0.07, 0], O, [0, 2.05], [H, -deep + 0.02], [H, -deep + 0.02], PART.dark, 0.3, 'f').box([-0.07, 0], [0.02, 0], [0, 0.1], [0, 2.05], [H, -deep + 0.05], [H, -deep + 0.05], PART.cloth, 0.5, 'f');
  s.box([-H, 0.06], [H, -0.06], [0, T], [0, T + 0.17], [H, 0], [H, 0.05], PART.wood, 1, 'frltu');
  s.box([-H, -0.05], [H, 0.05], [1, -0.68], [1, -0.3], [-H, -0.05], [H, 0.05], PART.red, 1, 'fbrltu');
  for (let i = 0; i < 12; i++) { const c = (i + 0.5) / 12 - H, disc = (z: number, n: number) => s.face([0, 0, n], PART.cap, 1, ...[0, 1, 2, 3, 4, 5, 6, 7].map((k): P => { const a = (n * (k + 0.5) * Math.PI) / 4; return [c, 1, z, 0, 0.12 * Math.cos(a), -0.49 + 0.12 * Math.sin(a), n * 0.075]; })); disc(H, 1); disc(-H, -1); }
  terrace(s, 0.34, 0.3);
  if (ground) s.box([-H, -0.1], [H, 0.1], O, [0, 0.16], [H, 0], [H, 0.75], PART.stone, 1, 'frlt').pot([-1 / 6, 0], [0, 0.16], [H, 0.35], JAR.map(([r, h]) => [r * 1.25, h * 1.2]), PART.clay, 10).pot([1 / 6, 0], [0, 0.16], [H, 0.35], JAR.map(([r, h]) => [r * 1.25, h * 1.2]), PART.clay, 10);
  return s.done();
}

/** A roof of thatch over walls: four slopes that swell a little, a thick edge, its underside, the bundle along its ridge. */
function thatch(s: Shape, e: number, steep: number, thick: number, ridge = true) {
  const drop = e * steep * 2, half = 0.5, b = 0.05;
  const low = (x: number, z: number, y = 0, k = 1): P => [x * H, 1, z * H, 0, x * e * k, -drop * k + y, z * e * k], mid = (x: number, z: number): P => [x * H, 1, z * H * half, 1 - half, x * b, b + 0.02, z * b, -x * HIP * (1 - half)], end = (x: number): P => [x * H, 1, 0, 1, 0, 0.02, 0, -x * HIP];
  const a = 2 * steep, c = steep / HIP;
  for (const z of [1, -1]) {
    s.face([0, 1, z * a * 0.86], PART.thatch, 1, low(-z, z), low(z, z), mid(z, z), mid(-z, z)).face([0, 1, z * a * 1.14], PART.thatch, 1, mid(-z, z), mid(z, z), end(z), end(-z));
    s.face([0, 0, z], PART.thatch, 0.8, low(-z, z, -thick), low(z, z, -thick), low(z, z), low(-z, z)).face([0, -1, 0.2 * z], PART.thatch, 0.3, low(z, z, -thick), low(-z, z, -thick), low(-z, z, -thick * 0.3, -0.1), low(z, z, -thick * 0.3, -0.1));
  }
  for (const x of [1, -1]) {
    s.face([x * c * 0.86, 1, 0], PART.thatch, 1, low(x, x), low(x, -x), mid(x, -x), mid(x, x)).face([x * c * 1.14, 1, 0], PART.thatch, 1, mid(x, x), mid(x, -x), end(x));
    s.face([x, 0, 0], PART.thatch, 0.8, low(x, x, -thick), low(x, -x, -thick), low(x, -x), low(x, x)).face([0.2 * x, -1, 0], PART.thatch, 0.3, low(x, -x, -thick), low(x, x, -thick), low(x, x, -thick * 0.3, -0.1), low(x, -x, -thick * 0.3, -0.1));
  }
  if (!ridge) return;
  const r = 0.13, q = (x: number, k: number): P => { const t = (k / 5) * Math.PI; return [x * H, 1, 0, 1, x * 0.12, 0.02 + r * Math.sin(t), r * 1.35 * Math.cos(t), -x * HIP]; };
  for (let k = 0; k < 5; k++) { const t = ((k + 0.5) / 5) * Math.PI; s.face([0, Math.sin(t), Math.cos(t)], PART.thatch, 1, q(-1, k), q(1, k), q(1, k + 1), q(-1, k + 1)); }
}

/** A hut of cane under thatch. */
export function hut(side: number, thing: number) {
  const s = new Shape(), d = (o: number): At => [side * DOOR, o], W = 0.4, T = 1.45, O: At = [0, 0], top: At = [1, 0.1];
  s.box([-H, 0], [H, 0], O, top, [-H, 0], [H, 0], PART.wall, 1, 'brl');
  const wall = (x0: At, x1: At, y0: At) => s.box(x0, x1, y0, top, [H, 0], [H, 0], PART.wall, 1, 'f');
  wall([-H, 0], d(-W), O); wall(d(W), [H, 0], O); wall(d(-W), d(W), [0, T]);
  opening(s, d(-W), d(W), [0, T], 0.12);
  s.box(d(-W), d(W), O, [0, T], [H, -0.12], [H, -0.12], PART.dark, 0.3, 'f').box(d(-W), d(W), [0, thing ? 0.95 : 0.1], [0, T], [H, -0.03], [H, -0.03], PART.cane, 0.8, 'f');
  // Its posts, at the corners and by the door.
  for (const [x, z] of [[-H, H], [H, H], [H, -H], [-H, -H]]) s.box([x, -0.06], [x, 0.06], O, top, [z, -0.06], [z, 0.06], PART.wood, 1, 'fbrl');
  for (const o of [-W - 0.04, W + 0.04]) s.box(d(o - 0.045), d(o + 0.045), O, top, [H, 0], [H, 0.07], PART.wood, 1, 'frl');
  s.box([-H, -0.14], [H, 0.14], O, [0, 0.13], [-H, -0.14], [H, 0.14], PART.stone, 1, 'fbrlt');
  thatch(s, ROOF[IS.hut][1], ROOF[IS.hut][0], 0.15);
  const by = (o: number): At => [side * DOOR, -side * o];
  if (thing) s.pot(by(0.95), O, [H, 0.4], JAR, PART.clay).pot(by(1.35), O, [H, 0.5], BOWL, PART.clay);
  else for (let i = 0; i < 5; i++) s.box(by(side > 0 ? 1.9 : 0.9), by(side > 0 ? 0.9 : 1.9), [0, i < 3 ? 0 : 0.11], [0, i < 3 ? 0.1 : 0.21], [H, 0.2 + (i % 3) * 0.12 + (i < 3 ? 0 : 0.06)], [H, 0.3 + (i % 3) * 0.12 + (i < 3 ? 0 : 0.06)], PART.wood, 0.9, 'frlt');
  return s.done();
}

/** A steam bath: a low room with a vaulted roof, a door one creeps through, and the hearth built on to it. */
export function bath() {
  const s = new Shape(), O: At = [0, 0], top: At = [1, 0], W = 0.3, T = 0.62, arc = (x: number, k: number): P => { const t = (k / 6) * Math.PI; return [x * H, 1, H * Math.cos(t), Math.sin(t)]; };
  s.box([-H, 0], [H, 0], O, top, [-H, 0], [H, 0], PART.wall, 1, 'brl').box([-H, 0], [0, -W], O, top, [H, 0], [H, 0], PART.wall, 1, 'f').box([0, W], [H, 0], O, top, [H, 0], [H, 0], PART.wall, 1, 'f').box([0, -W], [0, W], [0, T], top, [H, 0], [H, 0], PART.wall, 1, 'f');
  opening(s, [0, -W], [0, W], [0, T], 0.25);
  s.box([0, -W], [0, W], O, [0, T], [H, -0.25], [H, -0.25], PART.dark, 0.3, 'f').box([0, -W - 0.12], [0, W + 0.12], [0, T], [0, T + 0.11], [H, 0], [H, 0.03], PART.wood, 1, 'frltu');
  for (let k = 0; k < 6; k++) { const t = ((k + 0.5) / 6) * Math.PI; s.face([0, Math.sin(t), Math.cos(t) * 0.6], PART.cap, 1, arc(-1, k), arc(1, k), arc(1, k + 1), arc(-1, k + 1)); }
  for (const x of [1, -1]) s.face([x, 0, 0], PART.wall, 1, ...(x > 0 ? [0, 1, 2, 3, 4, 5, 6] : [6, 5, 4, 3, 2, 1, 0]).map((k) => arc(x, k)));
  s.box([H, 0], [H, 0.6], O, [0, 0.75], [0, -0.45], [0, 0.45], PART.stone, 1, 'fbrt').box([H, 0.61], [H, 0.61], O, [0, 0.4], [0, -0.2], [0, 0.2], PART.dark, 0.5, 'r');
  return s.done();
}

/** A bin for maize: a crib of poles on stones, the cobs showing between them, under a cap of thatch. */
export function bin() {
  const s = new Shape(), lift = 0.28, top: At = [1, 0], I = 0.05;
  for (const [x, z] of [[-H, H], [H, H], [H, -H], [-H, -H]]) s.box([x, -0.05], [x, 0.05], [0, 0], [1, 0.06], [z, -0.05], [z, 0.05], PART.wood, 1, 'fbrl').box([x, -0.13], [x, 0.13], [0, 0], [0, 0.16], [z, -0.13], [z, 0.13], PART.stone, 0.9, 'fbrlt');
  s.box([-H, I], [H, -I], [0, lift], top, [-H, I], [H, -I], PART.cobs, 0.75, 'fbrlu');
  for (let i = 0; i < 9; i++) { const y = i / 9, a: At = [y, lift * (1 - y)], b: At = [y, lift * (1 - y) + 0.06]; if (i % 2) s.box([-H, -0.12], [H, 0.12], a, b, [-H, -0.03], [H, 0.03], PART.wood, 1, 'fbtu'); else s.box([-H, -0.03], [H, 0.03], a, b, [-H, -0.12], [H, 0.12], PART.wood, 1, 'rltu'); }
  thatch(s, ROOF[IS.bin][1], ROOF[IS.bin][0], 0.1, false);
  return s.done();
}
