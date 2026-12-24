#!/usr/bin/env node
// Pompeii in 3D, outside the walls (Phase 4, step 3): the road of tombs before the Herculaneum Gate, the Villas of Diomedes and
// of the Mysteries, and the farm at Villa Regina, in AD 79 and as they stand today.
//   node scripts/data/city3d/pompeii/build-villas.mjs            (needs Node 24; under a minute; after build-city.mjs, before
//                                                                 land.mjs, which keeps the fields and trees clear of it, and
//                                                                 walk.mjs, which finds the ways through it)
//   node scripts/data/city3d/pompeii/build-villas.mjs --check    (are its files whole, and made from the land as it is now?)
// Writes public/data/city3d/pompeii/villas.json and villas.bin, as build-port.mjs writes the harbour's.
//
// What is known and what isn't. Where everything stands is OpenStreetMap's (extract-villas.mjs); the villas' rooms are measured on
// the excavators' plans (villa-plans.mjs); the tombs' shapes follow August Mau, Pompeii, Its Life and Art (1902), chapter 50.
// Walls, floors and tombs stand today (0) or were recorded (1); the roofs, the upper parts and the windows are reconstructed (2);
// the Villa of Cicero, dug in 1749 and 1763 and covered again, is drawn like the others (2, its rooms 3).
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { Meshes, wall, roof, roofField, floor, rim, box, beam, lathe, drum, quad, tri, pack } from '../mesh.mjs';
import { diff, inter, union, square, hash, inMP, noise1 } from '../geom.mjs';
import { frontFrame, fillOpenings } from '../facade.mjs';
import { KNOWN, DUG, LIKE, GUESS, frame, rect, closed, nrm, AMPHORA, seedAt, light } from './outside.mjs';
import { MISTERI, DIOMEDE, REGINA } from './villa-plans.mjs';

const OUT = 'public/data/city3d/pompeii';
const print = createHash('sha256');
for (const f of ['src/city3d/site.ts', 'scripts/data/city3d/pompeii/villa-plans.mjs', 'scripts/data/city3d/pompeii/osm-villas.json']) print.update(readFileSync(f, 'utf8').replace(/\r/g, ''));
const from = print.digest('hex').slice(0, 16);
if (process.argv.includes('--check')) {
  const P = JSON.parse(readFileSync(`${OUT}/villas.json`)), n = gunzipSync(readFileSync(`${OUT}/villas.bin`)).length, want = P.light + P.meshes.reduce((s, m) => s + m.n * (m.layer === 'both' ? 2 : 1), 0);
  const bad = [...(P.from === from ? [] : ['the land or the plans have changed since they were made']), ...(n === want ? [] : [`villas.bin holds ${n} bytes, its index ${want}`])];
  if (bad.length) { console.error(`the villas: ${bad.join('; ')}. Run node scripts/data/city3d/pompeii/build-villas.mjs`); process.exit(1); }
  console.log('the villas: ok');
  process.exit(0);
}
const { VILLAS, ROADS } = await import('../../../../src/city3d/site.ts'), { PLACES, KINDS, LABELS, SPOTS } = await import('./villa-texts.mjs'), { KINDS: FARMING } = await import('./farm-texts.mjs');
const O = JSON.parse(readFileSync('scripts/data/city3d/pompeii/osm-villas.json'));
const EPOCHS = ['then', 'now'];
const M = new Meshes(), clear = [], plants = [], solid = { then: [], now: [] };
/** Notes a ring of plan points as in a walker's way, in one time or both. */
const block = (ring, layer) => { for (const l of layer ? [layer] : EPOCHS) solid[l].push([...ring, ring[0]].map(([x, y]) => [Math.round(x * 10) / 10, Math.round(-y * 10) / 10])); };
const of = (id) => frame(VILLAS[id].at, VILLAS[id].turn);
const minus = (a, b) => [a[0] - b[0], a[1] - b[1]], len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const mean = (r) => [0, 1].map((k) => r.reduce((s, p) => s + p[k], 0) / r.length);

// ================================================================== parts
/** A floor over a MultiPolygon in squares of `cell` metres, so that the light on it can change. */
function tiles(mp, h, mat, layer, e, cell = 3, uvOf, down = false) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of mp) for (const [x, y] of p[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  for (let y = y0; y < y1; y += cell) for (let x = x0; x < x1; x += cell) { const part = inter([square(x + cell / 2, y + cell / 2, cell / 2, 0)], mp); if (part.length) floor(M, part, h, mat, layer, e, uvOf, down); }
}
/** Round arches along the front from A to B (the open side to the right of that way), `n` of them on piers: springing at `spring`,
 * `r` their radius, `depth` how deep; `back`: closed behind, with that material. */
function arcade(A, B, { n, r, spring, base = 0, top, depth = 0.5, back = null, inner = 217, mat, layer, e, face = 0 }) {
  const L = len(A, B), d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], o = [d[1], -d[0]], W = L / n, K = 8, ef = [e[0], face, e[2], 0], ei = [e[0], 3, e[2], 0];
  const at = (s, q = 0) => [A[0] + d[0] * s - o[0] * q, A[1] + d[1] * s - o[1] * q];
  const up = (s0, s1, h0, h1, q = 0, n3 = o, m = mat, ee = ef) => quad(M, m, layer, [[...at(s0, q), h0], [...at(s1, q), h0], [...at(s1, q), h1], [...at(s0, q), h1]], [...n3, 0], [[s0, h0], [s1, h0], [s1, h1], [s0, h1]], ee);
  for (let k = 0; k < n; k++) {
    const s0 = k * W, c = s0 + W / 2, h = (t) => spring + r * Math.sqrt(Math.max(0, 1 - t * t));
    for (const [q, n3] of back ? [[0, o]] : [[0, o], [depth, [-o[0], -o[1]]]]) {
      up(s0, c - r, base, top, q, n3); up(c + r, s0 + W, base, top, q, n3);
      for (let i = 0; i < K; i++) { const t0 = -Math.cos((i / K) * Math.PI), t1 = -Math.cos(((i + 1) / K) * Math.PI), s = [c + r * t0, c + r * t1]; quad(M, mat, layer, [[...at(s[0], q), h(t0)], [...at(s[1], q), h(t1)], [...at(s[1], q), top], [...at(s[0], q), top]], [...n3, 0], [[s[0], h(t0)], [s[1], h(t1)], [s[1], top], [s[0], top]], ef); }
    }
    for (let i = 0; i < K; i++) { const f0 = (i / K) * Math.PI, f1 = ((i + 1) / K) * Math.PI, m = (f0 + f1) / 2, p = (f, q) => [...at(c - r * Math.cos(f), q), spring + r * Math.sin(f)]; quad(M, mat, layer, [p(f0, 0), p(f1, 0), p(f1, depth), p(f0, depth)], [d[0] * Math.cos(m), d[1] * Math.cos(m), -Math.sin(m)], [[i * 0.3, 0], [i * 0.3 + 0.3, 0], [i * 0.3 + 0.3, depth], [i * 0.3, depth]], ei); }
    for (const [s, g] of [[c - r, 1], [c + r, -1]]) quad(M, mat, layer, [[...at(s, 0), base], [...at(s, depth), base], [...at(s, depth), spring], [...at(s, 0), spring]], [d[0] * g, d[1] * g, 0], [[0, base], [depth, base], [depth, spring], [0, spring]], ei);
    if (back) up(c - r - 0.02, c + r + 0.02, base, spring + r + 0.02, depth, o, back, [inner, 1, e[2], 0]);
  }
}
/** A column, with the square slab on its capital. */
const pillar = (layer, p, h, prof, seg, e) => { lathe(M, 'column', layer, p, h, prof, seg, e); const [r, y] = prof.at(-1); if (prof.length > 8) box(M, 'plaster-in', layer, p, h + y - 0.01, r * 2.05, r * 2.05, 0.09, 0.49, [217, 1, e[2], 0]); };
/** A column's shaft, narrower towards the top, and its cushion of a capital. */
const COL = (h, r) => [[r * 1.14, 0], [r * 1.14, 0.07], [r, 0.11], [r * 0.86, h - 0.3], [r * 0.9, h - 0.27], [r * 1.05, h - 0.2], [r * 1.24, h - 0.12], [r * 1.24, h - 0.09], [r * 1.3, h - 0.08], [r * 1.3, h]];
const flat = (P, a0, a1, b0, b1) => closed(rect(P, a0, a1, b0, b1));
/** What `make` draws in heights over the house's floor stands in a group of its own `h` over (or under) it: a wall's painted foot
 * is at its group's level. */
function below(name, at, h, make) {
  M.group(name, ...at, h);
  const was = new Map([...M.parts.values()].flat().map((p) => [p, p.n]));
  make();
  for (const p of [...M.parts.values()].flat()) for (let i = was.get(p) ?? 0; i < p.n; i++) p.pos[i * 3 + 1] -= h;
}
const STATUE = [[0.3, 0], [0.24, 0.12], [0.2, 0.55], [0.24, 1.05], [0.27, 1.32], [0.2, 1.46], [0.075, 1.52], [0.115, 1.62], [0.12, 1.74], [0.06, 1.86], [0.001, 1.88]];
const BUST = [[0.09, 0], [0.085, 0.42], [0.05, 0.5], [0.11, 0.62], [0.1, 0.78], [0.001, 0.84]];
const DOLIUM = [[0.3, -0.12], [0.44, -0.02], [0.33, 0.05], [0.36, 0.11], [0.3, 0.13], [0.27, 0.02], [0.27, -0.25]];
const jars = (P, a, b, na, nb, layer, h = 0.02) => { for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const p = P(a + i * 0.42 + (j % 2) * 0.2, b + j * 0.37); lathe(M, 'amphora', layer, p, h, AMPHORA, 6, [seedAt(...p), 2, LIKE, 0]); } };

