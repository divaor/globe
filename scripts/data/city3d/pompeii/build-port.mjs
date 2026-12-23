#!/usr/bin/env node
// Pompeii in 3D, outside the walls (Phase 4, step 1): the harbour in the lagoon below the town, what stood by the river and on
// the shore, and the ships.
//   node scripts/data/city3d/pompeii/build-port.mjs            (needs Node 24; under a minute; after build-city.mjs, before
//                                                               land.mjs, which keeps the fields and trees clear of it)
//   node scripts/data/city3d/pompeii/build-port.mjs --check    (are its files whole, and made from the land as it is now?)
// Writes public/data/city3d/pompeii/port.json (cards, names, places to go to, the meshes' index) and port.bin (the meshes, as
// mesh.mjs packs them, then the sky's light on every vertex, gzipped).
//
// What is known and what isn't. The lagoon, the shore, the dunes and the river are traced from Aiello and others 2024 (see
// src/city3d/site.ts), who take the lagoon for the likeliest place of the harbour; nobody has found its quays. The places of the
// temple by the shore, of the hamlet on the dunes, of the two villas by the lagoon and of the building of the dining rooms at
// Moregine are theirs too; of the last the court and some of its rooms were dug. All that stands on them here is drawn like
// other Roman harbours and buildings of the time (how sure: 2), and the storehouses, jetties and ships are imagined (3).
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { Meshes, wall, roof, floor, rim, box, beam, lathe, quad, tri, pack } from '../mesh.mjs';
import { diff, inter, square, hash } from '../geom.mjs';
import { frontFrame, fillOpenings, eaves } from '../facade.mjs';

const OUT = 'public/data/city3d/pompeii';
/** The land's shape it was made on, as a short print of site.ts, however its lines end. */
const from = createHash('sha256').update(readFileSync('src/city3d/site.ts', 'utf8').replace(/\r/g, '')).digest('hex').slice(0, 16);
if (process.argv.includes('--check')) {
  const P = JSON.parse(readFileSync(`${OUT}/port.json`)), n = gunzipSync(readFileSync(`${OUT}/port.bin`)).length, want = P.light + P.meshes.reduce((s, m) => s + m.n, 0);
  const bad = [...(P.from === from ? [] : ['the land has changed since it was made']), ...(n === want ? [] : [`port.bin holds ${n} bytes, its index ${want}`])];
  if (bad.length) { console.error(`the harbour: ${bad.join('; ')}. Run node scripts/data/city3d/pompeii/build-port.mjs`); process.exit(1); }
  console.log('the harbour: ok');
  process.exit(0);
}
const { pompeii, SEA, QUAY } = await import('../../../../src/city3d/site.ts'), { PLACES, KINDS, LABELS, SPOTS } = await import('./port-texts.mjs');
const C = JSON.parse(readFileSync(`${OUT}/city.json`));
const site = pompeii('then', 120, C.ring.map(([x, y]) => [x, -y]));
/** The ground at a plan point (x east, y north). */
const ground = (x, y) => site.height(x, -y);
const DUG = 1, LIKE = 2, GUESS = 3;
const M = new Meshes(), clear = [], plants = [], solid = [], decks = [];
/** Notes a ring of plan points as in a walker's way. */
const block = (ring) => solid.push([...ring, ring[0]].map(([x, y]) => [Math.round(x * 10) / 10, Math.round(-y * 10) / 10]));
/** Numbers by chance, fixed by a place. */
const dice = (x, y) => { let i = 0; return () => hash(x, y, 3.7 * ++i); };
const seedAt = (x, y) => Math.floor(hash(x, y, 5) * 255);

// ================================================================== parts
/** A frame: a along its length, b across it to the left. */
const frame = ([cx, cy], ang) => { const u = [Math.cos(ang), Math.sin(ang)]; return { ang, u, P: (a, b) => [cx + u[0] * a - u[1] * b, cy + u[1] * a + u[0] * b] }; };
const rect = (P, a0, a1, b0, b1) => [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)];
const closed = (r) => [[[...r, r[0]]]];
const nrm = (A, B, D) => { const u = B.map((v, i) => v - A[i]), v = D.map((q, i) => q - A[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); return n.map((x) => (n[2] < 0 ? -x : x) / l); };
/** A floor in squares of `cell` metres, so that the light on it can change. */
function tiles(mp, h, mat, e, cell = 3, uvOf) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of mp) for (const [x, y] of p[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  for (let y = y0; y < y1; y += cell) for (let x = x0; x < x1; x += cell) { const part = inter([square(x + cell / 2, y + cell / 2, cell / 2, 0)], mp); if (part.length) floor(M, part, h, mat, 'then', e, uvOf); }
}
/** Raises what `make` draws by dh. */
function lift(dh, make) {
  const was = new Map([...M.parts.values()].flat().map((p) => [p, p.n]));
  make();
  for (const p of [...M.parts.values()].flat()) for (let i = was.get(p) ?? 0; i < p.n; i++) p.pos[i * 3 + 1] += dh;
}
/** Outer walls round a ring (counter-clockwise), with the doors and windows of each side: sides[i] = [{t0, t1, sill, head,
 * kind, shut}]; `both`: their inner faces as well. */
function walls(ring, eave, sides, { seed, cert, both = false, base = -1.2, t = 0.45, mat = 'plaster-out', full = true } = {}) {
  block(ring);
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], ops = sides[i] ?? [];
    wall(M, a, b, { t, base, top: () => eave, openings: ops, mats: ['plaster-in', mat], faces: [1, 0], seed, cert, layer: 'then', caps: false, noTop: true, step: 2.5, mitre: [1, 1, 0], ...(both ? {} : { one: 1 }) });
    if (ops.length) fillOpenings(M, frontFrame(a, d, [d[1], -d[0]], t / 2), ops.filter((q) => q.kind), { floor: 0, seed, cert, full });
  });
}
/** A gabled roof along a, from a0 to a1, b from -hw to hw. */
function gable(P, a0, a1, hw, eave, rise, { seed, cert, over = 0.55, ends = 'plaster-out', step = 6 }) {
  const e = [seed, 2, cert, 0], drop = (rise * over) / hw, n = Math.max(1, Math.round((a1 - a0) / step));
  for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
    const p = a0 - over + ((a1 - a0 + 2 * over) * k) / n, q = a0 - over + ((a1 - a0 + 2 * over) * (k + 1)) / n;
    const c = [[...P(p, s * (hw + over)), eave - drop], [...P(q, s * (hw + over)), eave - drop], [...P(q, 0), eave + rise], [...P(p, 0), eave + rise]];
    quad(M, 'roof', 'then', c, nrm(c[0], c[1], c[2]), [[0, 0], [1, 0], [1, 1], [0, 1]], e);
  }
  for (const [a, s] of [[a0, -1], [a1, 1]]) {
    const o = P(a + s, 0), c = P(a, 0);
    tri(M, ends, 'then', [[...P(a, -hw), eave], [...P(a, hw), eave], [...c, eave + rise]], [o[0] - c[0], o[1] - c[1], 0], [[0, eave], [2 * hw, eave], [hw, eave + rise]], [seed, 0, cert, 0]);
  }
}
const COL = (h, r) => [[r * 1.15, 0], [r, 0.35], [r * 0.86, h - 0.5], [r * 1.25, h - 0.16], [r * 1.25, h]];
const AMPHORA = [[0.05, 0], [0.17, 0.35], [0.2, 0.6], [0.15, 0.82], [0.05, 0.96], [0.055, 1.1]];
/** Amphorae standing close together, na by nb. */
function amphorae(P, a, b, na, nb, h = 0) {
  if (h <= 0) block(rect(P, a - 0.2, a + na * 0.42, b - 0.2, b + nb * 0.37));
  for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const p = P(a + i * 0.42 + (j % 2) * 0.2, b + j * 0.37); lathe(M, 'amphora', 'then', p, h, AMPHORA, 6, [seedAt(...p), 2, GUESS, 0]); }
}
function sacks(P, a, b, n, h = 0) {
  if (h <= 0) block(rect(P, a - 0.4, a + 2.6, b - 0.3, b + 0.5));
  for (let i = 0; i < n; i++) { const p = P(a + (i % 4) * 0.62 + (Math.floor(i / 4) % 2) * 0.25, b + 0.1 * (i % 3)); lathe(M, 'cloth', 'then', p, h + Math.floor(i / 4) * 0.34, [[0.001, 0], [0.26, 0.03], [0.32, 0.17], [0.26, 0.32], [0.001, 0.36]], 8, [seedAt(...p), 2, GUESS, 0], 1.25, 0.8, i); }
}
function timber(P, a, b, L, rows, h = 0) {
  block(rect(P, a - L / 2, a + L / 2, b - 0.2, b + 1.6));
  for (let j = 0; j < rows; j++) for (let i = 0; i < 5 - j; i++) { const o = b + (i + j / 2) * 0.34, z = h + 0.16 + j * 0.29; beam(M, 'wood', 'then', [...P(a - L / 2, o), z], [...P(a + L / 2 + 0.3 * (i % 2), o), z], 0.3, 0.3, [40 + i * 30, 2, GUESS, 0]); }
}

