// Ostia in 3D, step 3 (Phase 6, docs/pompeii-3d-plan.md): the quay along the Tiber and the basins of water in the streets. The river
// has moved and what stood on its bank is lost: a lower landing for boats, stairs, cranes and goods are ours, after the quays of
// Rome and Portus. So are the basins at the street corners.
// Used by build-plan.mjs.
import { beam, box, lathe, quad } from '../mesh.mjs';
import { hash, inMP, inRing } from '../geom.mjs';
import { GUESS } from './rooms.mjs';

const T = 'then', LOW = -1.75, DEEP = -4.6;
const seedAt = (p, k = 5) => Math.floor(hash(p[0], p[1], k) * 255), along = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return { L, d, n: [d[1], -d[0]], P: (s, t = 0) => [a[0] + d[0] * s + d[1] * t, a[1] + d[1] * s - d[0] * t], ang: Math.atan2(d[1], d[0]) }; };

/** river: the edge of the town's level ground along the water; tiber: the river's middle, half: how wide it is to each side. */
export function drawQuay(M, I, R, { union, diff, inter, bufferLine, lay, SITE, river, tiber, half }) {
  const e = (p, f = 0) => [seedAt(p), f, GUESS, 0], near = tiber.filter(([x, y]) => x > -900 && x < 1100 && y > 0 && y < 1200);
  const zone = diff(bufferLine(river, 42), SITE), land = bufferLine(near, half + 6.5), wet = bufferLine(near, half - 1.5);
  const deck = diff(zone, land), low = diff(inter(zone, land), wet);
  // (Beaten earth above, stone where the boats lie.)
  lay(deck, 0, 'sidewalk', T, e([3, 1], 2)); lay(low, LOW, 'slabs', T, e([5, 1], 2));
  const face = (a, b, n, h0, h1, c) => { const F = along(a, b), m = Math.max(1, Math.ceil(F.L / 30)); for (let k = 0; k < m; k++) { const p = F.P((F.L * k) / m), q = F.P((F.L * (k + 1)) / m), s = (F.L * k) / m, t = (F.L * (k + 1)) / m; quad(M.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), 'ashlar', T, [[...p, h0], [...q, h0], [...q, h1], [...p, h1]], [n[0], n[1], 0], [[s, h0], [t, h0], [t, h1], [s, h1]], e(c)); } };
  const edges = [];
  for (const [mp, h, other] of [[deck, 0, low], [low, LOW, deck]]) for (const poly of mp) poly.forEach((ring, ri) => {
    void ri;
    for (let i = 1; i < ring.length; i++) {
      const F = along(ring[i - 1], ring[i]); if (F.L < 0.05) continue;
      // Outwards is the side the ground isn't on (its hollows run the other way round).
      const sg = inMP(F.P(F.L / 2, 0.12), mp) ? -1 : 1, out = F.P(F.L / 2, 0.15 * sg), n = [F.n[0] * sg, F.n[1] * sg];
      if (inMP(out, SITE)) continue;
      const by = inMP(out, other);
      if (by && h < 0) continue;
      face(ring[i - 1], ring[i], n, by ? LOW : DEEP, h, ring[i]);
      edges.push({ a: ring[i - 1], b: ring[i], F, sg, n, by, h });
    }
  });
  // Flights of steps from the quay to the landing, 4 m wide, every 60 to 80 m; stones to tie the boats to along the water.
  let since = 40;
  for (const x of edges.filter((k) => k.by)) {
    since += x.F.L;
    if (since < 62 || x.F.L < 6) continue;
    since = 0;
    const c = x.F.P(x.F.L / 2, x.sg * 2.7); M.at(...c); R.steps(c, [-x.n[0], -x.n[1]], 4, 9, 0.3, -LOW / 9, [seedAt(c), 2, GUESS, 0], 'slabs', LOW, true, M);
  }
  for (const x of edges.filter((k) => !k.by && k.h < 0)) for (let s = 7; s < x.F.L - 3; s += 15) { const c = x.F.P(s, -x.sg * 0.55); if (!inMP(c, low)) continue; box(M.at(...c), 'stone', T, c, LOW, 0.55, 0.45, 0.62, x.F.ang, [seedAt(c), 2, GUESS, 0], 'top'); }

  // ---- what was landed and what waits: on the level strip behind it, clear of the houses and of the lanes' ends
  const free = (p, r = 2.2) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => { const q = [p[0] + a, p[1] + b]; return inMP(q, deck) || (inMP(q, SITE) && river.some((v, i) => { if (!i) return false; const F = along(river[i - 1], v), t = (q[0] - river[i - 1][0]) * F.d[0] + (q[1] - river[i - 1][1]) * F.d[1], o = Math.abs((q[0] - river[i - 1][0]) * F.n[0] + (q[1] - river[i - 1][1]) * F.n[1]); return t > 0 && t < F.L && o < 7.5; })); });
  const gx = (p) => [seedAt(p, 8), 2, GUESS, 0], spots = [];
  for (let i = 1; i < river.length; i++) {
    const F = along(river[i - 1], river[i]);
    for (let s = 12; s < F.L - 8; s += 21) {
      const j = hash(F.P(s)[0], F.P(s)[1], 11), p = F.P(s + 6 * (j - 0.5), -2.5 - 2.4 * hash(F.P(s)[0], s, 12)), P = (x, y) => [p[0] + F.d[0] * x + F.n[0] * y, p[1] + F.d[1] * x + F.n[1] * y];
      if (!free(p)) continue;
      I.at(...p); spots.push(p);
      if (j < 0.42) { const n = 4 + Math.floor(j * 9), m = 3; for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) { const q = P((a - n / 2) * 0.42 + (b % 2) * 0.2, (b - 1) * 0.37); R.put('amphora', q, 0, seedAt(q)); } } else if (j < 0.68) for (let a = 0; a < 9; a++) { const q = P((a % 4) * 0.66 - 1 + (Math.floor(a / 4) % 2) * 0.3, 0.12 * (a % 3)); R.put('sack', q, Math.floor(a / 4) * 0.33, seedAt(q)); } else if (j < 0.86) for (let r = 0; r < 3; r++) for (let a = 0; a < 5 - r; a++) { const o = (a + r / 2) * 0.34 - 0.8, z = 0.16 + r * 0.29; beam(I, 'wood', T, [...P(-2.6, o), z], [...P(2.6 + 0.3 * (a % 2), o), z], 0.3, 0.3, [40 + a * 30, 2, GUESS, 0]); } else for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) box(I, 'marble', T, P(a * 1.5 - 1.5, b * 1.1 - 0.5), 0, 1.25, 0.8, 0.55 + 0.25 * ((a + b) % 2), F.ang, gx(P(a, b)), 'top');
    }
  }
  // Four cranes over the landing: two legs that meet, a stay behind, a drum with bars, the rope and its load.
  let gap = 90, cranes = 0;
  for (const x of edges.filter((k) => k.by)) {
    gap += x.F.L; if (gap < 170 || cranes > 4) continue;
    const c = x.F.P(x.F.L * 0.2, -x.sg * 1.2), w = [x.F.d[0], x.F.d[1]], n = x.n, P = (s, t, h) => [c[0] + w[0] * s + n[0] * t, c[1] + w[1] * s + n[1] * t, h], g = [70, 2, GUESS, 0], tip = P(0, 4.4, 6.4), rope = (p, q) => beam(I, 'cloth', T, p, q, 0.05, 0.05, [0, 2, GUESS, 2]);
    if (!inMP(c, deck)) continue;
    gap = 0; cranes++; I.at(...c);
    for (const s of [-1.25, 1.25]) beam(I, 'wood', T, P(s, 0, 0), tip, 0.2, 0.2, g);
    beam(I, 'wood', T, P(-1.1, 0.35, 0.95), P(1.1, 0.35, 0.95), 0.24, 0.24, g);
    for (const s of [-0.5, 0.5]) for (const [t, h] of [[0.8, 0], [0, 0.8]]) beam(I, 'wood', T, P(s, 0.35 - t, 0.95 - h), P(s, 0.35 + t, 0.95 + h), 0.07, 0.07, g);
    rope(tip, P(0, -4.5, 0)); rope(tip, P(0, 0.3, 1.05)); rope(tip, [tip[0], tip[1], 1.2]);
    lathe(I, 'cloth', T, [tip[0], tip[1]], 0.4, [[0.001, 0], [0.42, 0.08], [0.5, 0.4], [0.3, 0.75], [0.001, 0.85]], 8, [50, 2, GUESS, 0]);
  }
  return { deck, low, level: LOW, goods: spots };
}