/** A roof's eaves, half a metre out and falling with it, but not where a higher part of the house stands (`others`). */
function eavesOf(z, others, layer, e, over = 0.5) {
  for (const poly of z.zone) for (const ring of poly) {
    const n = ring.length - 1, dir = (i) => { const a = ring[(i + n) % n], b = ring[((i + n) % n) + 1], l = len(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; };
    for (let i = 0; i < n; i++) {
      const [a, d, was, next] = [ring[i], dir(i), dir(i - 1), dir(i + 1)], L = d[2];
      if (L < 0.05) continue;
      const mid = [a[0] + d[0] * L / 2, a[1] + d[1] * L / 2], g = inMP([mid[0] + d[1] * 0.02, mid[1] - d[0] * 0.02], [poly]) ? -1 : 1, out = [d[1] * g, -d[0] * g], half = (p, q) => (p[0] * q[1] - p[1] * q[0]) / Math.max(0.2, 1 + p[0] * q[0] + p[1] * q[1]), s0 = half(was, d) * g * over, s1 = half(d, next) * g * over;
      const free = (s) => { const p = [a[0] + d[0] * s + out[0] * 0.35, a[1] + d[1] * s + out[1] * 0.35]; return !others.some((y) => inMP(p, y.zone) && y.field.at(p).h > z.eave - 0.35); }, N = Math.max(1, Math.round(L / 0.8));
      for (let k = 0; k < N; ) {
        if (!free((L * (k + 0.5)) / N)) { k++; continue; }
        let m = k + 1;
        while (m < N && free((L * (m + 0.5)) / N)) m++;
        const at = (s, o, y) => [a[0] + d[0] * s + out[0] * o, a[1] + d[1] * s + out[1] * o, y], p = (L * k) / N, q = (L * m) / N, c = [at(p, 0, z.eave), at(q, 0, z.eave), at(q + (m === N ? s1 : 0), over, z.eave - z.slope * over), at(p - (k ? 0 : s0), over, z.eave - z.slope * over)];
        quad(M, 'roof', layer, c, nrm(c[0], c[1], c[2]), [[0, 0], [1, 0], [1, 1], [0, 1]], e);
        k = m;
      }
    }
  }
}
/** A house from its plan (villa-plans.mjs), in one time: its walls, each side painted as the room it looks into, floors, ceilings,
 * roofs. In AD 79 whole; today the walls as far up as they stand, roofed where they are roofed again. */
function house(id, plan, layer, h, { round = [], stand = 2.4 } = {}) {
  const F = of(id), { P } = F, now = layer === 'now', { seed, cert } = plan, T = 0.42;
  M.group(`${id}-${layer}`, ...P(24, 14), h);
  const roofs = plan.roofs.filter((z) => !now || z.now).map((z) => {
    const on = union(...z.on.map((r) => flat(P, ...r)), ...(z.poly ? [closed(z.poly.map((p) => P(...p)))] : [])), zone = z.open ? diff(on, ...z.open.map((r) => flat(P, ...r))) : on, o = { eave: z.eave, slope: z.slope ?? 0.3, cap: z.cap };
    return { zone, ...o, bare: plan.rustic || z.bare, field: roofField(zone, o) };
  });
  const about = [[0, 0], ...Array.from({ length: 8 }, (_, k) => [0.42 * Math.cos((k * Math.PI) / 4 + F.ang), 0.42 * Math.sin((k * Math.PI) / 4 + F.ang)])];
  const over = (p) => roofs.reduce((t, z) => (about.some(([x, y]) => inMP([p[0] + x, p[1] + y], z.zone)) ? Math.max(t, z.field.at(p).h) : t), 0);
  for (const z of roofs) {
    roof(M, z.zone, { eave: z.eave, slope: z.slope, cap: z.cap, over: 0, mat: 'roof', layer, seed, cert: LIKE, frame: { o: P(0, 0), u: F.u, cu: 1.2, cv: 1.2 } });
    // (Where it is seen from below, a second sheet under it, cut otherwise: no light through the seams of either.)
    if (z.bare || now) roof(M, z.zone, { eave: z.eave - 0.05, slope: z.slope, cap: z.cap, over: 0, mat: 'roof', layer, seed, cert: LIKE, frame: { o: P(-0.7, -0.5), u: F.u, cu: 1.75, cv: 1.75 } });
    eavesOf(z, roofs.filter((y) => y !== z), layer, [seed, 2, LIKE, 0]);
  }
  const inside = (a, b) => plan.rooms.find(({ r }) => a > r[0] && a < r[1] && b > r[2] && b < r[3]);
  for (const [i, [way, c, s0, s1, ops = [], how = {}]] of plan.walls.entries()) {
    const at = (s, q = 0) => (way === 'a' ? P(s, c + q) : P(c + q, s));
    // Into the walls it meets at its ends, so that the corners close.
    const meets = (s) => plan.walls.some(([w, k, p, q]) => w !== way && Math.abs(k - s) < 0.12 && c > p - 0.3 && c < q + 0.3), a0 = meets(s0) ? s0 - T / 2 + 0.01 : s0, a1 = meets(s1) ? s1 + T / 2 - 0.01 : s1;
    // (Each face up to the roof where it is over that face.)
    const top = (s, q = 0) => {
      const full = how.hh ?? (over(at(s, q)) && over(at(s, q)) + 0.015);
      if (!now) return full || 2.6;
      // Today: up to the new roofs, or as high as the walls were left.
      return full && !how.hh ? full : Math.max(0.7, Math.min(how.hh ?? 9, stand + 1.5 * (noise1(s / 3.1 + i * 7, 3) - 0.35)));
    };
    const openings = ops.map(([m, w, k]) => ({ t0: m - w / 2, t1: m + w / 2, sill: k === 'w' ? 1.05 : k === 's' ? 2.1 : 0, head: k === 'o' || k === 'D' ? 3 : k === 'w' ? 2.7 : k === 's' ? 2.75 : 2.25, k }));
    const part = (p, q, one, mat, face, sd) => wall(M, at(p), at(q), {
      t: T, base: -0.5, layer, cert: now ? KNOWN : cert, certLow: KNOWN, certHigh: LIKE, step: 1.6, noTop: !now, caps: true, tuck: 0.01, ...(now ? {} : { survive: () => 2.2 }), top: (s) => top(p + s, one > 1 ? 0 : ((one ? -T : T) / 2) * (way === 'a' ? 1 : -1)) - (one > 1 ? 0.09 : 0),
      openings: openings.map((v) => ({ ...v, t0: Math.max(0, v.t0 - p), t1: Math.min(q - p, v.t1 - p) })).filter((v) => v.t1 > v.t0 + 0.02), mats: [mat, mat], faces: [face, face], seed: sd, one, facesOnly: one < 2, u0: p,
    });
    // A wall of the painted room: its place in the picture of the figures (frieze.jpg, by frieze.py), in metres along it from left to
    // right as one looks at it, 16 on for each strip of the picture.
    const mural = { 'a9.7': (s) => s - 4.1, 'b12.1': (s) => 16 + 9.7 - s, 'a4.5': (s) => 32 + 12.1 - s, 'b4.1': (s) => (s < 7.1 ? 16.9 + s : 14 + s) }[way + c];
    const figures = (p, q, side) => {
      const back = mural(q) < mural(p), [A, B] = back ? [q, p] : [p, q], on = (s) => (back ? A - s : A + s), off = ((side ? -T : T) / 2) * (way === 'a' ? 1 : -1);
      wall(M, at(A), at(B), { t: T, base: -0.5, layer, cert: KNOWN, step: 2, top: (s) => top(on(s), off), openings: openings.filter((v) => v.t1 > p && v.t0 < q).map((v) => ({ ...v, t0: Math.max(0, back ? A - v.t1 : v.t0 - A), t1: Math.min(q - p, back ? A - v.t0 : v.t1 - A) })), mats: ['frieze', 'frieze'], faces: [1, 1], seed: 0, one: back ? 1 - side : side, facesOnly: true, u0: mural(A) });
    };
    // The two sides, room by room. Which is left: along a, up across it (+b); along b, back against a.
    for (const side of [0, 1]) {
      const g = (side ? -0.4 : 0.4) * (way === 'a' ? 1 : -1), roomAt = (s) => (way === 'a' ? inside(s, c + g) : inside(c + g, s));
      const edges = plan.rooms.flatMap(({ r }) => (way === 'a' ? [r[0], r[1]] : [r[2], r[3]])).filter((s) => s > a0 + 0.3 && s < a1 - 0.3).map((s) => { const v = openings.find((q) => s > q.t0 - 0.05 && s < q.t1 + 0.05); return v ? v.t1 + 0.06 : s; });
      const cuts = [a0, ...edges.sort((x, y) => x - y).filter((s, k, l) => !k || s - l[k - 1] > 0.08), a1];
      for (let k = 0; k + 1 < cuts.length; ) {
        const room = roomAt((cuts[k] + cuts[k + 1]) / 2);
        let m = k + 1;
        while (m + 1 < cuts.length && roomAt((cuts[m] + cuts[m + 1]) / 2) === room) m++;
        const painted = room?.p !== undefined;
        if (room?.p !== 'frieze') part(cuts[k], cuts[m], side, now ? 'ruin' : painted ? 'plaster-in' : 'plaster-out', painted ? 1 : 0, painted ? room.p : seed);
        else for (const [p, q] of way === 'b' && c < 5 ? [[cuts[k], 7.1], [7.1, cuts[m]]] : [[cuts[k], cuts[m]]]) figures(p, q, side);
        k = m;
      }
    }
    part(a0, a1, 2, now ? 'ruin' : 'plaster-in', 2, 217);
    if (now) continue;
    // Doors with their leaves, and lattices in the windows.
    const leaves = openings.filter((q) => q.k === 'D').map((q) => ({ ...q, kind: 'door', open: true, frame: true }));
    if (leaves.length) fillOpenings(M, frontFrame(at(0), minus(at(1), at(0)), minus(at(0, way === 'a' ? -1 : c > 10 ? 1 : -1), at(0)), T / 2), leaves, { floor: 0, seed, cert: DUG, full: true });
    for (const q of openings) if (q.k === 'w' || q.k === 's') for (let k = 1, m = Math.round((q.t1 - q.t0) / 0.3); k < m; k++) { const p = at(q.t0 + ((q.t1 - q.t0) * k) / m); beam(M, 'wood', layer, [...p, q.sill], [...p, q.head], 0.035, 0.035, [90, 2, LIKE, 0]); }
  }
  const local = (x, y) => { const dx = x - VILLAS[id].at[0], dy = y - VILLAS[id].at[1]; return [dx * F.u[0] + dy * F.u[1], -dx * F.u[1] + dy * F.u[0]]; }, holes = [...(plan.holes ?? []).map((r) => flat(P, ...r)), ...(plan.slant ? [closed([...plan.slant, [140, 6], [140, 90], [44.7, 90]].map((p) => P(...p)))] : [])], e = [seed, 2, now ? KNOWN : cert, 0];
  for (const { r, p, f, c } of plan.rooms) {
    const mp = flat(P, ...r), fine = p === 'frieze' || p < 200, cut = (m) => (holes.length ? diff(m, ...holes) : m);
    if (f || (now && !fine)) tiles(cut(mp), 0.02, now ? 'ruinfloor' : f, layer, e, 2.4);
    else if (!fine || r[1] - r[0] < 2 || r[3] - r[2] < 2) tiles(cut(mp), 0.02, 'mosaic', layer, [150, ...e.slice(1)], 2.4, local);
    else {
      // White mosaic, or lozenges, in a black band.
      const [o, i] = [0.5, 0.64].map((v) => flat(P, r[0] + v, r[1] - v, r[2] + v, r[3] - v));
      tiles(cut(diff(mp, o)), 0.02, 'mosaic', layer, [20, ...e.slice(1)], 2.4, local); tiles(cut(diff(o, i)), 0.02, 'mosaic', layer, [90, ...e.slice(1)], 3, local); tiles(cut(i), 0.02, 'mosaic', layer, [typeof p === 'number' && p % 3 === 1 ? 230 : 20, ...e.slice(1)], 2.4, local);
    }
    if (c && !now) floor(M, cut(mp), c, 'plaster-in', layer, [217, 1, LIKE, 0], undefined, true);
  }
  // Halls, walks and passages without a ceiling of their own: boards at the height of the eaves (a farm's roofs show from below).
  const high = plan.rooms.filter(({ p, c }) => !c && p !== undefined && p < 230).map(({ r }) => flat(P, ...r));
  if (!now && !plan.rustic) for (const z of roofs) for (const r of high) { const mp = inter(plan.slant ? diff(r, holes.at(-1)) : r, z.zone); if (mp.length) tiles(mp, z.eave - 0.1, 'wood', layer, [60, 2, LIKE, 0], 3, local, true); }
  if (round.length) block(round.map((p) => P(...p)), layer);
  return F;
}
/** A wall along points of a plan, `inn` its paint on the left of the way it runs; `ops` by stretch. */
function bend(F, pts, { layer, h1, h0 = -0.5, seed, inn = null, cert = DUG, ops = {}, t = 0.4, outer = true }) {
  const now = layer === 'now', W = pts.map((p) => F.P(...p)), dir = (i) => { const l = len(W[i], W[i + 1]); return [(W[i + 1][0] - W[i][0]) / l, (W[i + 1][1] - W[i][1]) / l]; }, turn = (d, e) => Math.max(-2, Math.min(2, (d[0] * e[1] - d[1] * e[0]) / Math.max(1e-6, 1 + d[0] * e[0] + d[1] * e[1])));
  for (let i = 0; i + 1 < W.length; i++) {
    const mitre = [i ? turn(dir(i - 1), dir(i)) : 0, i + 2 < W.length ? turn(dir(i), dir(i + 1)) : 0, 0];
    for (const one of [0, 1]) wall(M, W[i], W[i + 1], { t, base: h0, top: () => h1, openings: ops[i] ?? [], mats: now ? ['ruin', 'ruin'] : [inn !== null ? 'plaster-in' : 'plaster-out', outer ? 'plaster-out' : 'plaster-in'], faces: [inn !== null ? 1 : 0, outer ? 0 : 1], seed: one ? seed : inn ?? seed, cert: now ? KNOWN : cert, layer, one, facesOnly: one === 0, step: 2, mitre, caps: false, noTop: !now });
  }
}
/** A pool in a floor: its edge of marble, the water a little lower. */
function pool(mp, inner, layer, e, level = -0.12, edge = 0.06) {
  floor(M, diff(mp, inner), edge, 'marble', layer, e); rim(M, mp, -0.1, edge, 'marble', layer, e, true); rim(M, inner, -0.5, edge, 'marble', layer, e, false);
  floor(M, inner, level, layer === 'now' ? 'ruinfloor' : 'water', layer, e);
}
/** The beam press of a farm: its beam from the posts it is held by (at a, b) along `turn` for L metres, the bed with the baskets of
 * grapes under it, the windlass that pulls it down. */
function press(at, turn, L, layer, e) {
  const f = frame(at, turn), w = [40, 2, e[2], 0], dark = [70, 2, e[2], 0], side = [-Math.sin(turn), Math.cos(turn)];
  for (const s of [-0.32, 0.32]) box(M, 'wood', layer, f.P(0, s), 0, 0.34, 0.26, 2.7, turn, w);
  box(M, 'wood', layer, f.P(0, 0), 2.45, 0.5, 1.1, 0.24, turn, w);
  beam(M, 'wood', layer, [...f.P(-0.5, 0), 1.5], [...f.P(L, 0), 1.45], 0.42, 0.46, w);
  // A ram's head at its free end, as at the Villa of the Mysteries.
  box(M, 'wood', layer, f.P(L + 0.12, 0), 1.15, 0.42, 0.36, 0.5, turn, dark);
  for (const s of [-1, 1]) drum(M, 'wood', layer, [...f.P(L + 0.1, s * 0.24), 1.5], side, 0.16, 0.1, 8, dark);
  box(M, 'stone', layer, f.P(1.9, 0), 0, 2, 2, 0.28, turn, e);
  lathe(M, 'basket', layer, f.P(1.9, 0), 0.28, [[0.62, 0], [0.66, 0.25], [0.62, 0.55], [0.6, 0.62], [0.001, 0.62]], 12, [120, 2, e[2], 0]);
  for (const k of [0, 1, 2]) box(M, 'wood', layer, f.P(1.9, 0), 0.9 + k * 0.12, 1.1 - k * 0.2, 0.5, 0.12, turn + (k % 2) * 1.57, w);
  for (const s of [-0.8, 0.8]) box(M, 'wood', layer, f.P(L - 0.4, s), 0, 0.26, 0.26, 1.2, turn, w);
  drum(M, 'wood', layer, [...f.P(L - 0.4, 0), 0.75], side, 0.16, 1.7, 9, w);
  for (const s of [-0.35, 0.35]) beam(M, 'cloth', layer, [...f.P(L - 0.4, s), 0.85], [...f.P(L - 0.4, s), 1.3], 0.05, 0.05, [90, 2, e[2], 2]);
}

// ================================================================== the Villa of the Mysteries
for (const layer of EPOCHS) {
  const now = layer === 'now', id = 'misteri', S = MISTERI.seed, e = (c = DUG, s = S, f = 2) => [s, f, now ? KNOWN : c, 0], out = now ? ['ruin', 'ruin'] : ['plaster-out', 'plaster-out'];
  const F = house(id, MISTERI, layer, 0, { round: [[-6.9, -8], [48, -9], [52, 18.6], [47.4, 34.2], [44.6, 42], [42.6, 50.2], [17.6, 50.2], [17.6, 42], [-6.9, 42]], stand: 2.9 }), { P } = F;
  // The wall along the road, at a slant to the house.
  for (const [a, b] of [[[47.2, 33.9], [51.5, 18.6]], [[51.6, 18.7], [49.3, 18.7]]]) wall(M, P(...a), P(...b), { t: 0.42, base: -0.5, top: () => (now ? 2.4 : 6.1), openings: now || a[0] > 50 ? [] : [2.2, 5.6, 9.6, 13.6].map((s) => ({ t0: s - 0.3, t1: s + 0.3, sill: 4.2, head: 5 })), mats: now ? ['ruin', 'ruin'] : ['plaster-out', 'plaster-in'], faces: [0, 1], seed: S, cert: now ? KNOWN : DUG, layer, step: 3 });
  // The exedra's bow, with its windows on the view.
  const bow = [[-0.1, 22.7], [-3, 22.7], [-3, 21.7], [-4.7, 21.1], [-5.8, 20.1], [-6.6, 18.7], [-6.9, 17.2], [-6.6, 15.6], [-5.8, 14.2], [-4.7, 13.1], [-3, 12.5], [-3, 11.4], [-0.1, 11.4]], apse = closed(bow.map((p) => P(...p)));
  bend(F, bow, { layer, h1: 4.3, seed: S, inn: 116, ops: Object.fromEntries([3, 4, 5, 6, 7, 8].map((i) => [i, [{ t0: 0.2, t1: len(bow[i], bow[i + 1]) - 0.2, sill: 0.8, head: 3 }]])) });
  tiles(diff(apse, flat(P, -3.4, 4.1, 13.3, 19.8)), 0.02, 'mosaic', layer, e(), 2.4, (x, y) => [x, y]);
  if (!now) floor(M, diff(apse, flat(P, -3.4, 4.1, 13.3, 19.8)), 3.9, 'plaster-in', layer, [217, 1, LIKE, 0], undefined, true);
  roof(M, diff(apse, flat(P, -3.4, 0.2, 11, 23)), { eave: 4.35, slope: 0.3, cap: 3, over: 0.4, mat: 'roof', layer, seed: S, cert: LIKE, cell: 0.9 });
  // The hall with the apse at the back of the house (25).
  bend(F, [[23, 33.6], [23, 34.6], [22.8, 34.6], [22.8, 39], [23.9, 39.6], [24.5, 40.3], [25.8, 40.7], [27.1, 40.3], [27.7, 39.6], [28.8, 39], [28.8, 34.6], [28.6, 34.6], [28.6, 33.6]].reverse(), { layer, h1: 4.2, seed: 200, inn: 170, outer: false });
  // The atrium's basin; the small atrium's, with its four columns.
  pool(flat(P, 14, 17.2, 16.4, 18.3), flat(P, 14.35, 16.85, 16.75, 17.95), layer, e()); pool(flat(P, 20.4, 22.8, 1.1, 3.8), flat(P, 20.7, 22.5, 1.4, 3.5), layer, e());
  for (const [a, b] of [[20.3, 1], [22.9, 1], [20.3, 3.9], [22.9, 3.9]]) pillar(layer, P(a, b), 0.02, COL(now ? 2.2 : 3.8, 0.2), 10, e());
  // The peristyle: Doric columns on a low wall round the court, open at one corner.
  const ring = [[26.1, 11.1], [33.1, 11.1], [33.1, 23], [26.1, 23]], hc = 3.3;
  tiles(flat(P, 26.1, 33.1, 11.1, 23), -0.1, 'garden', layer, e(), 3);
  for (let i = 0; i < 4; i++) {
    const a = ring[i], b = ring[(i + 1) % 4], n = i % 2 ? 6 : 4;
    for (let k = 0; k < n; k++) pillar(layer, P(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n), 0.02, COL(hc, 0.21), 12, e());
    wall(M, P(...a), P(...b), { t: 0.32, base: -0.2, top: () => 1.15, openings: i === 2 ? [{ t0: 0.25, t1: 1.5, sill: 0, head: 3 }] : [], mats: now ? ['ruin', 'ruin'] : ['plaster-in', 'plaster-in'], faces: [1, 1], seed: 30, cert: now ? KNOWN : DUG, layer, step: 3, caps: false });
    beam(M, now ? 'wood' : 'plaster-in', layer, [...P(...a), hc + 0.18], [...P(...b), hc + 0.18], 0.4, 0.4, e(LIKE, 217, 1));
  }
  // The walks of the front open to the south between columns: the porch (P1) and its arm (P6).
  for (let k = 0; k <= 5; k++) pillar(layer, P(4.6 + 2.08 * k, 0.05), 0.02, COL(2.95, 0.19), 10, e());
  for (let k = 1; k <= 3; k++) pillar(layer, P(15.05, -2.5 * k), 0.02, COL(2.95, 0.19), 10, e());
  beam(M, 'plaster-in', layer, [...P(4.1, 0.05), 3.12], [...P(15.1, 0.05), 3.12], 0.4, 0.34, e(LIKE, 217, 1)); beam(M, 'plaster-in', layer, [...P(15.05, 0.05), 3.12], [...P(15.05, -8), 3.12], 0.4, 0.34, e(LIKE, 217, 1));
  // The colonnade along the south side, over the forecourt.
  tiles(flat(P, 17.8, 48, -14, -5.2), 0.02, now ? 'ruinfloor' : 'sidewalk', layer, e(), 3);
  for (let k = 0; k <= 8; k++) pillar(layer, P(18.8 + 3.3 * k, -8.6), 0.02, COL(now ? 1 + 1.6 * hash(k, 4) : 2.85, 0.22), 10, e());
  if (!now) beam(M, 'plaster-in', layer, [...P(18.4, -8.6), 2.95], [...P(45.6, -8.6), 2.95], 0.42, 0.3, e(LIKE, 217, 1));
  // The terrace on its vaults: hanging gardens on three sides, blind arches below them.
  const yard = union(flat(P, -6.6, 0, -7.8, 41.8), flat(P, -0.1, 15, -7.8, 0), flat(P, -0.1, 15, 33.6, 41.8)), down = -4.55;
  tiles(diff(yard, apse), 0, 'garden', layer, e(), 3);
  const low = (A, B, h1, base = -0.8, cert = DUG) => wall(M, P(...A), P(...B), { t: 0.42, base, top: () => h1, mats: out, faces: [0, 0], seed: S, cert: now ? KNOWN : cert, layer, step: 4 });
  low([-6.6, 41.8], [15, 41.8], 0.8, -2.5);
  below(`misteri-low-${layer}`, P(5, 5), down, () => {
    for (const [A, B, n] of [[[-6.6, 41.8], [-6.6, -7.8], 16], [[-6.6, -7.8], [17.9, -7.8], 8]]) {
      arcade(P(...A), P(...B), { n, r: 1.12, spring: -2.1, base: down, top: 0.06, depth: 0.55, back: now ? 'ruin' : 'plaster-in', mat: out[0], layer, e: e() });
      beam(M, 'stone', layer, [...P(...A), 0.1], [...P(...B), 0.1], 0.5, 0.12, e());
    }
    low([17.9, -14.2], [17.9, -7.8], 0.9, down); low([17.9, -14.2], [48, -14.2], 0.9, down);
  });
  M.group(`misteri-${layer}`, ...P(24, 14), 0);
  // The press, its basin and the jar the must ran into.
  press(P(41.2, 34.4), F.ang + Math.PI, 7.6, layer, e(DUG, 60));
  box(M, 'plaster-in', layer, P(34.4, 31.7), 0, 4.4, 1, 0.75, F.ang, e(DUG, 217)); lathe(M, 'jar', layer, P(32.9, 35.6), 0.25, DOLIUM.map(([r, y]) => [r * 1.4, y * 1.4]), 12, e());
  // The cellar in the yard: jars sunk to their necks.
  tiles(flat(P, 18, 42.4, 41.2, 50), -0.1, now ? 'ruinfloor' : 'sidewalk', layer, e(LIKE), 3);
  for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) lathe(M, 'jar', layer, P(20.2 + i * 1.8, 43 + j * 1.75), 0, DOLIUM.map(([r, y]) => [r * 1.5, y * 1.5]), 12, [seedAt(i, j), 2, now ? KNOWN : LIKE, 0]);
  const fence = [[18, 41.2], [18, 50], [42.4, 50], [44.4, 41], [47.1, 34]];
  for (let i = 0; i < 4; i++) low(fence[i], fence[i + 1], now ? 1.1 : 2.3, -0.8, LIKE);
  // The oven and the hearth of the kitchen yard.
  lathe(M, 'oven', layer, P(36.1, -0.4), 0, [[0.95, 0], [0.95, 0.9], [0.85, 1.5], [0.5, 1.9], [0.001, 2]], 12, e()); box(M, 'oven', layer, P(31.4, 5.5), 0, 1.6, 1.1, 0.85, F.ang, e());
  if (now) { for (const [a, b, k, s] of [[-3.3, 28, 'box', 0.8], [-3.3, 6, 'box', 0.8], [6, -4, 'box', 0.8], [11, -4, 'oleander', 0.8], [6, 37.6, 'box', 0.8]]) plants.push(['now', ...P(a, b), k, s, 0]); continue; }
  lathe(M, 'bronze', layer, P(11, 8.8), 0.02, [[0.2, 0], [0.05, 0.06], [0.05, 0.7], [0.3, 0.78], [0.3, 0.86], [0.24, 0.8], [0.001, 0.8]], 10, e(GUESS));
  jars(P, 32, 36.4, 1, 1, layer); jars(P, 38.4, 36.2, 6, 2, layer); jars(P, 34.2, 42.2, 5, 2, layer, -0.1);
  for (const [a, b, k, s] of [[-3.3, 30, 'laurel', 0.7], [-3.3, 25.4, 'box', 0.8], [-3.3, 8.6, 'box', 0.8], [-3.3, 3.6, 'laurel', 0.7], [-3.3, -3.8, 'oleander', 0.8], [3.4, -4, 'myrtle', 0.8], [8, -4, 'oleander', 0.8], [12, -4.2, 'box', 0.8], [3.4, 37.6, 'laurel', 0.7], [8, 37.6, 'oleander', 0.8], [12.4, 38, 'myrtle', 0.8], [29.6, 14, 'oleander', 0.6], [29.6, 20, 'laurel', 0.6]]) plants.push(['then', ...P(a, b), k, s, 0]);
  clear.push(rect(P, -9, 54, -16, 52));
}