// ================================================================== ships
/** A hull, `L` long and `B` broad: high stem and stern, round belly; open inside, or with a deck at `deck` (from the keel). */
function hull(c, ang, L, B, D, { h, seed, cert = GUESS, deck = null, rise = 0.55, wales = 2 }) {
  const f = frame(c, ang), [S, K] = L > 12 ? [18, 6] : [12, 4], e = [seed, 2, cert, 0];
  // At t from the stern (-1) to the bow (1): half the breadth, the keel's height, the rail's.
  const wide = (t) => (B / 2) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), t < 0 ? 2.6 : 2.2)), 0.62), keel = (t) => D * 0.95 * Math.pow(Math.abs(t), 4), rail = (t) => D * (1 + rise * Math.pow(Math.abs(t), t < 0 ? 2.2 : 2.8));
  const point = (t, k, inn) => {
    const q = k / K, w = Math.max(0.03, wide(t) - inn), lo = keel(t) + inn, y = lo + (rail(t) - lo) * Math.pow(q, 1.35), x = w * Math.sin((Math.min(1, 0.12 + q * 1.02) * Math.PI) / 2) * (k ? 1 : 0.02);
    return [(t * L) / 2 * (1 + 0.05 * q * Math.abs(t)), x, y];
  };
  const at = (t, k, s, inn) => { const [a, b, y] = point(t, k, inn); return [...f.P(a, s * b), h + y]; };
  const normal = (P4, out) => {
    const u = P4[1].map((v, i) => v - P4[0][i]), v = P4[3].map((q, i) => q - P4[0][i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, g = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? -1 : 1;
    return n.map((x) => (x * g) / l);
  };
  for (let i = 0; i < S; i++) {
    const t0 = -1 + (2 * i) / S, t1 = -1 + (2 * (i + 1)) / S, mid = f.P(((t0 + t1) * L) / 4, 0);
    for (const s of [-1, 1]) {
      for (let k = 0; k < K; k++) for (const inn of [0, 0.07]) {
        const P4 = [at(t0, k, s, inn), at(t1, k, s, inn), at(t1, k + 1, s, inn), at(t0, k + 1, s, inn)], m = [0, 1, 2].map((q) => (P4[0][q] + P4[2][q]) / 2), o = [m[0] - mid[0], m[1] - mid[1], m[2] - (h + D * 1.2)];
        quad(M, 'wood', 'then', P4, normal(P4, inn ? o.map((v) => -v) : o), [[(t0 * L) / 2, k * 0.4], [(t1 * L) / 2, k * 0.4], [(t1 * L) / 2, k * 0.4 + 0.4], [(t0 * L) / 2, k * 0.4 + 0.4]], e);
      }
      quad(M, 'wood', 'then', [at(t0, K, s, 0), at(t1, K, s, 0), at(t1, K, s, 0.07), at(t0, K, s, 0.07)], [0, 0, 1], [[0, 0], [1, 0], [1, 0.1], [0, 0.1]], e);
      // The wales: thicker planks along the side.
      for (let w = 0; w < wales; w++) { const k = K - 0.35 - w * 1.1; beam(M, 'wood', 'then', at(t0, k, s, -0.03), at(t1, k, s, -0.03), 0.07, 0.14, [(seed + 60) % 255, 2, cert, 0]); }
      if (deck !== null && Math.abs(t0 + t1) < 1.86) {
        const y = (t) => Math.max(deck, keel(t) + 0.1), w = (t) => Math.max(0.02, wide(t) * 0.97);
        quad(M, 'wood', 'then', [[...f.P((t0 * L) / 2, 0), h + y(t0)], [...f.P((t1 * L) / 2, 0), h + y(t1)], [...f.P((t1 * L) / 2, s * w(t1)), h + y(t1)], [...f.P((t0 * L) / 2, s * w(t0)), h + y(t0)]], [0, 0, 1], [[(t0 * L) / 2, 0], [(t1 * L) / 2, 0], [(t1 * L) / 2, w(t1)], [(t0 * L) / 2, w(t0)]], [(seed + 90) % 255, 2, cert, 0]);
      }
    }
  }
  return { f, wide, rail, keel };
}
/** A merchant ship of the time (corbita): decked, a mast with a square sail, a small foremast leaning out, two steering
 * oars, a goose's head at the stern, a deckhouse. sail: 'furled' or 'set'. The water is at height 0. */
function ship(x, y, ang, L, sail) {
  const cert = GUESS, seed = seedAt(x, y), B = L * 0.31, D = L * 0.17, e = [seed, 2, cert, 0], deck = D * 0.82, base = -D * 0.44;
  const { f, rail, wide } = hull([x, y], ang, L, B, D, { h: base, seed, cert, deck, wales: 3 });
  // The deckhouse aft, and the hatch.
  const top = base + deck;
  box(M, 'wood', 'then', f.P(-L * 0.3, 0), top, L * 0.16, B * 0.5, 1.5, ang, [(seed + 30) % 255, 2, cert, 0]);
  box(M, 'wood', 'then', f.P(-L * 0.3, 0), top + 1.5, L * 0.18, B * 0.58, 0.1, ang, e);
  box(M, 'wood', 'then', f.P(-L * 0.02, 0), top, L * 0.13, B * 0.36, 0.28, ang, [(seed + 60) % 255, 2, cert, 0]);
  // The mast, its stays, the yard: two spars lashed together, turned a little.
  const H = L * 0.78, ma = L * 0.09, my = top + H * 0.82, W = L * 0.62;
  lathe(M, 'wood', 'then', f.P(ma, 0), top, [[0.19, 0], [0.17, H * 0.5], [0.09, H]], 8, e);
  const rope = (p, q) => beam(M, 'cloth', 'then', p, q, 0.04, 0.04, [90, 2, cert, 2]), head = [...f.P(ma, 0), top + H * 0.95];
  rope(head, [...f.P(L * 0.5, 0), base + rail(1)]); rope(head, [...f.P(-L * 0.47, 0), base + rail(-0.95)]);
  for (const s of [-1, 1]) for (const k of [-1.2, 0, 1.2]) rope(head, [...f.P(ma + k, s * wide(0.18) * 0.98), base + rail(0.18)]);
  const turn = sail === 'set' ? 0.35 : 0.12, ya = (k) => f.P(ma + 0.25 + k * Math.sin(turn), k * Math.cos(turn));
  for (const s of [-1, 1]) beam(M, 'wood', 'then', [...ya(0), my], [...ya((s * W) / 2), my + 0.25], 0.16, 0.16, e);
  if (sail === 'furled') {
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const a = (s * W * k) / 12.6, b = (s * W * (k + 1)) / 12.6, r = 0.42 - 0.03 * k; beam(M, 'cloth', 'then', [...ya(a), my - 0.28 + 0.04 * k], [...ya(b), my - 0.25 + 0.04 * k], r, r * 0.9, [seed, 2, cert, 0]); }
  } else {
    const n = 10, m = 7, drop = H * 0.62;
    const cloth = (i, j) => { const u = -1 + (2 * i) / n, v = j / m, belly = L * 0.1 * (1 - u * u * 0.8) * Math.sin(Math.min(1, v * 1.06) * Math.PI * 0.93), p = ya(((u * W) / 2) * (0.98 - 0.04 * v)); return [p[0] + f.u[0] * belly, p[1] + f.u[1] * belly, my - 0.05 + 0.25 * Math.abs(u) - drop * v]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) quad(M, 'cloth', 'then', [cloth(i, j), cloth(i + 1, j), cloth(i + 1, j + 1), cloth(i, j + 1)], [f.u[0], f.u[1], 0.1], [[(i * W) / n, j], [((i + 1) * W) / n, j], [((i + 1) * W) / n, j + 1], [(i * W) / n, j + 1]], [seed, 2, cert, 0]);
    for (const u of [0, n]) rope(cloth(u, m), [...f.P(-L * 0.2, u ? wide(-0.4) : -wide(-0.4)), base + rail(-0.4)]);
  }
  // The foremast, leaning forward over the bow.
  beam(M, 'wood', 'then', [...f.P(L * 0.36, 0), top], [...f.P(L * 0.52, 0), top + H * 0.34], 0.13, 0.13, e);
  // The goose's head at the stern; the steering oars.
  const st = base + rail(-1), neck = [[-0.5, 0], [-0.54, 0.7], [-0.53, 1.35], [-0.48, 1.8], [-0.44, 1.75]];
  for (let k = 1; k < neck.length; k++) beam(M, 'plaster-in', 'then', [...f.P(neck[k - 1][0] * L, 0), st - 0.2 + (neck[k - 1][1] * L) / 18], [...f.P(neck[k][0] * L, 0), st - 0.2 + (neck[k][1] * L) / 18], 0.3 - 0.04 * k, 0.3 - 0.04 * k, [0, 2, cert, 0]);
  for (const s of [-1, 1]) {
    beam(M, 'wood', 'then', [...f.P(-L * 0.4, s * (wide(-0.8) + 0.25)), base + rail(-0.8) + 0.6], [...f.P(-L * 0.47, s * (wide(-0.8) + 0.5)), -0.5], 0.12, 0.12, e);
    beam(M, 'wood', 'then', [...f.P(-L * 0.45, s * (wide(-0.8) + 0.42)), 0.5], [...f.P(-L * 0.48, s * (wide(-0.8) + 0.55)), -0.9], 0.55, 0.07, e);
  }
}
/** A fisherman's boat, as the one found on the beach of Herculaneum (9 m long): benches, oars laid in. */
function boat(x, y, ang, L, h, cert = LIKE) {
  const seed = seedAt(x, y), B = L * 0.26, D = L * 0.115, { f, wide } = hull([x, y], ang, L, B, D, { h, seed, cert, rise: 0.7, wales: 1 });
  for (const t of [-0.5, -0.15, 0.2, 0.5]) box(M, 'wood', 'then', f.P((t * L) / 2, 0), h + D * 0.72, 0.24, wide(t) * 1.9, 0.05, ang, [(seed + 40) % 255, 2, cert, 0]);
  for (const s of [-0.12, 0.14]) beam(M, 'wood', 'then', [...f.P(-L * 0.34, s * B), h + D * 0.84], [...f.P(L * 0.3, s * B * 1.6), h + D * 0.86], 0.06, 0.06, [(seed + 80) % 255, 2, cert, 0]);
}

