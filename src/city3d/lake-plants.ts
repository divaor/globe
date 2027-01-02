// What grew in Tenochtitlan (Phase 7, step 2), by the rules of grow.ts, at the start of November: the slim willows that hold the garden beds'
// edges, fruit trees of the yards, agaves and prickly pears, and the beds' own crops, a stretch of a row at a time.
import * as THREE from 'three';
import { Grower, broad, grow, picture, type Broad, type Detail, type Own, type Plant, type RGB } from './grow';
import type { Flora } from './plants';

const V = THREE.Vector3, O = new V();

// ---------------------------------------------------------------- what stands by itself
/** Numbered as scripts/data/city3d/tenochtitlan/homes.mjs's TREE has them. */
const KINDS = ['willow', 'capulin', 'tejocote', 'maguey', 'nopal', 'reed'] as const;
/** The capulin, a cherry, and the tejocote, a hawthorn, its fruit ripe in November. */
const CAPULIN: Broad = { trunk: 1.3, r: 0.12, levels: 3, fork: [2, 3], angle: [22, 42], ratio: [0.65, 0.85], length: 1.5, up: 0.2, cards: 18, spread: 0.36, leaf: 0.46 };
const TEJOCOTE: Broad = { trunk: 0.9, r: 0.1, levels: 3, fork: [2, 3], angle: [26, 50], ratio: [0.62, 0.82], length: 1.15, up: 0.14, cards: 17, spread: 0.3, leaf: 0.38 };

function tree(kind: (typeof KINDS)[number], detail: Detail): Plant {
  if (kind === 'willow') {
    // The ahuejote: as slim as a cypress, its branches close along the trunk, its crown loose and light. 9 m.
    const g = new Grower({ look: { leaf: [[0.25, 0.34, 0.12], [0.44, 0.47, 0.2]], bark: [0.42, 0.37, 0.3], cut: 1 } }, 31, detail, 'october'), T = 9, R = 0.95;
    const { pts } = g.limb(O, new V(0.02, 1, 0.01), T * 0.93, 0.15, 0.025, 6, 0.06), on = (t: number) => pts[Math.floor(t * 5.99)].clone().lerp(pts[Math.floor(t * 5.99) + 1], (t * 5.99) % 1);
    for (let i = 0; i < 26; i++) {
      const t = 0.16 + 0.72 * (i / 25), a = i * 2.4 + g.r(), L = (1 - t * 0.72) * g.between(1.5, 2.3), { pts: q } = g.limb(on(t), new V(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5).normalize(), L, 0.045 * (1.1 - t), 0.012, 3, 0.12, g.near);
      for (let k = 0; k < 24; k++) { const p = q[0].clone().lerp(q[3], g.between(0.25, 1.06)); g.card(p.add(new V(g.gauss() * 0.17, g.gauss() * 0.2, g.gauss() * 0.17)), 0.5 * g.between(0.7, 1.2)); }
    }
    for (let i = 0; i < 90; i++) { const y = g.between(0.55, 1), a = g.between(0, 6.28), r = R * 0.5 * (1 - y) + 0.12; g.card(new V(Math.cos(a) * r, T * y, Math.sin(a) * r), 0.42 * g.between(0.7, 1.2)); }
    return g.done(0.56);
  }
  if (kind === 'capulin') return broad(new Grower({ look: { leaf: [[0.17, 0.27, 0.09], [0.31, 0.38, 0.14]], bark: [0.36, 0.3, 0.26], cut: 2 }, broad: CAPULIN }, 12, detail, 'october'), CAPULIN, 0.72);
  if (kind === 'tejocote') return broad(new Grower({ look: { leaf: [[0.2, 0.29, 0.1], [0.36, 0.4, 0.15]], bark: [0.4, 0.35, 0.3], cut: 2 }, broad: TEJOCOTE, fruit: { n: 80, r: 0.034, of: [[0.82, 0.5, 0.12], [0.86, 0.62, 0.18]] } }, 5, detail, 'october'), TEJOCOTE, 0.7);
  if (kind === 'maguey') {
    // An agave as wide as a man is tall: stiff leaves, grey-green, each ending in a thorn.
    const g = new Grower({ look: { leaf: [[0.34, 0.43, 0.36], [0.5, 0.57, 0.47]], bark: [0.4, 0.4, 0.3], cut: 1 }, low: true }, 9, detail, 'october'), n = g.near ? 30 : 14;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), a = i * 2.4, lean = 0.16 + 1.05 * (1 - t), long = 0.75 + 0.5 * (1 - Math.abs(t - 0.45)), c = g.tone(0.25 + 0.6 * g.r());
      const d = new V(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize(), flat = new V(-Math.sin(a), 0, Math.cos(a)), foot = new V(Math.cos(a) * 0.1, 0.02, Math.sin(a) * 0.1);
      // A leaf as broad as a hand and a half, bent a little inward: two long halves.
      const at = (k: number) => foot.clone().addScaledVector(d, long * k).add(new V(0, -0.1 * lean * long * k * k, 0)), wide = (k: number) => 0.105 * (k > 0.94 ? 0.05 : 0.72 + 0.9 * k - 1.35 * k * k);
      g.leafBlade([0, 0.3, 0.65, 1].map((k) => [at(k), wide(k)] as const), flat, c);
    }
    return g.done(0);
  }
  if (kind === 'nopal') {
    const g = new Grower({ look: { leaf: [[0.3, 0.42, 0.2], [0.42, 0.53, 0.27]], bark: [0.4, 0.4, 0.3], cut: 1 }, low: true }, 4, detail, 'october'), RED: RGB = [0.62, 0.2, 0.2];
    const on = (p: THREE.Vector3, d: THREE.Vector3, level: number) => {
      const r = g.between(0.13, 0.19) * (level ? 1 : 1.15), a = g.between(0, 6.28), n = new V(Math.cos(a), 0, Math.sin(a)).addScaledVector(d, -d.dot(new V(Math.cos(a), 0, Math.sin(a)))).normalize(), side = d.clone().cross(n).normalize(), top = g.pad(p, d, n, r, g.tone());
      if (level >= (g.near ? 4 : 3)) { if (g.near && g.r() < 0.7) for (let i = 0; i < 3; i++) g.ball(top.clone().addScaledVector(side, (i - 1) * r * 0.45), 0.032, RED); return; }
      const kids = level < 2 ? 2 : g.r() < 0.55 ? 2 : 1;
      for (let i = 0; i < kids; i++) { const s = kids === 1 ? g.between(-0.5, 0.5) : i ? 0.72 : -0.72; on(top.clone().addScaledVector(side, s * r * 0.55).addScaledVector(d, -0.03), d.clone().addScaledVector(side, s).add(new V(0, 0.35, 0)).normalize(), level + 1); }
    };
    for (let i = 0; i < 3; i++) { const a = i * 2.1; on(new V(Math.cos(a) * 0.16, -0.02, Math.sin(a) * 0.16), new V(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35).normalize(), 0); }
    return g.done(0);
  }
  return grow('reed', detail, 'october');
}
/** What plants.ts grows here. */
export const LAKE: Flora = { kinds: KINDS, low: (k) => k >= 3, grow: (k, detail) => tree(KINDS[k], detail), leaves: (size) => picture(size, 11, sprigs) };