// ================================================================== the Villa of Diomedes
for (const layer of EPOCHS) {
  const now = layer === 'now', id = 'diomede', S = DIOMEDE.seed, e = (c = DUG, s = S, f = 2) => [s, f, now ? KNOWN : c, 0], [mk, mo] = now ? ['ruin', 'ruin'] : ['plaster-in', 'plaster-out'], ground = now ? 'ruinfloor' : 'slabs', E = -4.35, front = 29.7;
  const F = house(id, DIOMEDE, layer, 0, { round: [[-3.8, -3.9], [36.6, -3.9], [42, 2], [58, -1.4], [79, 5], [79, 7], [47, 43.6], [36, 43], [33, 33.6], [-3.8, 33.6]], stand: 1.9 }), { P } = F;
  const line = (A, B, h1, o = {}) => wall(M, P(...A), P(...B), { t: 0.42, base: -0.5, top: () => h1, mats: [mk, mo], faces: [1, 0], seed: S, cert: now ? KNOWN : DUG, layer, step: 2.5, ...o });
  // The street wall, at a slant to the house, with the door between two columns up its steps.
  const [A, B] = DIOMEDE.slant, L = len(A, B), on = (s) => [A[0] + ((B[0] - A[0]) * s) / L, A[1] + ((B[1] - A[1]) * s) / L], door = 26.2, G = frame(P(...on(door)), F.ang + Math.atan2(B[1] - A[1], B[0] - A[0]));
  wall(M, P(...A), P(...B), { t: 0.45, base: -0.8, top: (s) => (now ? 1.4 + 0.9 * noise1(s / 3, 8) : 3.6), openings: [{ t0: door - 1.1, t1: door + 1.1, sill: 0, head: 3 }], mats: now ? ['ruin', 'ruin'] : ['plaster-out', 'plaster-in'], faces: [0, 1], seed: S, cert: now ? KNOWN : DUG, layer, step: 2 });
  for (let k = 0; k < 3; k++) box(M, 'stone', layer, G.P(0, 1.45 - k * 0.42), -0.5, 3.1, 0.44, 0.34 + k * 0.09, G.ang, e());
  if (!now) {
    for (const s of [-1.35, 1.35]) pillar(layer, G.P(s, 1.5), -0.1, COL(3.1, 0.2), 10, e());
    const c = [[...G.P(-1.8, 1.9), 3], [...G.P(1.8, 1.9), 3], [...G.P(1.8, 0), 3.7], [...G.P(-1.8, 0), 3.7]];
    quad(M, 'roof', layer, c, nrm(c[0], c[1], c[2]), [[0, 0], [1, 0], [1, 1], [0, 1]], e(LIKE));
  }
  tiles(closed([[60.7, 21], [65.4, 21], [61.4, 25.7], [60.7, 26.6]].map((p) => P(...p))), 0.02, ground, layer, e(), 3); tiles(closed([[60.7, 14.8], [70.6, 14.8], [65.4, 21], [60.7, 21]].map((p) => P(...p))), 0.02, ground, layer, e(), 3);
  // The peristyle: fourteen columns round a little garden.
  const ring = [[51.7, 13.7], [57.2, 13.7], [57.2, 22.4], [51.7, 22.4]];
  tiles(flat(P, 51.7, 57.2, 13.7, 22.4), -0.1, 'garden', layer, e(), 3); rim(M, flat(P, 51.7, 57.2, 13.7, 22.4), -0.3, 0.05, 'stone', layer, e(), false);
  for (let i = 0; i < 4; i++) {
    const a = ring[i], b = ring[(i + 1) % 4], n = i % 2 ? 4 : 3;
    for (let k = 0; k < n; k++) pillar(layer, P(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n), 0.02, COL(now ? 2.6 + hash(i, k) : 3.7, 0.24), 12, e());
    if (!now) beam(M, 'plaster-in', layer, [...P(...a), 3.9], [...P(...b), 3.9], 0.42, 0.5, e(LIKE, 217, 1));
  }
  // The bath's cold pool in its three-cornered court.
  pool(closed([[64.6, 17], [67.2, 17], [65.2, 19.6], [63.2, 20.9]].map((p) => P(...p))), closed([[64.6, 17.4], [66.5, 17.4], [65, 19.2], [63.7, 20.1]].map((p) => P(...p))), layer, e(), -0.15);
  // The bedroom with the bow window, and the hot room's niche.
  const half = (ca, cb, r, n) => Array.from({ length: n + 1 }, (_, k) => { const f = (k / n) * Math.PI; return [ca - r * Math.cos(f), cb - r * Math.sin(f)]; });
  const big = [[51.1, 5.9], ...half(54.05, 2.6, 2.95, 9), [57, 5.9]], small = [[69, 5.9], ...half(70.45, 5.4, 1.3, 6), [71.9, 5.9]];
  bend(F, big, { layer, h1: now ? 2.2 : 3.9, seed: S, inn: 44, ops: Object.fromEntries([2, 5, 8].map((i) => [i, [{ t0: 0.08, t1: len(big[i], big[i + 1]) - 0.08, sill: 0.9, head: 2.9 }]])) }); bend(F, small, { layer, h1: now ? 1.8 : 3.4, seed: S, inn: 30 });
  for (const [pts, h] of [[big, 3.9], [small, 3.4]]) {
    const mp = closed(pts.map((p) => P(...p)));
    tiles(mp, 0.02, ground, layer, e(), 2.4);
    if (!now) { floor(M, mp, 3.3, 'plaster-in', layer, [217, 1, LIKE, 0], undefined, true); roof(M, mp, { eave: h, slope: 0.3, cap: 3, over: 0.4, mat: 'roof', layer, seed: S, cert: LIKE, cell: 0.9 }); }
  }
  // The service wing between the house and the street: a yard on four pillars.
  const wing = [[35, 30.2], [35.4, 42.2], [47.3, 42.2]], round = closed([[35, 30.05], [35.4, 42.2], [47.3, 42.4], [57.6, 30.05]].map((p) => P(...p)));
  for (let i = 0; i < 2; i++) line(wing[i], wing[i + 1], now ? 1.6 : 3.4, { base: -5, mats: [mo, mk], faces: [0, 1] });
  for (const [a, b] of [[[38.4, 30.2], [38.4, 42.2]], [[36, 38.6], [47.4, 38.6]], [[47.4, 30.2], [47.4, 42]], [[43, 38.6], [43, 42.2]]]) line(a, b, now ? 1.3 : 3.2, { openings: [{ t0: 1.2, t1: 2.2, sill: 0, head: 2.2 }], mats: [mk, mk], faces: [1, 1], seed: 217 });
  tiles(round, 0.02, ground, layer, e(), 3);
  for (const [a, b] of [[41, 32.6], [45, 32.6], [41, 36.4], [45, 36.4]]) pillar(layer, P(a, b), 0.02, COL(now ? 1.6 : 2.9, 0.22), 9, e());
  if (!now) roof(M, diff(round, flat(P, 41, 45, 32.6, 36.4)), { eave: 3.3, slope: 0.28, cap: 3, over: 0.4, mat: 'roof', layer, seed: S, cert: LIKE, cell: 1.3 });
  // The terrace over the lower rooms, its edge high over the garden; steps down from it.
  const stairs = flat(P, 33.4, 41.2, 1.4, 3), room = flat(P, front, 37.7, 11.8, 20.2);
  tiles(diff(union(flat(P, front, 37.8, 0, 30.05), flat(P, 37.6, 42.2, 0, 9.8)), room, stairs), 0.02, now ? 'ruinfloor' : 'slabs', layer, e(), 3);
  for (const [a, b] of [[[front, 0], [front, 11.8]], [[front, 20.2], [front, 30.2]], [[42.2, 0.1], [front, 0.1]], [[33.4, 3.15], [40.6, 3.15]], [[33.3, 3.15], [33.3, 0.1]]]) line(a, b, 0.85, { t: 0.3, base: -0.3, mats: [mo, mo], faces: [0, 0] });
  below(`diomede-low-${layer}`, P(14, 15), E, () => {
    for (let k = 0; k < 20; k++) box(M, 'stone', layer, P(41.2 - (k + 0.5) * 0.39, 2.2), E - 0.1, 0.41, 1.6, 0.1 - (E * (19 - k)) / 20, F.ang, e());
    for (const b of [1.4, 3]) quad(M, mk, layer, [[...P(33.4, b), E], [...P(41.2, b), E], [...P(41.2, b), 0], [...P(33.4, b), 0]], [...minus(P(0, b < 2 ? 1 : -1), P(0, 0)), 0], [[0, 0], [7.8, 0], [7.8, 4.3], [0, 4.3]], e(DUG, 217, 1));
    // The garden's front: pillars, a walk behind them, the lower rooms with their vaults.
    const doors = [2.2, 6.2, 10.4, 14.9, 19.6, 24, 28];
    line([33, -0.2], [33, 30.2], -0.35, { base: E - 0.6, openings: doors.map((c) => ({ t0: c - 0.55, t1: c + 0.95, sill: E, head: E + 2.5 })), mats: [mk, mk], faces: [1, 1], seed: 24 });
    line([38, 30.2], [38, -0.2], -0.1, { base: E - 0.6, openings: [{ t0: 27.1, t1: 28.9, sill: E - 0.6, head: 0 }], mats: [mk, mk], faces: [1, 1] }); line([front - 0.1, 30.05], [38, 30.05], -0.1, { base: E - 0.6, openings: [{ t0: 0.6, t1: 2.6, sill: E, head: E + 2.6 }], mats: [mo, mk], faces: [0, 1] }); line([38, 0], [33, 0], -0.1, { base: E - 0.6 });
    for (const b of [4.3, 8.4, 12.6, 17.2, 21.8, 26]) line([33, b], [38, b], -0.4, { base: E - 0.6, mats: [mk, mk], faces: [1, 1], seed: Math.round(b * 37) % 210 });
    tiles(diff(flat(P, front, 38, 0, 30), stairs), E + 0.03, ground, layer, e(), 3); floor(M, diff(flat(P, front, 38, 0, 30), stairs), -0.36, 'plaster-in', layer, [217, 1, now ? KNOWN : LIKE, 0], undefined, true);
    const post = (a, b, h0, h1) => box(M, mk, layer, P(a, b), h0, 0.5, 0.5, h1 - h0, F.ang, [now ? 60 : 20, 1, now ? KNOWN : DUG, 0]);
    for (let k = 0; k <= 16; k++) post(front, (29.8 * k) / 16, E - 0.4, -0.4);
    beam(M, mo, layer, [...P(front, -0.2), -0.35], [...P(front, 30), -0.35], 0.55, 0.7, e(LIKE, S, 0));
    // Round the garden a walk behind pillars on three sides, higher than the garden and over the wine cellar; a promenade on its roof.
    // Its south arm stops short of the house, where one comes in from the fields.
    const walk = union(flat(P, -3.5, front - 0.1, 29.8, 33.2), flat(P, -3.5, 0, -3.5, 33.2), flat(P, -3.5, 26.4, -3.5, 0)), step = E + 0.84;
    tiles(walk, step, ground, layer, e(), 3); rim(M, walk, E - 0.4, step, mk, layer, e(DUG, 60, 1));
    for (const [a, b] of [[26.6, -1.7], [0.2, 14.9]]) box(M, 'stone', layer, P(a, b), E - 0.1, 0.42, 2.4, 0.52, F.ang, e());
    const high = (h) => (now ? h : 0.55), outer = { base: E - 0.8, mats: [mk, mo], faces: [1, 0] };
    line([33, 33.2], [-3.5, 33.2], high(-1), outer); line([-3.5, 33.2], [-3.5, -3.5], high(-1.3), { ...outer, openings: [{ t0: 17.5, t1: 19.1, sill: step, head: step + 2.3 }] }); line([-3.5, -3.5], [33, -3.5], high(-1), { ...outer, openings: [{ t0: 32.6, t1: 34.4, sill: E, head: E + 2.4 }] }); line([33, -3.5], [33, 0], high(-0.1), outer);
    for (let k = 0; k <= 16; k++) for (const [a, b] of [[(29.7 * k) / 16, 29.8], [0, (29.8 * k) / 16], [(29.7 * k) / 16, 0]]) if ((b > 1 && a < 28.8 && (a > 0 || (b > 1 && b < 29))) || (b === 0 && a < 26.5)) post(a, b, step, now && hash(k, a, b) < 0.4 ? step + 1.2 : -0.45);
    if (!now) {
      floor(M, walk, -0.42, 'plaster-in', layer, [217, 1, LIKE, 0], undefined, true); tiles(walk, -0.1, 'slabs', layer, e(LIKE), 3);
      for (const [a, b] of [[[0, 29.8], [front, 29.8]], [[0, 0], [0, 29.8]], [[26.4, 0], [0, 0]], [[26.4, -3.5], [26.4, 0]]]) { beam(M, mo, layer, [...P(...a), -0.25], [...P(...b), -0.25], 0.5, 0.36, e(LIKE, S, 0)); line(a, b, 0.7, { t: 0.2, base: -0.1, mats: [mo, mo], faces: [0, 0], cert: LIKE }); }
    }
    // The two garden rooms at the far corners.
    for (const b0 of [33.2, -7.5]) {
      const r = [-3.6, 1.2, b0, b0 + 4], q = [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]];
      for (let i = 0; i < 4; i++) line(q[i], q[(i + 1) % 4], now ? step + 1.3 : -0.95, outer);
      if (!now) roof(M, flat(P, ...r), { eave: -0.95, slope: 0.35, cap: 3, over: 0.4, mat: 'roof', layer, seed: S, cert: LIKE, cell: 1 });
    }
    // The garden: the fish pond with its niches, the arbour for dining behind it, trees.
    tiles(diff(flat(P, 0, front, 0, 29.8), flat(P, 2.9, 11.2, 11.8, 18)), E, 'garden', layer, e(), 3); tiles(flat(P, 26.4, 33, -3.5, 0), E + 0.02, now ? 'ruinfloor' : 'slabs', layer, e(), 3);
    const end = (r) => Array.from({ length: 9 }, (_, k) => { const f = (k / 8) * Math.PI; return [18.6 + r * Math.sin(f), 14.9 - r * Math.cos(f)]; }), basin = closed([...end(2.6), [12.8, 17.5], [12.8, 12.3]].map((p) => P(...p))), brim = closed([...end(3.1), [12.3, 18], [12.3, 11.8]].map((p) => P(...p)));
    floor(M, diff(brim, basin), E + 0.42, 'marble', layer, e()); rim(M, brim, E - 0.2, E + 0.42, mk, layer, e(DUG, 217, 1)); rim(M, basin, E - 0.2, E + 0.42, mk, layer, e(DUG, 217, 1), false); floor(M, basin, E + (now ? 0.06 : 0.3), now ? 'ruinfloor' : 'water', layer, e());
    tiles(flat(P, 2.9, 11.2, 11.8, 18), E + 0.4, 'slabs', layer, e(), 3); rim(M, flat(P, 2.9, 11.2, 11.8, 18), E - 0.2, E + 0.4, 'stone', layer, e());
    for (const a of [3.2, 7, 10.8]) for (const b of [12.1, 17.7]) pillar(layer, P(a, b), E + 0.4, COL(now ? 1.9 : 2.7, 0.2), 10, e());
    if (!now) {
      for (let k = 0; k <= 8; k++) beam(M, 'wood', layer, [...P(3 + k * 0.99, 11.6), E + 3.2], [...P(3 + k * 0.99, 18.2), E + 3.2], 0.1, 0.12, e(LIKE, 60));
      for (const b of [12.1, 17.7]) beam(M, 'wood', layer, [...P(2.8, b), E + 3.1], [...P(11.3, b), E + 3.1], 0.14, 0.14, e(LIKE, 60));
      for (const s of [-1, 1]) box(M, 'plaster-in', layer, P(7, 14.9 + s * 1.95), E + 0.4, 3.6, 1.2, 0.5, F.ang, e(LIKE, 30, 1));
      box(M, 'marble', layer, P(7, 14.9), E + 0.4, 1, 1, 0.6, F.ang, e(LIKE));
    }
  });
  if (!now) clear.push(rect(P, -6, 80, -9, 46));
  for (const [a, b, k, s] of [[25, 5, 'laurel', 0.75], [25, 24.5, 'laurel', 0.75], [19, 5, 'pomegranate', 0.9], [19, 24.5, 'fig', 0.7], [13, 5, 'apple', 0.8], [13, 24.5, 'pomegranate', 0.9], [7, 5, 'fig', 0.7], [7, 24.5, 'apple', 0.8]]) plants.push([layer, ...P(a, b), k, now ? s * 0.8 : s, E]);
  plants.push([layer, ...P(54.4, 18), 'oleander', 0.6, 0]);
}