// ================================================================== the harbour
/** The quay's top: 1.5 m over the water. */
const DECK = SEA.then + QUAY + 0.15;
{
  M.group('quay', -60, -462, DECK);
  const line = [[-300, -445], [-132, -445], [-132, -487], [178, -487]], e = [30, 2, GUESS, 0];
  const paving = [[[[-300, -445], [-132, -445], [-132, -487], [178, -487], [178, -477.5], [-122.5, -477.5], [-122.5, -435.5], [-300, -435.5], [-300, -445]]]];
  // (Blocks of lava, as in the streets; told that it lies 1.15 m from a street's middle, where there are no ruts.)
  tiles(paving, 0, 'paving', e, 4, () => [1.15, 0]);
  decks.push(paving[0][0].map(([x, y]) => [x, -y]));
  rim(M, paving, -0.7, 0, 'ashlar', 'then', [30, 0, GUESS, 0], true);
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], out = [d[1], -d[0]], ang = Math.atan2(d[1], d[0]);
    const at = (s, o) => [a[0] + d[0] * s + out[0] * o, a[1] + d[1] * s + out[1] * o];
    // The face of the quay, in big blocks, down into the water; the coping on it.
    for (let s = 0; s < L; s += 6) for (const [h0, h1] of [[-3.2, -1.1], [-1.1, 0]]) { const s1 = Math.min(L, s + 6); quad(M, 'ashlar', 'then', [[...at(s, 0), h0], [...at(s1, 0), h0], [...at(s1, 0), h1], [...at(s, 0), h1]], [...out, 0], [[s, h0], [s1, h0], [s1, h1], [s, h1]], [30, 0, GUESS, 0]); }
    for (let s = 0.9; s < L - 0.6; s += 1.8) box(M, 'stone', 'then', at(s, -0.26), -0.12, 1.77, 0.72, 0.24, ang, [Math.floor(hash(s, i) * 255), 2, GUESS, 0]);
    // Mooring stones, jutting out in pairs; and bollards.
    for (let s = 9; s < L - 4; s += 17) for (const k of [-0.28, 0.28]) box(M, 'stone', 'then', at(s + k, 0.3), -0.62, 0.3, 0.7, 0.44, ang, [20, 2, GUESS, 0]);
    for (let s = 17; s < L - 4; s += 17) lathe(M, 'stone', 'then', at(s, -1.5), 0, [[0.26, 0], [0.22, 0.5], [0.27, 0.62], [0.2, 0.74], [0.001, 0.76]], 9, [20, 2, GUESS, 0]);
  }
  // Jetties of timber.
  for (const [x, y, long] of [[-262, -445, 22], [-36, -487, 26], [96, -487, 24]]) {
    for (let k = 0; k * 1.5 < long; k++) box(M, 'wood', 'then', [x, y - 0.75 - k * 1.5], -0.36, 2.8, 1.46, 0.09, 0, [60 + ((k * 37) % 90), 2, GUESS, 0]);
    for (const s of [-1.1, 1.1]) {
      beam(M, 'wood', 'then', [x + s, y, -0.47], [x + s, y - long, -0.47], 0.2, 0.22, [50, 2, GUESS, 0]);
      for (let k = 0; k <= long / 4.4; k++) lathe(M, 'wood', 'then', [x + s * 1.18, y - 0.4 - k * 4.35], -3.6, [[0.13, 0], [0.13, 3.7 + (k % 2) * 0.35], [0.001, 3.72 + (k % 2) * 0.35]], 7, [40, 2, GUESS, 0]);
    }
  }
  // What was landed and what waits to go: wine in jars, grain in sacks, timber; two cranes.
  const { P } = frame([0, 0], 0), low = -0.15;
  for (const [a, b, n, m] of [[-236, -431, 9, 4], [-172, -430.4, 7, 3], [-84, -473, 10, 4], [-12, -472.6, 8, 5], [64, -473, 9, 3], [132, -472.8, 7, 4], [-30, -481, 5, 3]]) amphorae(P, a, b, n, m, b < -477 ? 0 : low);
  for (const [a, b, n] of [[-206, -431, 11], [-60, -472, 12], [40, -472, 9], [104, -480, 8]]) sacks(P, a, b, n, b < -477 ? 0 : low);
  timber(P, -276, -431, 6, 3, low); timber(P, 160, -473, 7, 4, low); timber(P, 14, -482, 5, 2);
  for (const [x, y] of [[-150, -442], [70, -484]]) {
    // Two legs that meet over the edge, a stay behind, a drum with bars between the legs, the rope and its load.
    const tip = [x, y - 3.4, 6.4], g = [70, 2, GUESS, 0], rope = (p, q) => beam(M, 'cloth', 'then', p, q, 0.05, 0.05, [0, 2, GUESS, 2]);
    for (const s of [-1, 1]) beam(M, 'wood', 'then', [x + s * 1.25, y + 0.4, 0], tip, 0.2, 0.2, g);
    beam(M, 'wood', 'then', [x - 1.15, y + 0.2, 0.95], [x + 1.15, y + 0.2, 0.95], 0.24, 0.24, g);
    for (const s of [-0.5, 0.5]) for (const r of [0, 1.57]) beam(M, 'wood', 'then', [x + s, y + 0.2 - Math.cos(r) * 0.8, 0.95 - Math.sin(r) * 0.8], [x + s, y + 0.2 + Math.cos(r) * 0.8, 0.95 + Math.sin(r) * 0.8], 0.07, 0.07, g);
    rope(tip, [x, y + 6, 0]); rope(tip, [x, y + 0.1, 1.05]); rope(tip, [tip[0], tip[1], 2.2]);
    lathe(M, 'cloth', 'then', [tip[0], tip[1]], 1.4, [[0.001, 0], [0.42, 0.08], [0.5, 0.4], [0.3, 0.75], [0.001, 0.85]], 8, [50, 2, GUESS, 0]);
  }

  /** A storehouse along the quay: x0 to x1, its front at y (facing south), `W` deep; big doors, some open, slits above. */
  const store = (x0, x1, y, W) => {
    const L = x1 - x0, cx = (x0 + x1) / 2, seed = seedAt(cx, y), rnd = dice(cx, y), f = frame([cx, y + W / 2], 0), eave = 5.6, ring = rect(f.P, -L / 2, L / 2, -W / 2, W / 2), n = Math.round(L / 9.5), front = [], back = [];
    for (let k = 0; k < n; k++) {
      const c = (L * (k + 0.5)) / n, open = rnd() < 0.4;
      front.push({ t0: c - 1.45, t1: c + 1.45, sill: 0, head: 3.3, ...(open ? {} : { kind: 'door', shut: true }) });
      for (const s of [-2.6, 2.6]) front.push({ t0: c + s - 0.22, t1: c + s + 0.22, sill: 3.7, head: 4.7 });
      back.push({ t0: c - 0.25, t1: c + 0.25, sill: 3.5, head: 4.6 });
    }
    walls(ring, eave, [front, [], back, []], { seed, cert: GUESS, both: true });
    tiles(closed(ring), 0.02, 'floor', [seed, 2, GUESS, 0], 5);
    // Buttresses between the doors, the eaves, the roof on its beams.
    for (let k = 0; k <= n; k++) box(M, 'plaster-out', 'then', f.P(-L / 2 + (L * k) / n, -W / 2 - 0.42), -0.6, 0.6, 0.45, eave - 0.2, 0, [seed, 0, GUESS, 0]);
    eaves(M, frontFrame(ring[0], [1, 0], [0, -1], 0.22), 0, L, { h: eave, tEdge: 0, over: 0.55, slope: 0.34, seed, cert: GUESS, every: 1.1 });
    gable(f.P, -L / 2, L / 2, W / 2, eave, W * 0.17, { seed, cert: GUESS });
    for (let k = 1; k < n; k++) beam(M, 'wood', 'then', [...f.P(-L / 2 + (L * k) / n, -W / 2), eave - 0.1], [...f.P(-L / 2 + (L * k) / n, W / 2), eave - 0.1], 0.3, 0.36, [seed, 2, GUESS, 0]);
    // Jars and sacks inside the doors that stand open.
    front.filter((q) => q.sill === 0 && !q.kind).forEach((q, k) => { const a = -L / 2 + q.t0; if (k % 2) sacks(f.P, a - 1.4, -W / 2 + 4.6, 9, 0.02); else amphorae(f.P, a - 0.8, -W / 2 + 4.2, 8, 3, 0.02); });
    clear.push(...[-1, 0, 1].map((k) => [cx + (k * L) / 3, -(y + W / 2), Math.hypot(L / 6, W / 2) + 1]));
  };
  store(-294, -226, -424, 25); store(-216, -148, -424, 25); store(-112, -42, -462, 26); store(-32, 38, -462, 26); store(48, 118, -462, 26);

  // A row of taverns and ship chandlers' shops where the road from the Stabiae Gate comes down.
  const uw = 7.4, ud = 11, uy = -460;
  for (let k = 0; k < 7; k++) {
    const x = 128 + k * uw, seed = seedAt(x, uy), c = [x + uw / 2, uy + ud / 2], f = frame(c, 0), ring = rect(f.P, -uw / 2, uw / 2, -ud / 2, ud / 2), up = k % 3 === 1 ? 6.6 : 4.4, g = [seed, 2, GUESS, 0];
    const front = [{ t0: 0.9, t1: 4.6, sill: 0, head: 2.9 }, { t0: 5.5, t1: 6.5, sill: 0, head: 2.4, kind: 'door', shut: true }, ...(up > 5 ? [1.6, 5].map((t) => ({ t0: t, t1: t + 0.7, sill: 4.4, head: 5.4, kind: 'window' })) : [])];
    walls(ring, up, [front, [], [], []], { seed, cert: GUESS, both: true });
    tiles(closed(ring), 0.02, 'floor', g, 3.7); floor(M, closed(ring), 3.4, 'wood', 'then', g, undefined, true);
    gable(frame(c, Math.PI / 2).P, -ud / 2, ud / 2, uw / 2, up, 1.1, { seed, cert: GUESS, over: 0.3 });
    if (k % 2) amphorae(f.P, -2.2, -ud / 2 + 3.4, 6, 3, 0.02);
    else {
      box(M, 'counter', 'then', f.P(-1.3, -ud / 2 + 0.75), 0, 2.7, 0.62, 0.95, 0, g);
      for (const a of [-2.1, -1.3, -0.5]) lathe(M, 'jar', 'then', f.P(a, -ud / 2 + 0.75), 0.9, [[0.2, 0], [0.24, 0.05], [0.19, 0.07], [0.17, 0.03]], 9, g);
    }
    // An awning on two poles over the front.
    if (k % 3 === 2) continue;
    const a0 = f.P(-uw / 2 + 0.6, -ud / 2 - 0.2), a1 = f.P(uw / 2 - 2, -ud / 2 - 0.2), b0 = [a0[0], a0[1] - 2.6], b1 = [a1[0], a1[1] - 2.6];
    quad(M, 'cloth', 'then', [[...a0, 3.15], [...a1, 3.15], [...b1, 2.35], [...b0, 2.35]], nrm([...a0, 3.15], [...a1, 3.15], [...b1, 2.35]), [[0, 0], [4.8, 0], [4.8, 2.7], [0, 2.7]], [seed, 2, GUESS, k % 4]);
    for (const p of [b0, b1]) beam(M, 'wood', 'then', [...p, -0.15], [...p, 2.4], 0.08, 0.08, g);
  }
  clear.push([141, 454, 15], [166, 454, 15]);
}
// The ships: at the quay, at anchor in the lagoon, one coming in from the sea.
M.group('ships', -40, -540, SEA.then);
const SHIPS = [[-196, -449.3, 0.02, 19], [-88, -491.6, Math.PI + 0.02, 22], [36, -491, 0, 17], [132, -491.2, Math.PI, 18], [-20, -585, 2.5, 20], [-232, -560, 0.9, 16]], COMING = [-1010, -860, 0.28, 24];
for (const [x, y, a, L] of SHIPS) ship(x, y, a, L, 'furled');
for (const [x, y, a] of [[-258.6, -455, 1.5], [-265.8, -459, 1.65], [-32.2, -499, 1.55], [-40.2, -505, 1.6], [92, -498, 1.5], [99.6, -503, 1.62], [70, -560, 0.4], [-120, -600, 2.2], [150, -640, 1.1], [-360, -640, 0.6], [-440, -560, 1.9]]) boat(x, y, a, 6.6 + 2 * hash(x, y), -0.32);
M.group('sea', -900, -900, SEA.then);
ship(...COMING, 'set');
for (const [x, y, a] of [[-905, -1010, 0.7], [-1080, -640, 2], [-760, -1040, 2.6]]) boat(x, y, a, 7.5, -0.34);

