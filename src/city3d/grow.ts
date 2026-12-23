// The plants of the 3D city, grown by rule (Look 4), as the look target's are (scripts/data/city3d/lookdev/plants.py):
// a trunk, branches that fork and bend upward, clusters of leaf cards at their ends (squares of leaves, cut out by a
// picture drawn here too) and a dark lumpy mass inside; cypresses, stone pines and shrubs by their own shapes. What grew
// in Pompeii's gardens is from Jashemski's excavations: root cavities cast in plaster, pollen, the paintings of gardens.
import * as THREE from 'three';

/** The kinds, numbered as scripts/data/city3d/land.mjs has them. */
export const KINDS = ['fig', 'laurel', 'olive', 'cypress', 'pine', 'plane', 'box', 'myrtle', 'oleander', 'oak', 'reed'] as const;
export type Kind = (typeof KINDS)[number];
export const isShrub = (k: number) => (k >= 6 && k <= 8) || k === 10;

type RGB = [number, number, number];
interface Broad { trunk: number; r: number; levels: number; fork: [number, number]; angle: [number, number]; ratio: [number, number]; length: number; up: number; cards: number; spread: number; leaf: number }
const BROAD: Partial<Record<Kind, Broad>> = {
  // A fig: low, spreading, big leaves.
  fig: { trunk: 1.3, r: 0.18, levels: 3, fork: [2, 3], angle: [25, 50], ratio: [0.6, 0.8], length: 2.2, up: 0.12, cards: 24, spread: 0.42, leaf: 0.6 },
  // A laurel: dense, upright.
  laurel: { trunk: 1, r: 0.18, levels: 3, fork: [2, 4], angle: [15, 35], ratio: [0.65, 0.85], length: 2, up: 0.3, cards: 21, spread: 0.36, leaf: 0.55 },
  // An olive: open, its trunk twisted and short.
  olive: { trunk: 1.2, r: 0.2, levels: 3, fork: [2, 3], angle: [30, 55], ratio: [0.6, 0.8], length: 2, up: 0.1, cards: 26, spread: 0.44, leaf: 0.52 },
  // A plane tree, for shade: tall, on a clear trunk.
  plane: { trunk: 3, r: 0.3, levels: 3, fork: [3, 3], angle: [25, 48], ratio: [0.65, 0.85], length: 3, up: 0.16, cards: 27, spread: 0.62, leaf: 0.78 },
  // An evergreen oak: broad and round.
  oak: { trunk: 1.8, r: 0.26, levels: 3, fork: [2, 4], angle: [28, 52], ratio: [0.65, 0.82], length: 2.7, up: 0.12, cards: 23, spread: 0.52, leaf: 0.68 },
};
/** The leaves' two colours (sRGB; each card somewhere between them), the bark's, and which quarter of the picture of
 * leaves they are cut from: broad, narrow, needles, small. */