// ================================================================== the farm at Villa Regina
for (const layer of EPOCHS) {
  const now = layer === 'now', id = 'regina', h = now ? -14.95 : -8.1, S = REGINA.seed, e = (c = DUG, s = S, f = 2) => [s, f, now ? KNOWN : c, 0];
  const F = house(id, REGINA, layer, h, { round: [[-0.3, 2], [9.5, 2], [9.5, -0.3], [18.8, -0.3], [29, 2], [29, 11.5], [22.7, 14], [19.6, 19.2], [14.8, 24.5], [7.5, 24.5], [3.5, 19], [3.5, 7.7], [-0.3, 7.7]], stand: 1.6 }), { P } = F;
  // The cellar under the open sky: eighteen jars sunk in the ground, their lids on.
  for (const a of [11, 12.3, 13.6, 14.9, 16.2, 17.5]) for (const b of [1.6, 3.2, 4.8]) {
    lathe(M, 'jar', layer, P(a, b), 0.02, DOLIUM.map(([r, y]) => [r * 1.35, y * 1.35]), 12, [seedAt(a, b), 2, now ? KNOWN : DUG, 0]);
    if (!now) lathe(M, 'jar', layer, P(a, b), 0.16, [[0.5, 0], [0.48, 0.05], [0.12, 0.09], [0.1, 0.16], [0.001, 0.17]], 12, [seedAt(b, a), 2, DUG, 0]);
  }
  for (const [a, b] of [[19.2, 11], [19.2, 8.2], [19.2, 5.6], [17.6, 11], [15.6, 11], [13.7, 11], [11.8, 11], [10, 11]]) pillar(layer, P(a, b), 0.02, COL(now ? 1.5 : 2.4, 0.21), 9, e());
  beam(M, 'wood', layer, [...P(9.85, 11), 2.52], [...P(19.3, 11), 2.52], 0.24, 0.26, e(LIKE, 60)); beam(M, 'wood', layer, [...P(19.2, 11), 2.52], [...P(19.2, 2.3), 2.52], 0.24, 0.26, e(LIKE, 60));
  press(P(13.7, 21.6), F.ang + Math.PI, 4.8, layer, e());
  // The treading floor, a step up.
  box(M, 'plaster-in', layer, P(9.4, 16.3), 0, 2.8, 4.6, 0.42, F.ang, e(DUG, 217));
  // The kitchen's hearth and oven.
  box(M, 'oven', layer, P(17, 16.2), 0, 1.5, 1.5, 0.35, F.ang, e()); lathe(M, 'oven', layer, P(18.2, 17.8), 0, [[0.8, 0], [0.8, 0.8], [0.7, 1.25], [0.4, 1.6], [0.001, 1.7]], 11, e());
  // The threshing floor, with its low rim.
  tiles(flat(P, 18.7, 26, -5.3, 2.2), 0.06, 'slabs', layer, e(), 3); rim(M, flat(P, 18.7, 26, -5.3, 2.2), -0.6, 0.06, 'stone', layer, e());
  for (const [A, B] of [[[18.7, -5.3], [26, -5.3]], [[26, -5.3], [26, 2.2]]]) wall(M, P(...A), P(...B), { t: 0.3, base: 0, top: () => 0.4, mats: now ? ['ruin', 'ruin'] : ['plaster-out', 'plaster-out'], faces: [0, 0], seed: S, cert: now ? KNOWN : DUG, layer });
  for (const [a, b, k, s] of [[33, 14, 'olive', 0.9], [24.5, 17.5, 'fig', 0.8], [-3, 21, 'oak', 0.8]]) plants.push([layer, ...P(a, b), k, s, null]);
  if (now) continue;
  jars(P, 4.4, 14.6, 4, 3, layer); jars(P, 10.4, 12.9, 3, 1, layer);
  // Straw on the threshing floor, firewood behind the kitchen, a basket.
  for (const [a, b, r] of [[21, -2, 1.3], [23.6, -0.4, 0.9]]) lathe(M, 'basket', layer, P(a, b), 0.06, [[r, 0], [r * 0.9, r * 0.45], [r * 0.5, r * 0.85], [0.001, r]], 10, [200, 2, GUESS, 0]);
  for (let k = 0; k < 7; k++) { const b = 19.75 + (k % 3) * 0.16, y = 0.1 + Math.floor(k / 3) * 0.15; beam(M, 'wood', layer, [...P(15.2 + k * 0.05, b), y], [...P(17.4 + k * 0.05, b), y], 0.14, 0.14, e(GUESS, 40 + k * 25)); }
  lathe(M, 'basket', layer, P(8.6, 12.9), 0.02, [[0.22, 0], [0.32, 0.38], [0.3, 0.38], [0.001, 0.1]], 10, e(GUESS, 90));
  clear.push(rect(P, -2, 31, -7.5, 26.5));
}