// ================================================================== houses round a court
/** A building round a court with a colonnade: `L` along, `W` across, the court `cl` by `cw`; the rooms behind it open to it
 * (`rooms`: dining rooms with their couches) or shut. The front, with the door, looks along -b. */
function court([x, y], ang, L, W, cl, cw, { h, eave = 4.4, walk = 3, rooms = false, cert = LIKE, known = LIKE, name }) {
  M.group(name, x, y, h);
  const f = frame([x, y], ang), seed = seedAt(x, y), e = [seed, 2, cert, 0], ek = [seed, 2, known, 0], around = (a, b) => rect(f.P, -a, a, -b, b);
  const ring = around(L / 2, W / 2), inner = around(cl / 2, cw / 2), step = around(cl / 2 + walk, cw / 2 + walk), side = (r, i) => { const a = r[i], b = r[(i + 1) % 4], len = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, len, d: [(b[0] - a[0]) / len, (b[1] - a[1]) / len] }; };
  const win = (len, n, sill = 2.4) => Array.from({ length: n }, (_, k) => ({ t0: (len * (k + 0.5)) / n - 0.35, t1: (len * (k + 0.5)) / n + 0.35, sill, head: sill + 0.8 }));
  walls(ring, eave, [[...win(L, 6).filter((q) => Math.abs((q.t0 + q.t1) / 2 - L / 2) > 3), { t0: L / 2 - 1.3, t1: L / 2 + 1.3, sill: 0, head: 3, kind: 'door', shut: true }], win(W, 4), win(L, 7), win(W, 4)], { seed, cert, both: true });
  // The wall behind the colonnade, with the rooms' doors, or the dining rooms wide open.
  const count = (len) => Math.max(1, Math.round(len / 6.6));
  for (let i = 0; i < 4; i++) {
    const { a, b, len, d } = side(step, i), n = count(len);
    const ops = !rooms ? win(len, Math.round(len / 2.6)).map((q, k) => (k % 2 ? { ...q, sill: 0, head: 2.2, kind: 'door', shut: true } : q))
      : i ? Array.from({ length: n }, (_, k) => ({ t0: (len * (k + 0.5)) / n - 1.9, t1: (len * (k + 0.5)) / n + 1.9, sill: 0, head: 3.3 })) : [{ t0: len / 2 - 1.3, t1: len / 2 + 1.3, sill: 0, head: 3 }];
    wall(M, a, b, { t: 0.4, base: 0, top: () => eave, openings: ops, mats: ['plaster-in', 'plaster-in'], faces: [1, 1], seed, cert, layer: 'then', caps: false, noTop: true, step: 2 });
    if (!rooms) fillOpenings(M, frontFrame(a, d, [-d[1], d[0]], 0.2), ops.filter((q) => q.kind), { floor: 0, seed, cert, full: false });
  }
  const band = diff(closed(ring), closed(inner));
  roof(M, band, { eave, slope: 0.3, cap: 7, cell: 2.4, over: 0.5, mat: 'roof', layer: 'then', seed, cert: LIKE, frame: { o: f.P(-L / 2, -W / 2), u: f.u, cu: L / Math.round(L / 2.4), cv: W / Math.round(W / 2.4) }, corner: () => true });
  floor(M, band, eave - 0.03, 'wood', 'then', e, undefined, true);
  tiles(band, 0.02, 'floor', ek, 2.6);
  tiles(closed(inner), -0.06, 'garden', ek, 4);
  rim(M, closed(inner), -0.3, 0.02, 'stone', 'then', ek, false);
  // The columns at the court's edge, and the beam on them.
  for (let i = 0; i < 4; i++) {
    const { a, b, len, d } = side(inner, i), n = Math.max(2, Math.round(len / 2.7));
    for (let k = 0; k < n; k++) lathe(M, 'column', 'then', [a[0] + (d[0] * len * k) / n, a[1] + (d[1] * len * k) / n], 0.02, COL(eave - 0.55, 0.23), 9, ek);
    beam(M, 'plaster-in', 'then', [...a, eave - 0.3], [...b, eave - 0.3], 0.42, 0.5, e);
  }
  if (rooms) {
    // The walls between the rooms, from the colonnade's wall to the outer one, and three couches in each room.
    for (let i = 1; i < 4; i++) {
      const { a, len, d } = side(step, i), out = [d[1], -d[0]], n = count(len), deep = (i % 2 ? L - cl : W - cw) / 2 - walk, an = Math.atan2(d[1], d[0]), at = (s, q) => [a[0] + d[0] * s + out[0] * q, a[1] + d[1] * s + out[1] * q];
      for (let k = 0; k <= n; k++) wall(M, at((len * k) / n, 0.2), at((len * k) / n, deep), { t: 0.35, base: 0, top: () => eave, mats: ['plaster-in', 'plaster-in'], faces: [1, 1], seed: (seed + k * 53) % 255, cert, layer: 'then', caps: false, noTop: true, step: 2 });
      for (let k = 0; k < n; k++) {
        const c = (len * (k + 0.5)) / n, w = Math.min(2.3, len / n / 2 - 1.1), q0 = Math.max(1.6, deep - 5.4);
        for (const s of [-1, 1]) box(M, 'plaster-in', 'then', at(c + s * (w + 0.3), (q0 + deep) / 2), 0.02, 1.35, deep - q0 - 0.3, 0.55, an, ek);
        box(M, 'plaster-in', 'then', at(c, deep - 0.95), 0.02, 2 * w - 0.7, 1.35, 0.55, an, ek);
        lathe(M, 'marble', 'then', at(c, deep - 2.9), 0.02, [[0.3, 0], [0.09, 0.08], [0.08, 0.6], [0.48, 0.64], [0.48, 0.7], [0.001, 0.7]], 12, ek);
      }
    }
    // In the court a basin.
    const outer = closed(around(cl * 0.2, cw * 0.17)), pool = closed(around(cl * 0.2 - 0.35, cw * 0.17 - 0.35)), g = [seed, 0, LIKE, 0];
    floor(M, diff(outer, pool), 0.24, 'ashlar', 'then', g); floor(M, pool, 0.12, 'water', 'then', g);
    rim(M, outer, -0.1, 0.24, 'ashlar', 'then', g, true); rim(M, pool, 0, 0.24, 'ashlar', 'then', g, false);
  }
  for (const [a, b] of [[-0.36, -0.34], [0.36, 0.34], [-0.36, 0.34], [0.36, -0.34], [0, 0.4], [0, -0.4]]) { const p = f.P(a * cl, b * cw); plants.push([Math.round(p[0] * 10) / 10, Math.round(-p[1] * 10) / 10, rooms ? 'laurel' : 'oleander', 0.62]); }
  clear.push([x, -y, Math.hypot(L, W) / 2 + 2]);
}
const above = (x, y, r = 14) => Math.max(...[[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([a, b]) => ground(x + a, y + b))) + 0.12;
court([386, -776], 0.33, 45, 35, 19, 13, { h: above(386, -776), rooms: true, known: DUG, name: 'moregine' });
court([283, -494], 0.05, 32, 30, 12, 10, { h: above(283, -494), name: 'villaA' });
court([-496, -447], 0.1, 32, 26, 12, 8, { h: above(-496, -447, 10), name: 'villaB' });

// ================================================================== the temple by the shore, the hamlet on the dunes
{
  // Facing the sea: a podium with steps up to it, four columns, the room of the god.
  const [x, y] = [-869, -741], ang = Math.atan2(-0.35, -1), h = above(x, y, 9), f = frame([x, y], ang), e = [0, 2, LIKE, 0], es = [0, 0, LIKE, 0], top = 1.5, H = 5.6, L = 17, W = 9.4;
  M.group('neptune', x, y, h);
  const pod = closed(rect(f.P, -L / 2, L / 2 - 2.4, -W / 2, W / 2));
  rim(M, pod, -1.6, top, 'ashlar', 'then', es, true); tiles(pod, top, 'slabs', e, 3);
  for (let k = 0; k < 7; k++) box(M, 'ashlar', 'then', f.P(L / 2 - 2.4 + (6 - k) * 0.34 + 0.17, 0), -1, 0.34, W * 0.74, 1 + ((k + 1) * top) / 7.5, ang, e);
  const cb = L / 2 - 6.6;
  block(rect(f.P, -L / 2, L / 2 - 2.4, -W / 2, W / 2)); block(rect(f.P, L / 2 + 4.7, L / 2 + 6.1, -1.2, 1.2));
  for (const [a, b] of [[3.1, -1], [3.1, -0.36], [3.1, 0.36], [3.1, 1], [5.2, -1], [5.2, 1]]) lathe(M, 'column', 'then', f.P(L / 2 - a, b * (W / 2 - 0.8)), top, COL(H, 0.36), 12, e);
  walls(rect(f.P, -L / 2 + 0.5, cb, -W / 2 + 0.6, W / 2 - 0.6), top + H, [], { seed: 128, cert: LIKE, base: top });
  quad(M, 'wood', 'then', [[...f.P(cb + 0.25, -1.15), top], [...f.P(cb + 0.25, 1.15), top], [...f.P(cb + 0.25, 1.15), top + 3.8], [...f.P(cb + 0.25, -1.15), top + 3.8]], [f.u[0], f.u[1], 0], [[0, 0], [2.3, 0], [2.3, 3.8], [0, 3.8]], e);
  const ent = closed(rect(f.P, -L / 2 + 0.2, L / 2 - 2.6, -W / 2 + 0.3, W / 2 - 0.3));
  rim(M, ent, top + H, top + H + 0.95, 'marble', 'then', es, true); floor(M, ent, top + H, 'marble', 'then', e, undefined, true);
  gable(f.P, -L / 2 + 0.2, L / 2 - 2.6, W / 2 - 0.3, top + H + 0.95, 1.9, { seed: 40, cert: LIKE, over: 0.35, ends: 'marble', step: 4 });
  box(M, 'marble', 'then', f.P(L / 2 + 5.4, 0), -0.6, 1.3, 2.3, 1.75, ang, e); // the altar
  clear.push([x, -y, 18]);
}
{
  const rnd = dice(-449, 1227), base = ground(-440, -1228);
  M.group('pagus', -440, -1228, base);
  // Along a lane on the back of the dune, fishermen's houses and sheds, one or two rooms deep.
  for (let k = 0; k < 13; k++) {
    const t = k / 12, s = k % 2 ? 1 : -1, cx = -500 + 110 * t + s * 9.5, cy = -1120 - 215 * t + s * 5, ang = -1.1 + 0.16 * (rnd() - 0.5) + (s > 0 ? Math.PI : 0), L = 8.5 + 5 * rnd(), W = 6.4 + 2.2 * rnd(), eave = 2.7 + 0.6 * rnd(), seed = seedAt(cx, cy);
    lift(above(cx, cy, 5) - base, () => {
      const f = frame([cx, cy], ang);
      walls(rect(f.P, -L / 2, L / 2, -W / 2, W / 2), eave, [[], [], [{ t0: L * 0.3 - 0.55, t1: L * 0.3 + 0.55, sill: 0, head: 2.1, kind: 'door', shut: true }, { t0: L * 0.7 - 0.35, t1: L * 0.7 + 0.35, sill: 1.1, head: 1.9, kind: 'window' }], []], { seed, cert: LIKE });
      gable(f.P, -L / 2, L / 2, W / 2, eave, W * 0.2, { seed, cert: LIKE, over: 0.4 });
      if (k % 3 === 0) amphorae(f.P, -L / 2 + 0.6, W / 2 + 0.5, 4, 2);
    });
    clear.push([cx, -cy, Math.hypot(L, W) / 2 + 2]);
  }
  // Boats drawn up on the sand, below it and by the end of the Marina road and the temple; nets on their poles.
  const beach = (name, x0, y0, x1, y1, n) => {
    M.group(name, (x0 + x1) / 2, (y0 + y1) / 2, SEA.then);
    for (let k = 0; k < n; k++) {
      const y = y0 + ((y1 - y0) * (k + 0.5)) / n;
      // To where the sand is about 0.8 m over the water, from the sea's side.
      let x = x0 + ((x1 - x0) * (k + 0.5)) / n - 90;
      while (ground(x, y) < SEA.then + 0.8 && x < x0 + 160) x += 0.5;
      boat(x, y, 0.35 + 0.5 * (hash(x, y) - 0.5) + (hash(y, x) < 0.3 ? Math.PI : 0), 7 + 2.2 * hash(k, x), ground(x, y) - SEA.then - 0.14);
      if (k % 2 === 0) continue;
      const g = ground(x + 11, y + 6) - SEA.then, nx = x + 11, e = [60, 2, LIKE, 0];
      for (const s of [0, 3.2, 6.4]) beam(M, 'wood', 'then', [nx, y + 3 + s, g - 0.4], [nx, y + 3 + s, g + 1.7], 0.07, 0.07, e);
      for (const s of [0, 3.2]) quad(M, 'cloth', 'then', [[nx, y + 3 + s, g + 1.6], [nx, y + 6.2 + s, g + 1.6], [nx + 0.3, y + 6 + s, g + 0.35], [nx + 0.3, y + 3.2 + s, g + 0.35]], [1, 0, 0], [[0, 0], [3.2, 0], [3.2, 1.2], [0, 1.2]], [60, 2, LIKE, 2]);
    }
  };
  beach('boats1', -560, -1130, -500, -1330, 9); beach('boats2', -1030, -300, -960, -420, 5); beach('boats3', -930, -640, -900, -700, 2);
}

// ================================================================== the sky's light on every vertex
/** By rays through what stands near, out to 26 m: 1 is what open, level ground gets; the ground and walls throw a fifth back. */
function light(parts) {
  const CELL = 1, REACH = 26, grid = new Map(), T = [];
  for (const p of parts) for (let i = 0; i < p.idx.length; i += 3) {
    const v = [0, 1, 2].map((k) => { const q = p.idx[i + k] * 3; return [p.pos[q] + p.ox, p.pos[q + 1] + p.oh, p.pos[q + 2] - p.oy]; }), n = T.length, xs = v.map((q) => q[0]), zs = v.map((q) => q[2]);
    T.push(v);
    for (let a = Math.floor(Math.min(...xs) / CELL); a <= Math.floor(Math.max(...xs) / CELL); a++) for (let b = Math.floor(Math.min(...zs) / CELL); b <= Math.floor(Math.max(...zs) / CELL); b++) {
      const key = a * 100003 + b, l = grid.get(key);
      if (l) l.push(n); else grid.set(key, [n]);
    }
  }
  const seen = new Int32Array(T.length);
  let no = 0;
  const meets = (o, d, [A, B, D]) => {
    const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], px = d[1] * e2[2] - d[2] * e2[1], py = d[2] * e2[0] - d[0] * e2[2], pz = d[0] * e2[1] - d[1] * e2[0], det = e1[0] * px + e1[1] * py + e1[2] * pz;
    if (Math.abs(det) < 1e-9) return false;
    const s = [o[0] - A[0], o[1] - A[1], o[2] - A[2]], u = (s[0] * px + s[1] * py + s[2] * pz) / det;
    if (u < 0 || u > 1) return false;
    const qx = s[1] * e1[2] - s[2] * e1[1], qy = s[2] * e1[0] - s[0] * e1[2], qz = s[0] * e1[1] - s[1] * e1[0], v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
    if (v < 0 || u + v > 1) return false;
    const k = (e2[0] * qx + e2[1] * qy + e2[2] * qz) / det;
    return k > 0.02 && k < REACH;
  };
  const hit = (o, d) => {
    no++;
    const dx = d[0] || 1e-9, dz = d[2] || 1e-9, sa = Math.sign(dx), sb = Math.sign(dz), da = Math.abs(CELL / dx), db = Math.abs(CELL / dz);
    let a = Math.floor(o[0] / CELL), b = Math.floor(o[2] / CELL), t = 0, ta = ((sa > 0 ? a + 1 : a) * CELL - o[0]) / dx, tb = ((sb > 0 ? b + 1 : b) * CELL - o[2]) / dz;
    while (t < REACH) {
      for (const n of grid.get(a * 100003 + b) ?? []) { if (seen[n] === no) continue; seen[n] = no; if (meets(o, d, T[n])) return true; }
      if (ta < tb) { a += sa; t = ta; ta += da; } else { b += sb; t = tb; tb += db; }
    }
    return false;
  };
  const all = [];
  for (const p of parts) {
    const own = new Uint8Array(p.n), done = new Map(), RAYS = ['amphora', 'wood', 'cloth', 'jar', 'stone'].includes(p.mat) ? 20 : 48;
    for (let i = 0; i < p.n; i++) {
      const N = [p.nrm[i * 3], p.nrm[i * 3 + 1], p.nrm[i * 3 + 2]], P = [p.pos[i * 3] + p.ox, p.pos[i * 3 + 1] + p.oh, p.pos[i * 3 + 2] - p.oy], key = [...P, ...N].map((v) => Math.round(v * 50)).join();
      let s = done.get(key);
      if (s === undefined) {
        const u = Math.abs(N[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], t1 = [u[1] * N[2] - u[2] * N[1], u[2] * N[0] - u[0] * N[2], u[0] * N[1] - u[1] * N[0]], l = Math.hypot(...t1) || 1, a = t1.map((v) => v / l), b = [N[1] * a[2] - N[2] * a[1], N[2] * a[0] - N[0] * a[2], N[0] * a[1] - N[1] * a[0]], o = P.map((v, k) => v + N[k] * 0.06), turn = hash(P[0], P[1], P[2]) * 6.283;
        s = 0;
        for (let k = 0; k < RAYS; k++) { const r = Math.sqrt((k + 0.5) / RAYS), f = turn + k * 2.39996, c = Math.sqrt(1 - r * r), x = r * Math.cos(f), y = r * Math.sin(f), d = [0, 1, 2].map((q) => a[q] * x + b[q] * y + N[q] * c); s += hit(o, d) ? 0.09 : d[1] > 0 ? 1 : 0.2; }
        s /= RAYS;
        done.set(key, s);
      }
      own[i] = Math.round(Math.sqrt(Math.min(1, s)) * 127);
    }
    // As light.mjs keeps it: each as its difference from the one four before.
    all.push(Buffer.from(own.map((v, i) => (v - (i > 3 ? own[i - 4] : 0)) & 255)));
  }
  return Buffer.concat(all);
}

// ================================================================== out
const NO_UV = new Set(['roof', 'floor', 'garden', 'marble', 'slabs', 'water']);
const parts = [...M.parts.values()].flat().filter((p) => p.n), { buf, index } = pack(M, NO_UV), sky = light(parts);
const gz = gzipSync(Buffer.concat([buf, sky]), { level: 9 });
gz[9] = 3; // the same on every system
const r1 = (v) => Math.round(v * 10) / 10;
writeFileSync(`${OUT}/port.bin`, gz);
writeFileSync(`${OUT}/port.json`, JSON.stringify({
  about: 'Outside the walls of Pompeii in AD 79: the harbour, the shore and the river; made by scripts/data/city3d/pompeii/build-port.mjs. The coast, lagoon, dunes and river: traced from Aiello and others, Land 2024, 13(8), 1198, figure 8a (CC BY 4.0), laid on the town wall of OpenStreetMap.',
  from, places: PLACES(site, [...SHIPS, COMING]), kinds: KINDS, labels: LABELS(ground), spots: SPOTS(), clear: clear.map((c) => c.map(r1)), plants, solid, decks, meshes: index, light: buf.byteLength, bin: 'port.bin',
}) + '\n');
const by = {};
for (const m of index) by[m.mat] = (by[m.mat] ?? 0) + m.ni / 3;
console.log(`meshes ${index.length}, vertices ${sky.length}, triangles ${index.reduce((s, m) => s + m.ni / 3, 0)}; ${(gz.length / 1e3).toFixed(0)} kB`);
console.log(Object.entries(by).map(([k, v]) => `${k} ${Math.round(v)}`).join('  '));