const LOOKS: Record<Kind, { leaf: [RGB, RGB]; bark: RGB; cut: number }> = {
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

class Grower {
  private pos: number[] = []; private nrm: number[] = []; private uv: number[] = []; private col: number[] = []; private aux: number[] = []; private idx: number[] = [];
  private cards: { c: Vec; size: number; n: Vec }[] = [];
  readonly r: () => number;
  readonly near: boolean;
  constructor(readonly kind: Kind, seed: number, readonly detail: Detail) { this.r = dice(seed); this.near = detail !== 'mid'; }
  between = (a: number, b: number) => a + (b - a) * this.r();
  gauss = () => Math.sqrt(-2 * Math.log(1 - this.r())) * Math.cos(2 * Math.PI * this.r());

  /** A corner: aux is what it is (0 bark, 0.5 the mass inside the crown, 1 leaves), how open to the sky (0 to 1) and how much it sways. Colours are kept as
   * square roots of light, three times it, so that dark leaves have steps enough. */
  private vert(p: Vec, n: Vec, u: number, v: number, c: RGB, what: number, open: number, sway: number) {
    this.pos.push(p.x, p.y, p.z); this.nrm.push(n.x, n.y, n.z); this.uv.push(u, v);
    this.col.push(...c.map((x) => Math.round(255 * Math.sqrt(Math.min(1, 3 * (what ? (isShrub(KINDS.indexOf(this.kind)) ? 1.2 : LEAFY) : 1) * Math.pow(x, 2.2))))));
    this.aux.push(Math.round(what * 255), Math.round(open * 255), Math.round(sway * 255), 0);
    return this.pos.length / 3 - 1;
  }

  /** A tapered limb from p0 along d, bending upward a little at each part of it. */
  limb(p0: Vec, d0: Vec, length: number, r0: number, r1: number, segs: number, up: number, drawn = true) {
    const pts = [p0.clone()], d = d0.clone().normalize(), sides = this.near ? 6 : 4, step = length / segs, bark = LOOKS[this.kind].bark;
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

  /** A narrow leaf or a cane: a strip from `p` along `d`, bending down by `droop` of its length, widest near its foot. */
  blade(p: Vec, d: Vec, long: number, wide: number, droop: number, c: RGB, sway: number) {
    const side = across(d).applyAxisAngle(d, this.between(0, 6.28)), n = d.clone().cross(side).normalize().add(new V(0, 0.6, 0)).normalize(), parts = this.near ? 3 : 2;
    let was: [number, number] | null = null;
    for (let i = 0; i <= parts; i++) {
      const t = i / parts, q = p.clone().addScaledVector(d, long * t).add(new V(0, -droop * long * t * t, 0)), w = (wide / 2) * (i === parts ? 0.12 : 1 - 0.35 * t), shade = c.map((x) => x * (0.82 + 0.25 * t)) as RGB, open = 0.55 + 0.45 * Math.min(1, q.y / 1.6);
      const now: [number, number] = [this.vert(q.clone().addScaledVector(side, -w), n, 0, 0, shade, 0, open, sway * Math.min(1, q.y / 2)), this.vert(q.clone().addScaledVector(side, w), n, 0, 0, shade, 0, open, sway * Math.min(1, q.y / 2))];
      if (was) this.idx.push(was[0], was[1], now[1], was[0], now[1], now[0]);
      was = now;
    }
  }

  /** The leaves set out, and the dark mass inside them: from afar a crown of cut-out cards alone is mostly holes. The
   * leaves' directions are the crown's own there, so that it is lit as one round thing. */
  done(core: number): Plant {
    if (!this.cards.length) return this.made(0);
    core *= this.detail === 'near' ? 0.66 : this.detail === 'mid' ? 0.74 : 0.95;
    const { leaf, cut } = LOOKS[this.kind], q = (f: (c: Vec) => number, t: number) => { const s = this.cards.map((c) => f(c.c)).sort((a, b) => a - b); return s[Math.floor(t * (s.length - 1))]; };
    const lo = new V(q((c) => c.x, 0.04), q((c) => c.y, 0.04), q((c) => c.z, 0.04)), hi = new V(q((c) => c.x, 0.96), q((c) => c.y, 0.96), q((c) => c.z, 0.96));
    const mid = lo.clone().add(hi).multiplyScalar(0.5), half = hi.clone().sub(lo).multiplyScalar(0.5);
    const tall = Math.max(hi.y, 0.1), flowers: RGB | null = this.kind === 'oleander' ? [0.62, 0.3, 0.36] : null;
    // In the middle distance a few big cards stand for many.
    const every = this.near ? 1 : 5, grown = this.near ? 1 : Math.sqrt(every) * 0.8;
    this.cards.forEach(({ c, size, n }, i) => {
      if (i % every) return;
      const from = c.clone().sub(mid).divide(half), out = from.clone().divide(half).normalize(), deep = Math.min(1, from.length());
      const lit = out.clone().multiplyScalar(0.8).addScaledVector(n.dot(out) < 0 ? n.clone().negate() : n, 0.35).normalize();
      const u = across(n).applyAxisAngle(n, this.between(0, 6.28)), v = n.clone().cross(u), h = (size * grown) / 2, t = this.r();
      const open = (0.5 + 0.5 * THREE.MathUtils.smoothstep(deep, 0.35, 1.05)) * (0.78 + 0.22 * THREE.MathUtils.clamp(0.5 + 0.7 * from.y, 0, 1));
      const base = flowers && this.r() < 0.14 ? flowers : (leaf[0].map((x, k) => x + (leaf[1][k] - x) * t) as RGB), sway = Math.min(1, Math.max(0, c.y / 12) + 0.12 * deep);
      const at = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => this.vert(c.clone().addScaledVector(u, a * h).addScaledVector(v, b * h), lit,
        ((cut % 2) + 0.5 + a * 0.492) / 2, (Math.floor(cut / 2) + 0.5 + b * 0.492) / 2, base, 1, open, sway));
      this.idx.push(at[0], at[1], at[2], at[0], at[2], at[3]);
    });
    // The mass inside: every face of it a scrap of the same leaves, or it shows as a smooth ball.
    const ball = new THREE.IcosahedronGeometry(1, this.near ? 2 : 1), p = ball.getAttribute('position'), k0 = this.r() * 6;
    // (Under a broad crown it would show from below, so there it is flatter.)
    const flat = new V(1, !BROAD[this.kind] || this.detail === 'picture' ? 1 : this.near ? 0.6 : 0.7, 1);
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

/** One of the kinds, whole (`near`) or simplified: the same plant both ways. */
export function grow(kind: Kind, detail: Detail, seed = 7): Plant {
  const g = new Grower(kind, seed + KINDS.indexOf(kind) * 13, detail), O = new V(), up = new V(0, 1, 0), k = BROAD[kind];
  if (k) {
    const { pts } = g.limb(O, new V(g.between(-0.1, 0.1), 1, g.between(-0.1, 0.1)), k.trunk, k.r, k.r * 0.8, 3, 0.3);
    const n = 3 + Math.floor(g.r() * 2);
    for (let i = 0; i < n; i++) { const a = (i * 2 * Math.PI) / n + g.r() * 0.7; g.branch(pts[3], new V(Math.cos(a), 1.2, Math.sin(a)).normalize(), k.length, k.r * 0.7, 1, k); }
    return g.done(kind === 'olive' ? 0.62 : 0.72);
  }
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
    const [lo, hi] = LOOKS.reed.leaf, thick = g.near ? 1 : 2, tone = (k: number, up = 1) => lo.map((x, i) => (x + (hi[i] - x) * k) * 1.7 * up) as RGB;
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
  // The shrubs: box, clipped round; myrtle, looser; oleander, taller, in flower here and there.
  const R = kind === 'box' ? 0.55 : 0.62, tall = kind === 'oleander' ? 1.7 : kind === 'myrtle' ? 1.25 : 1.05;
  for (let i = 0; i < 150; i++) {
    const v = new V(g.gauss(), g.gauss(), g.gauss()).normalize().multiplyScalar(R * Math.pow(g.r(), kind === 'box' ? 0.18 : 0.35));
    g.card(new V(v.x, Math.abs(v.y) * tall + 0.05, v.z), (kind === 'box' ? 0.28 : 0.36) * g.between(0.7, 1.2));
  }
  return g.done(kind === 'box' ? 0.82 : 0.66);
}

/** The picture the leaves are cut from, in four quarters: broad leaves, narrow ones, needles, small round ones. How light
 * each point is (red) and whether there is a leaf at all (alpha). */
export function leafPicture(size: number): THREE.DataTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true })!, half = size / 2, r = dice(5);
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
  const d = g.getImageData(0, 0, size, size).data, out = new Uint8Array(d.length);
  for (let i = 0; i < d.length; i += 4) { out[i] = d[i + 3] > 8 ? d[i] : 185; out[i + 3] = d[i + 3]; }
  const t = new THREE.DataTexture(out, size, size, THREE.RGBAFormat);
  t.colorSpace = THREE.NoColorSpace;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