/** Basins for the neighbourhood's water at the corners of the wider streets: on the pavement, against the house behind it.
 * crossings: {at, d: along the wider street, c, side: how wide the pavement is, gap}; walk: the pavements. */
export function drawBasins(M, { crossings, walk, taken }) {
  const made = [];
  const basin = (c, ang, w, d, sure) => {
    const u = [Math.cos(ang), Math.sin(ang)], v = [-u[1], u[0]], P = (x, y) => [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y], s = seedAt(c), e = [s, 0, sure, 0];
    M.at(...c);
    for (const [x, y, a, b] of [[0, -d / 2 + 0.08, w, 0.16], [0, d / 2 - 0.08, w, 0.16], [-w / 2 + 0.08, 0, 0.16, d - 0.32], [w / 2 - 0.08, 0, 0.16, d - 0.32]]) box(M, 'marble', T, P(x, y), 0, a, b, 0.86, ang, e, 'all');
    quad(M, 'water', T, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [...P((x * (w - 0.3)) / 2, (y * (d - 0.3)) / 2), 0.7]), [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [s, 2, sure, 0]);
    box(M, 'marble', T, P(0, d / 2 + 0.02), 0, 0.42, 0.3, 1.45, ang, e, 'top');
    made.push(c);
  };
  for (const x of crossings) {
    const { at: p, d, c, side } = x, n = [d[1], -d[0]];
    for (const [s, t] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const q = [p[0] + d[0] * s * (x.gap + 1.6) + n[0] * t * (c - 0.62), p[1] + d[1] * s * (x.gap + 1.6) + n[1] * t * (c - 0.62)], ang = Math.atan2(d[1], d[0]), ok = [[-1.2, -0.45], [1.2, -0.45], [1.2, 0.45], [-1.2, 0.45]].every(([a, b]) => inMP([q[0] + d[0] * a + n[0] * b, q[1] + d[1] * a + n[1] * b], walk));
      if (!ok || side < 1 || made.some((m) => Math.hypot(m[0] - q[0], m[1] - q[1]) < 95) || taken.some((r) => inRing(q, r))) continue;
      basin(q, t > 0 ? ang + Math.PI : ang, 1.9, 0.92, GUESS);
      break;
    }
  }
  return made;
}