// ================================================================== the road of tombs
const ROAD = O.road, along = (() => {
  const cum = [0];
  for (let i = 1; i < ROAD.length; i++) cum.push(cum[i - 1] + len(ROAD[i - 1], ROAD[i]));
  return { L: cum.at(-1), at: (s, off = 0) => { let i = 1; while (i < ROAD.length - 1 && cum[i] < s) i++; const a = ROAD[i - 1], b = ROAD[i], l = cum[i] - cum[i - 1], t = (s - cum[i - 1]) / l, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return [a[0] + (b[0] - a[0]) * t - d[1] * off, a[1] + (b[1] - a[1]) * t + d[0] * off]; } };
})();
/** The nearest place on the road to a point. */
const toRoad = (p) => { let best = [Infinity, p]; for (let s = 0; s <= along.L; s += 0.5) { const q = along.at(s), d = len(p, q); if (d < best[0]) best = [d, q]; } return best[1]; };
{
  // Its lava paving, the kerbs, the footways; it runs on as a gravel road.
  M.group('road', -700, 250, 0);
  const HALF = 2.15, WALKWAY = 1.35, H = 0.16, e = [0, 2, KNOWN, 0], s0 = 1.2, s1 = along.L - 3, N = Math.ceil((s1 - s0) / 3), low = (s) => -0.22 * Math.max(0, (s - (s1 - 14)) / 14);
  for (let k = 0; k < N; k++) {
    const p = s0 + ((s1 - s0) * k) / N, q = s0 + ((s1 - s0) * (k + 1)) / N, two = (o, h) => [[...along.at(p, o), h + low(p)], [...along.at(q, o), h + low(q)]], d = minus(along.at(q), along.at(p)), l = Math.hypot(...d), side = [-d[1] / l, d[0] / l];
    for (const [a, b] of [[-HALF, 0], [0, HALF]]) { const [u, v] = two(a, 0), [x, y] = two(b, 0); quad(M, 'paving', 'both', [u, v, y, x], [0, 0, 1], [[a, p], [a, q], [b, q], [b, p]], e); }
    for (const g of [-1, 1]) {
      const [a, b] = two(g * HALF, 0), [c, f] = two(g * HALF, H), [u, v] = two(g * (HALF + WALKWAY), H), [x, y] = two(g * (HALF + WALKWAY), -0.6);
      quad(M, 'kerb', 'both', [a, b, f, c], [-side[0] * g, -side[1] * g, 0], [[p, 0], [q, 0], [q, H], [p, H]], e);
      quad(M, 'sidewalk', 'both', [c, f, v, u], [0, 0, 1], [[p, 0], [q, 0], [q, WALKWAY], [p, WALKWAY]], e);
      quad(M, 'kerb', 'both', [x, y, v, u], [side[0] * g, side[1] * g, 0], [[p, 0], [q, 0], [q, 0.8], [p, 0.8]], e);
    }
  }
}
const g0 = -0.25, WHITEWASH = 210, TOMB = Object.fromEntries(O.tombs.map((t) => [t.id, t.poly.slice(0, -1)]));
/** A frame at a place, turned so that its front (towards -b) looks as nearly as may be at the road, on one of the four sides of `base`. */
function facing(at, base) {
  const r = toRoad(at), look = Math.atan2(r[1] - at[1], r[0] - at[0]), ang = [0, 1, 2, 3].map((k) => base + (k * Math.PI) / 2).reduce((x, y) => (Math.cos(y - Math.PI / 2 - look) > Math.cos(x - Math.PI / 2 - look) ? y : x));
  return { ...frame(at, ang), at };
}
/** A tomb's own frame from its outline: a along its front; its breadth w and depth d (or as given). */
function stand(id, size = {}) {
  const r = TOMB[id], m = mean(r), sides = r.map((p, i) => [p, r[(i + 1) % r.length]]).sort((x, y) => len(...y) - len(...x)), f = facing(m, Math.atan2(sides[0][1][1] - sides[0][0][1], sides[0][1][0] - sides[0][0][0])), u = f.u;
  const as = r.map((p) => (p[0] - m[0]) * u[0] + (p[1] - m[1]) * u[1]), bs = r.map((p) => -(p[0] - m[0]) * u[1] + (p[1] - m[1]) * u[0]), a0 = Math.min(...as), a1 = Math.max(...as), b0 = Math.min(...bs), b1 = Math.max(...bs), c = f.P((a0 + a1) / 2, (b0 + b1) / 2);
  return { ...frame(c, f.ang), at: c, w: a1 - a0, d: b1 - b0, ...size };
}
const both = (make) => { for (const layer of EPOCHS) { M.group(`tombs-${layer}`, -690, 240, 0); make(layer, layer === 'now'); } };
/** Its footprint, in a walker's way. */
const foot = (f) => block(rect(f.P, -f.w / 2, f.w / 2, -f.d / 2, f.d / 2));
/** A tomb like an altar: a base, marble steps, the altar with its bolsters. `carved`: with its inscription and reliefs kept. */
function altar(f, h, { base = 1.6, steps = 3, big = 0.62, high = 1.5, mat = 'marble', under = 'ashlar', carved = false }) {
  const { w, d } = f, slab = (a, b, y, ww, dd, t, m, layer, e) => box(M, m, layer, f.P(a, b), y, ww, dd, t, f.ang, e);
  both((layer, now) => {
    const e = [seedAt(...f.at), 0, KNOWN, 0], e2 = [seedAt(...f.at), 2, KNOWN, 0];
    slab(0, 0, h - 0.6, w, d, base + 0.6, under, layer, e); slab(0, 0, h + base - 0.16, w + 0.16, d + 0.16, 0.16, under, layer, e2);
    let y = h + base, sw = w * 0.92, sd = d * 0.92;
    for (let k = 0; k < steps; k++) { slab(0, 0, y, sw, sd, 0.24, mat, layer, e2); y += 0.24; sw -= 0.42; sd -= 0.42; }
    const aw = Math.min(sw, w * big), ad = Math.min(sd, d * big), t = y + 0.26 + high;
    slab(0, 0, y, aw + 0.14, ad + 0.14, 0.12, mat, layer, e2); slab(0, 0, y + 0.12, aw, ad, high, mat, layer, e2); slab(0, 0, y + 0.12 + high, aw + 0.2, ad + 0.2, 0.14, mat, layer, e2);
    // The frames of its panels.
    for (const [a, b, l, turned] of [[0, -ad / 2 - 0.012, aw - 0.24, 0], [aw / 2 + 0.012, 0, ad - 0.24, 1], [-aw / 2 - 0.012, 0, ad - 0.24, 1]]) for (const [o, y0, wide, tall] of [[0, y + 0.24, l, 0.06], [0, y + high - 0.06, l, 0.06], [-l / 2, y + 0.24, 0.06, high - 0.24], [l / 2, y + 0.24, 0.06, high - 0.24]]) box(M, mat, layer, turned ? f.P(a, b + o) : f.P(a + o, b), y0, turned ? 0.05 : wide, turned ? wide : 0.05, tall, f.ang, e2);
    if (carved) { for (let k = 0; k < 4; k++) box(M, 'bronze', layer, f.P(0, -ad / 2 - 0.004), y + high * 0.82 - k * 0.15, aw * (0.62 - 0.1 * (k % 2)), 0.012, 0.05, f.ang, [30, 2, KNOWN, 0]); slab(0, -ad / 2 - 0.02, y + 0.34, 0.7, 0.06, 0.2, mat, layer, e2); }
    if (!now || carved) for (const s of [-1, 1]) drum(M, mat, layer, [...f.P(s * (aw / 2 - 0.04), 0), t + 0.12], [-Math.sin(f.ang), Math.cos(f.ang)], 0.17, ad + 0.16, 12, e2);
  });
  foot(f);
}
/** A walled plot: its wall as high as `hh`; door: [which side, how far along it]; `towers` on it; `open`: sides without a wall. */
function plot(ring, hh, { door = null, towers = false, seed = WHITEWASH, open = [] } = {}) {
  const sides = ring.map((a, i) => [a, ring[(i + 1) % ring.length], i]).filter(([, , i]) => !open.includes(i));
  both((layer, now) => sides.forEach(([a, b, i]) => {
    const L = len(a, b), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    wall(M, a, b, { t: 0.32, base: g0 - 0.5, top: (s) => g0 + (now ? hh * (0.7 + 0.25 * noise1(s / 2.2 + i, 6)) : hh), openings: door?.[0] === i ? [{ t0: door[1] - 0.45, t1: door[1] + 0.45, sill: g0, head: g0 + 1.6 }] : [], mats: now ? ['ruin', 'ruin'] : ['plaster-out', 'plaster-out'], faces: [0, 0], seed, cert: KNOWN, layer, step: 2 });
    if (towers) for (const s of [0, L / 2]) {
      const p = [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L];
      box(M, now ? 'ruin' : 'marble', layer, p, g0 + hh * 0.85, 0.42, 0.42, 0.62, ang, [120, 0, KNOWN, 0]);
      if (!now) lathe(M, 'marble', layer, p, g0 + hh * 0.85 + 0.62, [[0.28, 0], [0.001, 0.26]], 4, [120, 0, KNOWN, 0], 1, 1, ang + Math.PI / 4);
    }
  }));
  for (const [a, b, i] of sides) if (door?.[0] !== i) { const l = len(a, b) || 1, n = [(-(b[1] - a[1]) / l) * 0.2, ((b[0] - a[0]) / l) * 0.2]; block([[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]]); }
}
/** A tomb like a small temple: a podium, a room behind pilasters, on top a gable, or columns round statues, or a round pavilion. */
function shrine(f, h, { podium = 1.4, high = 3.2, top = 'gable', garlands = false, posts = 4 }) {
  const { w, d } = f;
  both((layer, now) => {
    const e = [160, 0, KNOWN, 0], e2 = [160, 2, KNOWN, 0], up = [160, 2, LIKE, 0], y = h + podium, hi = now ? high * 0.82 : high;
    box(M, 'ashlar', layer, f.P(0, 0), h - 0.6, w, d, podium + 0.6, f.ang, e); box(M, 'ashlar', layer, f.P(0, 0), y - 0.18, w + 0.18, d + 0.18, 0.18, f.ang, e2);
    box(M, now ? 'ruin' : 'plaster-out', layer, f.P(0, 0), y, w - 0.5, d - 0.5, hi, f.ang, [WHITEWASH, 0, KNOWN, 0]);
    for (const [L, off, turned] of [[w - 0.5, d / 2 - 0.25, 0], [d - 0.5, w / 2 - 0.25, 1]]) for (const s of [-1, 1]) for (let k = 0; k < posts; k++) {
      const gap = (L - 0.32) / (posts - 1), o = -L / 2 + 0.16 + gap * k, p = turned ? f.P(s * off, o) : f.P(o, s * off);
      box(M, now ? 'ruin' : 'marble', layer, p, y, 0.34, 0.34, hi, f.ang, e2);
      if (!now) box(M, 'marble', layer, p, y + hi - 0.3, 0.44, 0.44, 0.3, f.ang, e2);
      // Garlands of leaves and fruit, hung from one to the next.
      const hung = (t) => { const oo = o + gap * t, r = turned ? f.P(s * (off + 0.06), oo) : f.P(oo, s * (off + 0.06)); return [...r, y + hi * 0.72 - 0.55 * Math.sin(Math.PI * t)]; };
      if (garlands && k + 1 < posts) for (let i = 0; i < 5; i++) beam(M, 'marble', layer, hung(i / 5), hung((i + 1) / 5), 0.14, 0.14, [40, 2, KNOWN, 0]);
    }
    if (now) return;
    const t = y + hi + 0.32;
    box(M, 'marble', layer, f.P(0, 0), y + hi, w - 0.1, d - 0.1, 0.32, f.ang, up);
    if (top === 'round') {
      const r = Math.min(w, d) * 0.4;
      for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * Math.PI; lathe(M, 'marble', layer, f.P(r * Math.cos(a), r * Math.sin(a)), t, COL(2.3, 0.14), 8, up); }
      lathe(M, 'marble', layer, f.P(0, 0), t + 2.3, [[0.001, 0], [r + 0.25, 0], [r + 0.25, 0.3], [r * 0.7, 0.75], [r * 0.25, 1.1], [0.001, 1.25]], 20, up);
      for (const a of [0.7, 2.6, 4.6]) lathe(M, 'marble', layer, f.P(r * 0.42 * Math.cos(a), r * 0.42 * Math.sin(a)), t, STATUE, 9, up);
      return;
    }
    if (top === 'columns') {
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]]) lathe(M, 'marble', layer, f.P(a * (w / 2 - 0.5), b * (d / 2 - 0.5)), t, COL(2.1, 0.15), 8, up);
      box(M, 'marble', layer, f.P(0, 0), t + 2.1, w - 0.3, d - 0.3, 0.3, f.ang, up);
      for (const a of [-0.9, 0.9]) lathe(M, 'marble', layer, f.P(a, 0), t, STATUE, 9, up);
    }
    gableOver(f, t + (top === 'columns' ? 2.4 : 0), w * 0.2, layer, up, 'marble');
  });
  foot(f);
}
/** A little gabled roof over a tomb's frame, its gables front and back. */
function gableOver({ P, w, d }, y, rise, layer, e, ends) {
  const hw = w / 2 + 0.08, hd = d / 2 + 0.08, front = minus(P(0, -1), P(0, 0));
  for (const s of [-1, 1]) { const c = [[...P(s * hw, -hd), y - 0.03], [...P(s * hw, hd), y - 0.03], [...P(0, hd), y + rise], [...P(0, -hd), y + rise]]; quad(M, 'roof', layer, c, nrm(c[0], c[1], c[2]), [[0, 0], [1, 0], [1, 1], [0, 1]], e); }
  for (const s of [-1, 1]) tri(M, ends, layer, [[...P(-w / 2, (s * d) / 2), y], [...P(w / 2, (s * d) / 2), y], [...P(0, (s * d) / 2), y + rise]], [front[0] * -s, front[1] * -s, 0], [[0, 0], [w, 0], [w / 2, rise]], e);
}
/** A half-round bench with a high back, open to the road; a statue on its pedestal behind it. */
function bench(id, statue) {
  const r = TOMB[id], [p, q] = r.map((a, i) => [a, r[(i + 1) % r.length]]).sort((x, y) => len(...y) - len(...x))[0], c = mean([p, q]), R = len(p, q) / 2 - 0.1, f = facing(c, Math.atan2(q[1] - p[1], q[0] - p[0])), N = 14, at = (k, rr) => { const a = (k / N) * Math.PI; return f.P(rr * Math.cos(a), rr * Math.sin(a) * 0.86); };
  both((layer) => {
    const e = [90, 0, KNOWN, 0], e2 = [90, 2, KNOWN, 0], y = 0.02;
    for (let k = 0; k < N; k++) {
      const up = (rr, h0, h1, g) => { const m = minus(at(k + 0.5, 1), f.P(0, 0)); quad(M, 'ashlar', layer, [[...at(k, rr), h0], [...at(k + 1, rr), h0], [...at(k + 1, rr), h1], [...at(k, rr), h1]], [m[0] * g, m[1] * g, 0], [[k * 0.6, h0], [k * 0.6 + 0.6, h0], [k * 0.6 + 0.6, h1], [k * 0.6, h1]], e); };
      const lid = (r0, r1, h) => quad(M, 'ashlar', layer, [[...at(k, r0), h], [...at(k + 1, r0), h], [...at(k + 1, r1), h], [...at(k, r1), h]], [0, 0, 1], [[k, 0], [k + 1, 0], [k + 1, 0.5], [k, 0.5]], e2);
      up(R - 0.75, y - 0.3, y + 0.46, -1); lid(R - 0.75, R - 0.25, y + 0.46); up(R - 0.25, y + 0.46, y + 1.25, -1); lid(R - 0.25, R, y + 1.25); up(R, g0 - 0.4, y + 1.25, 1);
    }
    // Winged lions' paws at the ends.
    for (const s of [-1, 1]) { box(M, 'ashlar', layer, f.P(s * (R - 0.4), -0.16), g0 - 0.3, 0.78, 0.36, 0.76, f.ang, e2); box(M, 'ashlar', layer, f.P(s * (R - 0.14), -0.12), 0.4, 0.26, 0.3, 0.75, f.ang, e2); drum(M, 'ashlar', layer, [...f.P(s * (R - 0.4), -0.34), 0.08], f.u, 0.17, 0.6, 9, e2); }
    floor(M, closed(Array.from({ length: N + 1 }, (_, k) => at(k, R - 0.75))), y, 'stone', layer, e2);
    if (!statue) return;
    box(M, 'ashlar', layer, f.P(0, R * 0.86 + 0.45), g0 - 0.3, 0.8, 0.8, 1.9, f.ang, e);
    if (layer === 'then') lathe(M, 'marble', layer, f.P(0, R * 0.86 + 0.45), g0 + 1.6, STATUE, 10, [0, 2, LIKE, 0]);
  });
  block([...Array.from({ length: N + 1 }, (_, k) => at(k, R)), ...Array.from({ length: N + 1 }, (_, k) => at(N - k, R - 0.75))]);
}
/** A vaulted niche open to the road, a seat round it, under a gable. */
function niche(f, h, { high = 2.2, gable = 0.9, paint = 38, stone = false }) {
  const { w, d } = f;
  both((layer, now) => {
    const e = [WHITEWASH, 0, KNOWN, 0], r = w / 2 - Math.max(0.24, w * 0.13), top = h + high + 0.35, m = now ? 'ruin' : 'plaster-out', c = rect(f.P, -w / 2, w / 2, -d / 2, d / 2), seat = [90, 2, KNOWN, 0], deep = Math.min(0.36, d * 0.2);
    arcade(c[0], c[1], { n: 1, r, spring: h + high - r, base: h, top, depth: d - 0.35, back: now ? 'ruin' : 'plaster-in', mat: m, layer, inner: paint, e: [WHITEWASH, 0, KNOWN, 0] });
    for (let i = 0; i < 4; i++) { const [p, q] = [c[i], c[(i + 1) % 4]], l = len(p, q), y1 = i ? top : h; quad(M, m, layer, [[...p, h - 0.6], [...q, h - 0.6], [...q, y1], [...p, y1]], [(q[1] - p[1]) / l, -(q[0] - p[0]) / l, 0], [[0, h - 0.6], [l, h - 0.6], [l, y1], [0, y1]], e); }
    floor(M, flat(f.P, -r, r, -d / 2, d / 2 - 0.35), h + 0.02, 'stone', layer, [0, 2, KNOWN, 0]);
    for (const s of [-1, 1]) box(M, 'ashlar', layer, f.P(s * (r - deep / 2), 0), h, deep, d - 0.75, high * 0.2, f.ang, seat);
    box(M, 'ashlar', layer, f.P(0, d / 2 - 0.35 - deep / 2), h, 2 * r, deep, high * 0.2, f.ang, seat);
    gableOver(f, top, gable, layer, [120, 2, now ? KNOWN : LIKE, 0], now ? 'ruin' : 'marble');
    if (stone) { box(M, 'marble', layer, f.P(0, d / 2 - 0.45), h + 0.45, 0.6, 0.16, 1.1, f.ang, [0, 2, KNOWN, 0]); box(M, 'marble', layer, f.P(0, 0), h, 0.45, 0.45, 0.8, f.ang, [0, 2, KNOWN, 0]); }
  });
  foot(f);
}
/** Stones in the shape of a head and neck, one for each of the dead buried by them. */
const busts = (f, list) => both((layer) => { for (const [a, b, s = 1] of list) lathe(M, 'marble', layer, f.P(a, b), g0 - 0.05, BUST.map(([r, y]) => [r * s, y * s]), 9, [seedAt(a, b), 2, KNOWN, 0], 1.5, 0.7, f.ang); });
/** Blocks left lying where a tomb was being built. */
const site = (f) => { both((layer, now) => { box(M, now ? 'ruin' : 'ashlar', layer, f.P(0, 0), g0 - 0.5, f.w, f.d, 1.1, f.ang, [120, 0, KNOWN, 0]); if (!now) for (let k = 0; k < 6; k++) box(M, 'ashlar', layer, f.P(-1.6 + (k % 3) * 0.95, f.d / 2 + 1.1 + Math.floor(k / 3) * 0.7), g0, 0.8, 0.55, 0.5, f.ang + 0.2 * k, [seedAt(k, 2), 2, LIKE, 0]); }); foot(f); };