/** The leaves' picture: twigs with the sky showing between their leaves. Broad ones by threes (beans), long and narrow (willow), pointed ones in
 * pairs (the fruit trees, chillies), small cut ones (marigolds). */
function sprigs(g: CanvasRenderingContext2D, half: number, r: () => number, size: number) {
  const leaf = (x: number, y: number, a: number, L: number, wide: number, t: number) => {
    const w = (L * wide) / 2;
    g.save(); g.translate(x, y); g.rotate(a);
    for (const [s, k] of [[-1, 1], [1, 0.8]]) { g.fillStyle = `rgb(${Math.round(t * k)},0,0)`; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * 0.12, s * w * 1.35, L * 0.62, s * w * 1.1, L, 0); g.closePath(); g.fill(); }
    g.strokeStyle = `rgb(${Math.min(255, t + 28)},0,0)`; g.lineWidth = Math.max(0.6, size / 700); g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 0.95, 0); g.stroke();
    g.restore();
  };
  const light = (k: number) => Math.round(110 + 130 * (0.25 + 0.75 * k) * r() ** 0.5);
  // (How many twigs, pairs on each, a leaf's length and width, how far it stands off the twig.)
  const KIND: [number, number, number, number, number][] = [[11, 1, 0.2, 0.78, 1.15], [15, 9, 0.17, 0.17, 0.55], [12, 4, 0.19, 0.46, 0.85], [20, 5, 0.1, 0.34, 0.8]];
  KIND.forEach(([n, pairs, long, wide, off], k) => {
    const ox = (k % 2) * half, oy = Math.floor(k / 2) * half;
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * half * 0.27, x = ox + half / 2 + Math.cos(a) * d, y = oy + half / 2 + Math.sin(a) * d, way = a + (r() - 0.5) * 1.6, reach = half * (0.49 - long * 0.9) - d, T = Math.max(half * 0.05, Math.min(half * 0.3, reach) * (0.8 + 0.2 * r())), c = Math.cos(way), s = Math.sin(way), lit = light(i / n);
      g.strokeStyle = `rgb(${Math.round(lit * 0.7)},0,0)`; g.lineWidth = Math.max(0.8, size / 420); g.beginPath(); g.moveTo(x, y); g.lineTo(x + c * T, y + s * T); g.stroke();
      for (let p = 0; p < pairs; p++) { const t = pairs === 1 ? 1 : (p + 0.6) / pairs; for (const e of [-1, 1]) leaf(x + c * T * t, y + s * T * t, way + e * off * (0.85 + 0.3 * r()), long * half * (0.8 + 0.35 * r()) * (1 - 0.25 * t), wide, light(i / n)); }
      leaf(x + c * T, y + s * T, way, long * half * (0.9 + 0.2 * r()), wide, light(i / n));
    }
  });
}

