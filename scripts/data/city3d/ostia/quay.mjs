// Ostia in 3D, step 3 (Phase 6, docs/pompeii-3d-plan.md): the quay along the Tiber and the basins of water in the streets. The river
// has moved and what stood on its bank is lost: a lower landing for boats, stairs, cranes and goods are ours, after the quays of
// Rome and Portus. So are the basins at the street corners, and which ships lay there (step 4): seagoing ones small enough for the
// river's mouth, barges for the way up to Rome, rowing boats.
// Used by build-plan.mjs.
import { beam, box, lathe, quad } from '../mesh.mjs';
import { hash, inMP, inRing } from '../geom.mjs';
import { shipyard } from '../ships.mjs';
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
  let since = 40; const stairs = [], stones = [];
  for (const x of edges.filter((k) => k.by)) {
    since += x.F.L;
    if (since < 62 || x.F.L < 6) continue;
    since = 0;
    const c = x.F.P(x.F.L / 2, x.sg * 2.7); stairs.push(c); M.at(...c); R.steps(c, [-x.n[0], -x.n[1]], 4, 9, 0.3, -LOW / 9, [seedAt(c), 2, GUESS, 0], 'slabs', LOW, true, M);
  }
  for (const x of edges.filter((k) => !k.by && k.h < 0)) for (let s = 7; s < x.F.L - 3; s += 15) { const c = x.F.P(s, -x.sg * 0.55); if (!inMP(c, low)) continue; stones.push(c); box(M.at(...c), 'stone', T, c, LOW, 0.55, 0.45, 0.62, x.F.ang, [seedAt(c), 2, GUESS, 0], 'top'); }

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
  let gap = 90, cranes = 0; const lifts = [], masts = [];
  for (const x of edges.filter((k) => k.by)) {
    gap += x.F.L; if (gap < 170 || cranes > 4) continue;
    const c = x.F.P(x.F.L * 0.2, -x.sg * 1.2), w = [x.F.d[0], x.F.d[1]], n = x.n, P = (s, t, h) => [c[0] + w[0] * s + n[0] * t, c[1] + w[1] * s + n[1] * t, h], g = [70, 2, GUESS, 0], tip = P(0, 4.4, 6.4), rope = (p, q) => beam(I, 'cloth', T, p, q, 0.05, 0.05, [0, 2, GUESS, 2]);
    if (!inMP(c, deck)) continue;
    gap = 0; cranes++; lifts.push([tip[0], tip[1]]); masts.push([...c, tip[0], tip[1]]); I.at(...c);
    for (const s of [-1.25, 1.25]) beam(I, 'wood', T, P(s, 0, 0), tip, 0.2, 0.2, g);
    beam(I, 'wood', T, P(-1.1, 0.35, 0.95), P(1.1, 0.35, 0.95), 0.24, 0.24, g);
    for (const s of [-0.5, 0.5]) for (const [t, h] of [[0.8, 0], [0, 0.8]]) beam(I, 'wood', T, P(s, 0.35 - t, 0.95 - h), P(s, 0.35 + t, 0.95 + h), 0.07, 0.07, g);
    rope(tip, P(0, -4.5, 0)); rope(tip, P(0, 0.3, 1.05)); rope(tip, [tip[0], tip[1], 1.2]);
    lathe(I, 'cloth', T, [tip[0], tip[1]], 0.4, [[0.001, 0], [0.42, 0.08], [0.5, 0.4], [0.3, 0.75], [0.001, 0.85]], 8, [50, 2, GUESS, 0]);
  }
  const ships = moor(M, I, R, { near, half, low, stairs, stones, lifts });
  return { deck, low, level: LOW, goods: spots, ...ships, cranes: masts };
}

/** The ships along the landing: each where the bank runs straight for its length, clear of the stairs and the cranes, its goods in a
 * heap opposite its plank. Returns what the porters need to know (src/city3d/ostia-work.ts): where each lies and which way it points,
 * how long it is, which way the landing is and how far off its edge, how high its deck and rail are, where the plank and the heap. */