// ---- the south side, from the gate: the benches and tombs the town gave, the tomb of the Istacidii behind them
niche(stand('473873045'), 0, { high: 2.1, paint: 180, stone: true });
bench('473873046', true); bench('473873041', false);
altar(stand('473873043', { w: 3.4, d: 3.4 }), g0, { base: 1.1, steps: 1, big: 0.86, high: 2.3, mat: 'ashlar', under: 'stone' });
shrine(stand('473873042'), g0 + 0.7, { podium: 1.1, high: 3.6, top: 'round' });
altar(stand('505047447'), g0, { base: 0.4, steps: 1, high: 0.9 }); busts(stand('505047447'), [[-2.6, 1], [-3.2, 0], [-2.6, -1.4, 0.8], [2.6, 3]]);
plot([[-612.8, 201.2], [-617.5, 189.4], [-625.1, 193], [-619, 208.4]], 1.3, { open: [3], door: [0, 6] });
// ---- the north side: from the gate to the villa with the mosaic columns
altar(stand('473873039'), g0, { base: 2, steps: 2, high: 1.8, mat: 'ashlar' });
{
  const f = stand('505054341');
  plot(rect(f.P, -f.w / 2 - 0.4, f.w / 2 + 0.4, -f.d / 2 - 0.3, f.d / 2 + 0.6), 2.2, { door: [0, 1.2] });
  both((layer) => box(M, 'ashlar', layer, f.P(-1, 0.5), g0, 0.9, 0.7, 0.8, f.ang, [60, 2, KNOWN, 0]));
}
altar(stand('505054344', { w: 3.2, d: 3.2 }), g0, { base: 1.4, steps: 1, big: 0.8, high: 1.6, mat: 'ashlar' });
plot(TOMB['473873038'].slice(0, 4), 1.9, { door: [0, 2.6] });
shrine(stand('473873036', { w: 3.3, d: 2.7 }), g0, { podium: 1, high: 2.9, garlands: true, posts: 3 });
plot(TOMB['505054345'].slice(0, 4), 1.7, { door: [1, 1.2] });
altar(stand('505054346'), g0, { base: 1.7, steps: 1, high: 1.3, under: 'marble' });
niche(stand('505054347', { w: 4.9, d: 3.6 }), 0, { high: 3.5, gable: 1.2, paint: 30 });
// ---- the south side, further out: 16 to 23 on Mau's plan
altar(stand('473873011'), g0, { base: 1.7, steps: 1, high: 1.4, under: 'stone', mat: 'ashlar' });
altar(stand('473873008', { w: 3.7, d: 3 }), g0, { base: 2.2, carved: true, under: 'marble' });
plot([[-722.6, 254.6], [-717.1, 252.2], [-720.1, 245.7], [-726.3, 248.1]], 1.7, { door: [0, 4.6] });
{
  // The round tomb: a drum of masonry on a square base, in a wall with little towers.
  const c = [-726.7, 252.3], f = { ...frame(c, Math.atan2(-1.9, 4.6)), at: c, w: 4.3, d: 4.3 };
  plot([[-722.8, 254.5], [-726.4, 248.2], [-730.8, 250], [-727.4, 256.4]], 1.8, { towers: true, door: [3, 1] });
  both((layer, now) => {
    box(M, now ? 'ruin' : 'plaster-out', layer, f.P(0, 0), g0 - 0.5, 4.3, 4.3, 1.8, f.ang, [WHITEWASH, 0, KNOWN, 0]);
    // (Its side by itself, with its measures round it, so that the stucco and the stone don't stretch.)
    const N = 28, R = 2.05, at = (k) => { const a = (k / N) * 2 * Math.PI; return [c[0] + R * Math.cos(a), c[1] + R * Math.sin(a)]; }, y0 = g0 + 1.3, y1 = g0 + (now ? 4 : 4.2), w = (2 * Math.PI * R) / N;
    for (let k = 0; k < N; k++) { const a = ((k + 0.5) / N) * 2 * Math.PI; quad(M, now ? 'ruin' : 'plaster-out', layer, [[...at(k), y0], [...at(k + 1), y0], [...at(k + 1), y1], [...at(k), y1]], [Math.cos(a), Math.sin(a), 0], [[k * w, y0], [k * w + w, y0], [k * w + w, y1], [k * w, y1]], [WHITEWASH, 0, KNOWN, 0]); }
    lathe(M, now ? 'stone' : 'marble', layer, c, y1, now ? [[2.05, 0], [1.7, 0.18], [0.001, 0.25]] : [[2.05, 0], [2.2, 0.08], [2.2, 0.28], [1.4, 0.95], [0.7, 1.35], [0.001, 1.45]], N, [WHITEWASH, 0, now ? KNOWN : DUG, 0]);
  });
  foot(f);
}
plot([[-738, 254.4], [-730.6, 251.6], [-727.6, 256.4], [-735.8, 260]], 1.2, { open: [1], door: [2, 5] }); busts(frame([-733, 256], 2.75), [[0, 0, 1.1]]);
altar(stand('473872981', { w: 3.5, d: 3.3 }), g0, { base: 1.5, high: 1.7, carved: true, under: 'marble' }); plot([[-735.8, 260.2], [-738.1, 254.3], [-744.5, 256.9], [-742.1, 262.7]], 1.5, { towers: true });
{ const f = stand('505051798'); plot(rect(f.P, -1.9, 1.9, -1.5, 1.5), 1.6, { towers: true }); busts(f, [[0, 0.2, 1.2], [-0.8, 0.3], [0.8, 0.3]]); }
altar(stand('473872982', { w: 3.6, d: 3.4 }), g0, { base: 2.1, steps: 2, high: 1.8, big: 0.7, carved: true, under: 'marble' }); plot([[-752.4, 267.5], [-756.1, 260.4], [-749.4, 257.8], [-745.9, 264.5]], 1.4, { open: [3], towers: true });
{
  // The open-air dining room for the feasts of the dead: three couches of masonry, a table, an altar.
  const r = TOMB['473872986'].slice(0, 4), f = frame([-757.3, 266.3], Math.atan2(-2.6, 6.6));
  plot(r, 2.1, { door: [3, 2.4], seed: 20 });
  both((layer, now) => {
    const e = [now ? 60 : 38, 1, KNOWN, 0], m = now ? 'ruin' : 'plaster-in';
    for (const [a, b, w, d, h] of [[-1.65, 0, 1.1, 2.9, 0.75], [1.65, 0, 1.1, 2.9, 0.75], [0, -1.5, 4.4, 1.05, 0.75], [0, 0, 0.9, 0.9, 0.65]]) box(M, m, layer, f.P(a, b), g0, w, d, h, f.ang, e);
    lathe(M, 'marble', layer, f.P(0, 1.6), g0, [[0.28, 0], [0.2, 0.08], [0.2, 0.6], [0.28, 0.7], [0.001, 0.7]], 12, [0, 2, KNOWN, 0]);
  });
}
// ---- the tongue of land between the two roads: its end on higher ground, held by a wall along the street
{
  const ring = [[-738.9, 286.4], [-745.1, 277.8], [-747.5, 274.6], [-753.8, 277.8], [-765.7, 282.8], [-763.4, 285.3], [-755, 294.8], [-749.5, 300], [-744, 291]], h = g0 + 1.35;
  both((layer, now) => { tiles(closed(ring), h, 'garden', layer, [0, 2, KNOWN, 0], 3); rim(M, closed(ring), g0 - 0.6, h, now ? 'ruin' : 'ashlar', layer, [140, 0, KNOWN, 0]); });
  block(ring);
  niche(stand('505060835', { w: 2.5, d: 2.2 }), h, { high: 2.5, gable: 0.8, paint: 180 }); niche(stand('505060834', { w: 1.3, d: 1 }), h, { high: 1.3, gable: 0.4, paint: 180 }); niche(stand('505060831', { w: 1.6, d: 1.2 }), h, { high: 1.5, gable: 0.45, paint: 180 });
  shrine(stand('505060838', { w: 3.2, d: 2.6 }), h, { podium: 0.6, high: 2.2, posts: 3 }); shrine(stand('505060833', { w: 2.8, d: 2.2 }), h, { podium: 0.5, high: 2, posts: 3 });
}
shrine(stand('473872985', { w: 3.6, d: 3 }), g0, { podium: 1.9, high: 2.1, top: 'columns', posts: 3 });
altar(stand('473872983', { w: 3.6, d: 3.4 }), g0, { base: 1.2, steps: 1, high: 2.1, big: 0.8, mat: 'ashlar' });
{
  // The tomb with the marble door.
  const f = stand('473872984', { w: 3.6, d: 3.6 });
  both((layer, now) => { box(M, now ? 'ruin' : 'ashlar', layer, f.P(0, 0), g0 - 0.5, 3.6, 3.6, now ? 2.7 : 3, f.ang, [120, 0, KNOWN, 0]); box(M, 'marble', layer, f.P(0, -1.8), g0, 0.95, 0.12, 1.5, f.ang, [0, 2, KNOWN, 0]); });
  foot(f);
}
site(stand('505058444')); site(stand('505058445'));
{ const f = stand('505058446'); plot(rect(f.P, -1.6, 1.6, -1.4, 1.4), 0.8); }