// ---------------------------------------------------------------- the beds' crops
/** Numbered as homes.mjs's CROP has them. Each is a stretch of one row, LONG metres of it, along z; how tall it stands. */
export const CROPS = ['maize', 'amaranth', 'beans', 'flowers', 'chillies', 'greens'] as const;
export const LONG = 1.9, TALL = [2.2, 1.55, 0.48, 0.72, 0.62, 0.24];

export function crop(k: number, detail: 'near' | 'mid'): Plant {
  const kind = CROPS[k], near = detail === 'near', H = LONG / 2;
  const make = (own: Own) => new Grower({ low: true, ...own }, 21 + k * 7, detail, 'october');
  if (kind === 'maize') {
    // Ripe and dry, still standing: two stalks to a hill, the lower leaves hanging, the ears turned down against the birds; beans climb some.
    const g = make({ look: { leaf: [[0.53, 0.46, 0.27], [0.74, 0.65, 0.42]], bark: [0.5, 0.44, 0.26], cut: 1 } }), HUSK: RGB = [0.66, 0.57, 0.36], thick = near ? 1 : 1.7;
    for (let i = 0; i < 3; i++) for (let s = 0; s < 2; s++) {
      const foot = new V(g.between(-0.14, 0.14), 0, -H + (i + 0.5) * (LONG / 3) + g.between(-0.12, 0.12)), tall = g.between(1.85, 2.35), a0 = g.between(0, 6.28), d = new V(g.between(-0.07, 0.07), 1, g.between(-0.07, 0.07)).normalize(), green = g.r() < 0.3, tone = (q: number): RGB => (green ? ([0.42, 0.46, 0.2].map((x) => x * (0.85 + 0.35 * q)) as RGB) : g.tone(q));
      if (near) g.pole(foot, foot.clone().addScaledVector(d, tall), 0.013, tone(0.3)); else g.blade(foot, d, tall, 0.04, 0, tone(0.3), 0.3);
      for (let l = 0; l < (near ? 9 : 5); l++) { const t = 0.16 + 0.74 * (l / (near ? 8 : 4)), a = a0 + l * Math.PI + g.between(-0.5, 0.5); g.blade(foot.clone().addScaledVector(d, tall * t), new V(Math.cos(a) * 0.9, 0.9, Math.sin(a) * 0.9).normalize(), g.between(0.5, 0.78), 0.062 * thick, g.between(0.55, 1.15), tone(g.r()), 0.5); }
      for (let l = 0; l < (near ? 5 : 2); l++) { const a = g.between(0, 6.28); g.blade(foot.clone().addScaledVector(d, tall * 0.98), new V(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35).normalize(), g.between(0.18, 0.3), 0.016 * thick, 0.25, g.tone(0.6), 0.8); }
      if (near || !s) { const a = g.between(0, 6.28), p = foot.clone().addScaledVector(d, tall * g.between(0.46, 0.58)).add(new V(Math.cos(a) * 0.055, 0, Math.sin(a) * 0.055)); g.blade(p, new V(Math.cos(a) * 0.45, -0.9, Math.sin(a) * 0.45).normalize(), 0.24, 0.085, 0, HUSK, 0.2); }
    }
    return g.done(0);
  }
  if (kind === 'amaranth') {
    // Huauhtli, its heavy heads red and brown.
    const g = make({ look: { leaf: [[0.3, 0.33, 0.14], [0.46, 0.4, 0.18]], bark: [0.5, 0.28, 0.24], cut: 2 } }), HEADS: RGB[] = [[0.5, 0.19, 0.17], [0.58, 0.3, 0.18], [0.44, 0.17, 0.2]];
    for (let i = 0; i < 6; i++) {
      const foot = new V(g.between(-0.14, 0.14), 0, -H + (i + 0.5) * (LONG / 6) + g.between(-0.08, 0.08)), tall = g.between(1.15, 1.6), d = new V(g.between(-0.08, 0.08), 1, g.between(-0.08, 0.08)).normalize(), c = HEADS[i % 3];
      if (near) g.pole(foot, foot.clone().addScaledVector(d, tall * 0.8), 0.011, [0.5, 0.3, 0.24]); else g.blade(foot, d, tall, 0.03, 0, [0.46, 0.3, 0.2], 0.3);
      for (let l = 0; l < (near ? 7 : 3); l++) g.card(foot.clone().addScaledVector(d, tall * g.between(0.22, 0.72)).add(new V(g.gauss() * 0.09, 0, g.gauss() * 0.09)), g.between(0.24, 0.36));
      for (let l = 0; l < (near ? 9 : 3); l++) { const a = g.between(0, 6.28), t = l / (near ? 8 : 2); g.blade(foot.clone().addScaledVector(d, tall * (0.68 + 0.2 * t)), new V(Math.cos(a) * (0.6 - 0.5 * t), 1, Math.sin(a) * (0.6 - 0.5 * t)).normalize(), g.between(0.16, 0.3), near ? 0.05 : 0.1, 0.35, c.map((x) => x * g.between(0.85, 1.2)) as RGB, 0.5); }
    }
    return g.done(0);
  }
  if (kind === 'flowers') {
    // Cempasúchil, marigolds in full flower for the days of the dead.
    const g = make({ look: { leaf: [[0.17, 0.28, 0.1], [0.3, 0.4, 0.15]], bark: [0.3, 0.3, 0.18], cut: 3 } }), GOLD: RGB[] = [[0.93, 0.5, 0.06], [0.95, 0.62, 0.1], [0.88, 0.42, 0.05]];
    for (let i = 0; i < 90; i++) { const z = g.between(-H, H), y = g.between(0.08, 0.56); g.card(new V(g.gauss() * 0.15, y, z), g.between(0.16, 0.26)); }
    for (let i = 0; i < (near ? 40 : 14); i++) g.ball(new V(g.gauss() * 0.16, g.between(0.5, 0.74), g.between(-H, H)), near ? g.between(0.032, 0.048) : 0.075, GOLD[i % 3], 1);
    return g.done(0.5);
  }
  if (kind === 'beans') {
    const g = make({ look: { leaf: [[0.24, 0.35, 0.12], [0.46, 0.5, 0.2]], bark: [0.4, 0.38, 0.2], cut: 0 } });
    for (let i = 0; i < 80; i++) { const z = g.between(-H, H); g.card(new V(g.gauss() * 0.19, 0.06 + 0.36 * Math.sqrt(g.r()), z), g.between(0.17, 0.27), new V(g.between(-0.6, 0.6), 1, g.between(-0.6, 0.6)).normalize()); }
    return g.done(0.5);
  }
  if (kind === 'chillies') {
    // Chillies, with a tomato among them.
    const g = make({ look: { leaf: [[0.19, 0.31, 0.1], [0.34, 0.44, 0.16]], bark: [0.34, 0.36, 0.18], cut: 2 }, fruit: { n: 34, r: 0.021, of: [[0.74, 0.12, 0.07], [0.68, 0.2, 0.08]] } });
    for (let i = 0; i < 4; i++) { const z = -H + (i + 0.5) * (LONG / 4); for (let l = 0; l < 20; l++) g.card(new V(g.gauss() * 0.12, 0.1 + 0.46 * Math.sqrt(g.r()), z + g.gauss() * 0.12), g.between(0.14, 0.24)); }
    return g.done(0);
  }
  // Greens: quelites, purslane, herbs, in low tufts.
  const g = make({ look: { leaf: [[0.28, 0.42, 0.15], [0.45, 0.56, 0.24]], bark: [0.34, 0.4, 0.18], cut: 2 } });
  for (let i = 0; i < 7; i++) { const z = -H + (i + 0.5) * (LONG / 7), x = g.between(-0.05, 0.05); for (let l = 0; l < (near ? 9 : 10); l++) { const a = l * 2.4; g.card(new V(x + Math.cos(a) * 0.07, 0.06 + 0.11 * g.r(), z + Math.sin(a) * 0.07), g.between(0.13, 0.2), new V(Math.cos(a) * 0.7, 1, Math.sin(a) * 0.7).normalize()); } }
  return g.done(0);
}