function moor(M, I, R, { near, half, low, stairs, stones, lifts }) {
  const WATER = -3, yard = shipyard(M), out = [], legs = [];
  let len = 0;
  for (let i = 1; i < near.length; i++) { const F = along(near[i - 1], near[i]); legs.push({ F, s: len }); len += F.L; }
  const at = (s) => { const l = legs.findLast((q) => q.s <= s) ?? legs[0]; return { p: l.F.P(s - l.s), d: l.F.d, n: l.F.n }; };
  /** On the water: drawn as if that were at height 0. */
  const afloat = (draw) => { const was = new Map([...M.parts.values()].flat().map((p) => [p, p.n])); draw(); for (const p of [...M.parts.values()].flat()) for (let i = was.get(p) ?? 0; i < p.n; i++) p.pos[i * 3 + 1] += WATER; };
  const clear = (p, r, l) => l.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > r);
  const KINDS = ['ship', 'barge', 'barge', 'ship', 'boat', 'barge', 'boat'];
  let next = 0;
  for (let s = 14; s < len - 14; s += 2) {
    if (s < next) continue;
    const kind = KINDS[out.length % KINDS.length], c = at(s), k = hash(c.p[0], c.p[1], 31), L = kind === 'ship' ? 16 + 3.5 * k : kind === 'barge' ? 14.5 + 3 * k : 5.5 + 1.2 * k, B = L * (kind === 'ship' ? 0.31 : kind === 'barge' ? 0.29 : 0.26);
    // Which side the landing is on; straight, and all of it there.
    const sg = [1, -1].find((g) => inMP([c.p[0] + c.n[0] * g * (half + 2), c.p[1] + c.n[1] * g * (half + 2)], low));
    if (!sg) continue;
    const n = [c.n[0] * sg, c.n[1] * sg], P = (a, b) => [c.p[0] + c.d[0] * a + n[0] * b, c.p[1] + c.d[1] * a + n[1] * b], edge = half - 1.5;
    if (![-0.62, -0.3, 0, 0.3, 0.62].every((t) => { const q = at(s + t * L); return q.d[0] * c.d[0] + q.d[1] * c.d[1] > 0.9995 && inMP(P(t * L, edge + 0.5), low) && inMP(P(t * L, edge + 6), low); })) continue;
    const a0 = kind === 'boat' ? 0 : -0.15 * L, up = hash(c.p[0], s, 33) < 0.5 ? 1 : -1, heap = P(a0 * up + 2.6, edge + 5.4), plank = P(a0 * up, edge);
    if (kind !== 'boat' && (!clear(heap, 5.2, stairs) || !clear(plank, 4.4, stairs) || !clear(plank, 1.1, stones) || !clear(P(0, edge), 7.5, lifts))) continue;
    const q = P(0, edge - B / 2 - 0.4), ang = Math.atan2(c.d[1] * up, c.d[0] * up), D = L * (kind === 'ship' ? 0.17 : 0.115), load = kind === 'ship' ? (k < 0.5 ? 'amphora' : 'sack') : k < 0.62 ? 'sack' : 'amphora';
    M.at(...q);
    afloat(() => {
      if (kind === 'ship') yard.ship(...q, ang, L, 'furled');
      else if (kind === 'boat') yard.boat(...q, ang, L, -0.24);
      else yard.barge(...q, ang, L, (f, top, l, b) => { I.at(...q); for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) { const p = f.P(-0.06 * l + i * 0.52 - (load === 'sack' ? 0 : 0.2), (j - 1) * b * 0.2 + (i % 2) * 0.12); if (hash(p[0], p[1], 34) > 0.78) continue; for (let z = 0; z < (load === 'sack' ? 2 : 1); z++) R.put(load, p, WATER + top + z * 0.33, seedAt(p, z)); } });
    });
    // What has come ashore, or waits to go: a heap on the landing.
    if (kind !== 'boat') { I.at(...heap); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const p = P(a0 * up + 3.4 + i * (load === 'sack' ? 0.6 : 0.4), edge + 5.2 + j * 0.45); if (hash(p[0], p[1], 35) < 0.12) continue; for (let z = 0; z < (load === 'sack' ? 1 + (hash(p[0], p[1], 36) < 0.6 ? 1 : 0) : 1); z++) R.put(load, p, LOW + z * 0.33, seedAt(p, 7 + z)); } }
    out.push({ kind, at: q, ang, L, B, n, d: [c.d[0], c.d[1]], edge: B / 2 + 0.4, deck: WATER + D * (kind === 'ship' ? 0.38 : 0.3), rail: WATER + D * (kind === 'ship' ? 0.6 : 0.62) + 0.06, plank: a0 * up, load });
    next = s + L + 16 + 26 * hash(s, c.p[0], 37);
  }
  // Where one walks along the landing, between the ships and what lies at its back; and places on the open water, for rowing boats.
  const bank = [], ferries = [];
  for (let s = 6, run = null; s < len - 6; s += 9) {
    const c = at(s), sg = [1, -1].find((g) => [0.6, 2.2, 3.4].every((o) => inMP([c.p[0] + c.n[0] * g * (half - 1.5 + o), c.p[1] + c.n[1] * g * (half - 1.5 + o)], low)));
    if (!sg) { run = null; continue; }
    if (!run) bank.push((run = []));
    run.push([c.p[0] + c.n[0] * sg * (half + 0.7), c.p[1] + c.n[1] * sg * (half + 0.7)]);
    if (Math.round(s / 9) % 22 === 9) ferries.push([c.p[0] - c.n[0] * sg * 6, c.p[1] - c.n[1] * sg * 6, Math.atan2(c.d[1], c.d[0])]);
  }
  return { ships: out, bank: bank.filter((l) => l.length > 3), ferries };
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
    // (With its box on the ground, for those who walk round it: the street's side first, the spout behind.)
    made.push({ at: c, box: [P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2 + 0.17), P(-w / 2, d / 2 + 0.17)] });
  };
  for (const x of crossings) {
    const { at: p, d, c, side } = x, n = [d[1], -d[0]];
    for (const [s, t] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const q = [p[0] + d[0] * s * (x.gap + 1.6) + n[0] * t * (c - 0.62), p[1] + d[1] * s * (x.gap + 1.6) + n[1] * t * (c - 0.62)], ang = Math.atan2(d[1], d[0]), ok = [[-1.2, -0.45], [1.2, -0.45], [1.2, 0.45], [-1.2, 0.45]].every(([a, b]) => inMP([q[0] + d[0] * a + n[0] * b, q[1] + d[1] * a + n[1] * b], walk));
      if (!ok || side < 1 || made.some(({ at: m }) => Math.hypot(m[0] - q[0], m[1] - q[1]) < 95) || taken.some((r) => inRing(q, r))) continue;
      basin(q, t > 0 ? ang + Math.PI : ang, 1.9, 0.92, GUESS);
      break;
    }
  }
  return made;
}