// ---- the shops and inns between the tombs, behind their arcades
/** A row of shops along a frame's a, from a0 to a1: an arcade on piers in front (on the side of +b, or `out` -1: of -b), a walk
 * behind it, the shops, one roof over it all falling to the street. */
function shops(name, F, a0, a1, out, { n, deep = 5.6, porch = 2.6, eave = 3.9, today = true }) {
  const P = (a, b) => F.P(a, b * out), W = (a1 - a0) / n, seed = seedAt(...F.P(a0, 0)), front = -porch, back = -porch - deep, piers = Math.round((a1 - a0) / 2.75), ground = flat(F.P, a0, a1, Math.min(0, back * out), Math.max(0, back * out));
  for (const layer of today ? EPOCHS : ['then']) {
    const now = layer === 'now', cert = now ? KNOWN : DUG, e = [seed, 0, cert, 0], mk = now ? 'ruin' : 'plaster-in', mo = now ? 'ruin' : 'plaster-out';
    M.group(`tombs-${layer}`, -690, 240, 0);
    if (now) for (let k = 0; k <= piers; k++) box(M, 'ruin', layer, P(a0 + ((a1 - a0) * k) / piers, -0.25), g0 - 0.3, 0.75, 0.5, 0.6 + 1.3 * hash(k, a0), F.ang, e);
    else arcade(...(out > 0 ? [P(a1, 0), P(a0, 0)] : [P(a0, 0), P(a1, 0)]), { n: piers, r: 0.95, spring: 1.75, base: g0, top: 3.15, depth: 0.5, mat: 'plaster-out', layer, e });
    const hi = eave + 1.1, under = (b) => 3 + ((0.45 - b) / (0.85 - back)) * (hi - 3.05);
    const line = (A, B, i, paint, openings = []) => wall(M, A, B, { t: 0.4, base: g0 - 0.5, top: (s) => (now ? 0.9 + 1.3 * noise1(s / 2.4 + i * 3, 9) : under(i > 2 ? front - s : i > 1 ? back : front)), openings, mats: paint ? [mk, mk] : [mo, mo], faces: paint ? [1, 1] : [0, 0], seed: paint || seed, cert, layer, step: 2.5 });
    line(P(a0, front), P(a1, front), 1, 217, Array.from({ length: n }, (_, k) => ({ t0: W * (k + 0.5) - 1.25, t1: W * (k + 0.5) + 1.25, sill: 0, head: 2.7 }))); line(P(a0, back), P(a1, back), 2, 217);
    for (let k = 0; k <= n; k++) line(P(a0 + W * k, front), P(a0 + W * k, back), 3 + k, k % n ? 1 + ((k * 53) % 250) : 0);
    tiles(ground, 0.02, now ? 'ruinfloor' : 'floor', layer, [seed, 2, cert, 0], 3); rim(M, ground, g0 - 0.4, 0.02, 'kerb', layer, e);
    if (now) continue;
    const cut = Math.ceil((a1 - a0) / 6), up = [seed, 2, LIKE, 0];
    for (let k = 0; k < cut; k++) { const p = a0 - 0.3 + ((a1 - a0 + 0.6) * k) / cut, q = a0 - 0.3 + ((a1 - a0 + 0.6) * (k + 1)) / cut, c = [[...P(p, 0.45), 3.05], [...P(q, 0.45), 3.05], [...P(q, back - 0.4), hi], [...P(p, back - 0.4), hi]]; quad(M, 'roof', layer, c, nrm(c[0], c[1], c[2]), [[0, 0], [1, 0], [1, 1], [0, 1]], up); }
    // What was sold, inside.
    for (let k = 0; k < n; k++) {
      const a = a0 + W * (k + 0.5), r = hash(a, name.length);
      if (r < 0.4) jars(P, a - 1.9, back + 0.5, 6, 3, layer);
      else if (r < 0.65) { box(M, 'counter', layer, P(a - 0.4, front - 0.75), 0.02, 1.8, 0.6, 0.95, F.ang, [seed, 2, DUG, 0]); for (const x of [-0.9, -0.2]) lathe(M, 'jar', layer, P(a + x, front - 0.75), 0.92, [[0.2, 0], [0.24, 0.05], [0.19, 0.07], [0.17, 0.03]], 9, [seed, 2, DUG, 0]); }
      else for (let j = 0; j < 3; j++) lathe(M, 'basket', layer, P(a - 1.6 + j * 0.7, back + 0.8), 0.02, [[0.2, 0], [0.3, 0.34], [0.28, 0.34], [0.001, 0.12]], 9, [90 + j * 30, 2, GUESS, 0]);
    }
  }
  block(rect(F.P, a0, a1, Math.min(0, back * out), Math.max(0, back * out)), today ? undefined : 'then');
}
const NORTH = frame([-668.6, 247.3], (141.8 * Math.PI) / 180), SOUTH = of('cicero');
shops('potters', NORTH, 3, 80, 1, { n: 15 }); shops('cicero-shops', SOUTH, 4, 80, -1, { n: 14, today: false });
{
  // The Villa of the Mosaic Columns: its house by its outer walls, the garden by the road with its pavilion.
  const ring = O.colonne.slice(0, -1), cut = frame([-657.9, 255.8], Math.atan2(9.6, 14.8)), home = inter(closed(ring), flat(cut.P, -40, 60, 0, 60)), garden = diff(closed(ring), home), f = frame([-633.5, 240.5], cut.ang);
  for (const layer of EPOCHS) {
    const now = layer === 'now', cert = now ? KNOWN : DUG, e = [70, 0, cert, 0];
    M.group(`tombs-${layer}`, -690, 240, 0);
    for (const [part, hh] of [[home, 4.3], [garden, 2.6]]) for (const poly of part) poly[0].slice(1).forEach((b, i) => {
      const a = poly[0][i], L = len(a, b), gate = part === garden && L > 8 && a[1] < 240 && b[1] < 240;
      if (L > 0.4) wall(M, a, b, { t: 0.42, base: g0 - 0.5, top: (s) => (now ? 1.1 + 1.2 * noise1(s / 2.6 + i, 4) : hh), openings: gate ? [{ t0: L / 2 - 1.1, t1: L / 2 + 1.1, sill: 0, head: 2.4 }] : [], mats: now ? ['ruin', 'ruin'] : ['plaster-out', 'plaster-out'], faces: [0, 0], seed: 70, cert, layer, step: 2.5 });
    });
    tiles(home, 0.02, now ? 'ruinfloor' : 'floor', layer, e, 3); tiles(garden, g0 + 0.05, 'garden', layer, e, 3);
    const corner = [[-1.7, -1.7], [1.7, -1.7], [1.7, 1.7], [-1.7, 1.7]];
    for (const [a, b] of corner) pillar(layer, f.P(a, b), g0, COL(now ? 1.2 : 2.6, 0.24), 12, [30, 2, cert, 0]);
    if (now) continue;
    roof(M, home, { eave: 4.35, slope: 0.3, cap: 4.4, over: 0.45, mat: 'roof', layer, seed: 70, cert: LIKE, cell: 1.4 }); roof(M, flat(f.P, -1.8, 1.8, -1.8, 1.8), { eave: 2.5, slope: 0.45, cap: 3, over: 0.35, mat: 'roof', layer, seed: 70, cert: LIKE, cell: 0.9 });
    corner.forEach((a, i) => beam(M, 'wood', layer, [...f.P(...a), 2.38], [...f.P(...corner[(i + 1) % 4]), 2.38], 0.2, 0.24, [60, 2, LIKE, 0]));
  }
  block(ring);
  plants.push(['then', -640, 246, 'laurel', 0.7, g0], ['then', -627, 238.5, 'cypress', 0.8, g0]);
}
{
  // The Villa of Cicero: a court with a colonnade behind the shops, a terrace to the sea; nothing of it is to be seen today.
  const F = SOUTH, { P } = F, layer = 'then', e = [110, 2, LIKE, 0], outer = [14, 64, 8.4, 36], cr = [28, 50, 15, 29], step = [cr[0] - 3, cr[1] + 3, cr[2] - 3, cr[3] + 3], sides = (r) => { const q = rect(P, ...r); return q.map((a, i) => [a, q[(i + 1) % 4], len(a, q[(i + 1) % 4])]); };
  M.group('tombs-then', -690, 240, 0);
  const holes = (L, every, sill, head) => { const n = Math.round(L / every); return Array.from({ length: n }, (_, k) => ({ t0: (L * (k + 0.5)) / n - 0.5, t1: (L * (k + 0.5)) / n + 0.5, sill, head })); };
  sides(outer).forEach(([a, b, L], i) => wall(M, a, b, { t: 0.45, base: -5, top: () => 4.45, openings: i ? holes(L, 5, 1.2, 2.5) : [], mats: ['plaster-in', 'plaster-out'], faces: [1, 0], seed: 110, cert: LIKE, layer, step: 2.5, caps: false, noTop: true, mitre: [1, 1, 0] }));
  sides(step).forEach(([a, b, L]) => wall(M, a, b, { t: 0.4, base: 0, top: () => 4.4, openings: holes(L, 4.4, 0, 2.3), mats: ['plaster-in', 'plaster-in'], faces: [1, 1], seed: 107, cert: GUESS, layer, step: 2.5, caps: false, noTop: true }));
  const band = diff(flat(P, ...outer), flat(P, ...cr));
  roof(M, band, { eave: 4.5, slope: 0.3, cap: 6, over: 0.5, mat: 'roof', layer, seed: 110, cert: LIKE, frame: { o: P(0, 0), u: F.u, cu: 1.6, cv: 1.6 } });
  tiles(band, 0.02, 'floor', layer, e, 3); tiles(flat(P, ...cr), -0.05, 'garden', layer, e, 3); floor(M, band, 4.3, 'wood', layer, e, undefined, true);
  sides(cr).forEach(([a, b, L]) => { const n = Math.round(L / 2.8); for (let k = 0; k < n; k++) pillar(layer, [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], 0.02, COL(3.9, 0.23), 9, e); beam(M, 'plaster-in', layer, [...a, 4.15], [...b, 4.15], 0.42, 0.5, [217, 1, LIKE, 0]); });
  tiles(flat(P, 14, 64, 36, 42), 0, 'slabs', layer, e, 3);
  below('cicero-low', P(39, 42), -5.2, () => arcade(P(64, 42), P(14, 42), { n: 17, r: 1.1, spring: -2.2, base: -5.2, top: 0.05, depth: 0.5, back: 'plaster-in', mat: 'plaster-out', layer, e: [110, 0, LIKE, 0] }));
  M.group('tombs-then', -690, 240, 0);
  for (const [a, b, base] of [[P(14, 36), P(14, 42), -5], [P(64, 42), P(64, 36), -5], [P(14, 41.9), P(64, 41.9), 0]]) wall(M, a, b, { t: 0.25, base, top: () => 0.8, mats: ['plaster-out', 'plaster-out'], faces: [0, 0], seed: 110, cert: LIKE, layer, step: 4 });
  block(rect(P, 14, 64, 8, 42.5), 'then');
  for (const [a, b, k] of [[33, 19, 'laurel'], [45, 25, 'laurel'], [39, 22, 'oleander'], [33, 25, 'box'], [45, 19, 'box']]) plants.push(['then', ...P(a, b), k, 0.7, 0]);
  clear.push(['then', ...rect(P, 0, 84, -5, 44)]);
}
// The road, its tombs and the ground round them are kept clear of fields and trees.
clear.push([along.at(0, 24), along.at(60, 22), along.at(150, 16), along.at(214, 12), along.at(214, -16), along.at(176, -52), along.at(120, -60), along.at(70, -58), along.at(0, -34)]);

// ================================================================== out
const NO_UV = new Set(['roof', 'floor', 'garden', 'marble', 'slabs', 'water', 'sidewalk', 'ruinfloor']);
const parts = [...M.parts.values()].flat().filter((p) => p.n), { buf, index } = pack(M, NO_UV);
// Each time's light among its own walls; what stands in both, among those of AD 79.
const lit = new Map();
for (const layer of EPOCHS) { const own = parts.filter((p) => p.layer === layer || p.layer === 'both'), l = light(own, true, 0.2); own.forEach((p, i) => { if (!lit.has(p)) lit.set(p, l[i]); }); }
// (Twice for what stands in both: the app has a mesh for each time.)
const sky = Buffer.concat(parts.flatMap((p) => (p.layer === 'both' ? [lit.get(p), lit.get(p)] : [lit.get(p)]))), gz = gzipSync(Buffer.concat([buf, sky]), { level: 9 });
gz[9] = 3; // the same on every system
const r1 = (v) => Math.round(v * 10) / 10, away = ([x, y]) => [r1(x), r1(-y)];
writeFileSync(`${OUT}/villas.bin`, gz);
writeFileSync(`${OUT}/villas.json`, JSON.stringify({
  about: "The road of tombs, the villas of Diomedes and of the Mysteries and the farm at Villa Regina outside Pompeii, in AD 79 and today; made by scripts/data/city3d/pompeii/build-villas.mjs. Where they stand: © OpenStreetMap contributors, ODbL 1.0. The rooms: measured on the excavators' plans (Maiuri 1931, La Vega 1774, De Caro 1994).",
  from, places: PLACES({ O, frame, of, along, stand, facing, NORTH, SOUTH }), kinds: { ...KINDS, ...FARMING }, labels: LABELS, spots: SPOTS({ of, along }),
  clear: clear.map((c) => (typeof c[0] === 'string' ? { time: c[0], ring: c.slice(1) } : { ring: c })).map(({ time, ring }) => ({ ...(time ? { time } : {}), ring: [...ring, ring[0]].map(away) })),
  plants: plants.map(([time, x, y, kind, size, h]) => ({ time, at: away([x, y]), kind, size, ...(h === null ? {} : { h }) })),
  walks: ['walk-tombs.bin', 'walk-misteri.bin', 'walk-farm.bin'], streets: [{ lines: [ROAD] }, { lines: [ROADS.find((r) => r.id === 'superior').line.slice(0, 12).map(([x, z]) => [x, -z])] }, { lines: [[of('regina').P(-14, 12.3), of('regina').P(1.5, 12.3)].map((p) => p.map(r1))] }], solid: solid.then, solidNow: solid.now, decks: [], meshes: index, light: buf.byteLength, bin: 'villas.bin',
}) + '\n');
const by = {};
for (const m of index) by[m.mat] = (by[m.mat] ?? 0) + m.ni / 3;
console.log(`meshes ${index.length}, vertices ${sky.length}, triangles ${index.reduce((s, m) => s + m.ni / 3, 0)}; ${(gz.length / 1e3).toFixed(0)} kB`);
console.log(Object.entries(by).map(([k, v]) => `${k} ${Math.round(v)}`).join('  '));
