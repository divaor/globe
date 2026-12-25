// The country round a 3D city and everything that grows there and in its gardens (Look 4), worked out ahead of time.
//   node scripts/data/city3d/land.mjs            (after build.mjs, build-city.mjs, build-port.mjs and build-villas.mjs; needs
//                                                Node 24; about half a minute)
//   node scripts/data/city3d/land.mjs --check    (was it made from the meshes and the land as they are now?)
// Writes, beside the meshes in public/data/city3d/pompeii/:
//   land-then.jpg, land-now.jpg  the fields, seen from above: 2 REACH metres a side, north up. src/city3d/scenery.ts lays
//                                them on the land.
//   plants.bin (gzipped)         every tree and shrub, for src/city3d/plants.ts: a head of 32 bytes (Int32: the version, how
//                                many in AD 79 and today; from byte 24 the print of the meshes), then 8 bytes for each, AD
//                                79's first: east and south in decimetres (Int16), the ground's height above -2 m in steps
//                                of 5 cm (255: on the land outside the walls), the kind (KINDS), the size in hundredths, and
//                                a turn (6 bits) with how sure we are of it (2 bits).
//   crops.bin (gzipped)          what is grown in rows (Phase 4, step 2), for src/city3d/crops.ts and scenery.ts: a head of 32
//                                bytes (Int32: the version, the map's side, how many plants inside the walls in AD 79 and
//                                today, how many rows of vines in each; from byte 24 the print); the map of AD 79's fields, a
//                                byte for each square of 2.3 m (CROPS in src/city3d/fields.ts; 0 where no crop stands: paths,
//                                roads, edges, wet or steep ground); the plants inside the walls, 8 bytes each: east and south
//                                in steps of 2.5 cm (Int16), the ground's height above -2 m in steps of 5 cm, the kind (PIECES),
//                                the turn in 256ths, the size in hundredths; the rows, 12 bytes each: their two ends (Int16 as
//                                above), the ground's height, the kind and two bytes left empty.
// The trees that build-city.mjs stood in the gardens, the palaestra and on the buried parts keep their places; the rest
// are put in by rule: shrubs in beds along the gardens' walls, as Jashemski found their roots, more trees where there is
// room; the vineyards, orchards and gardens the excavators found (scripts/data/city3d/pompeii/plots.mjs) planted as they
// were; outside, a patchwork of fields along the lines of the Roman land division (src/city3d/fields.ts), with orchards and
// olive groves, trees along the fields' edges and the roads out of the gates; since Phase 4 the beach, the dunes, the
// marshes with their reeds, the cliff, and the roads whose lines are known (src/city3d/site.ts, traced from Aiello and others
// 2024). Imagined, all but those, the gates and what the excavations found.
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '../../..', 'public/data/city3d/pompeii');
/** The kinds of plant, numbered as src/city3d/plants.ts has them. */
const KINDS = ['fig', 'laurel', 'olive', 'cypress', 'pine', 'plane', 'box', 'myrtle', 'oleander', 'oak', 'reed', 'apple', 'pomegranate', 'rick'];
/** What is grown in rows inside the walls, numbered as src/city3d/crops.ts has them. */
const PIECES = ['vine', 'pergola', 'cabbage', 'onions', 'salad', 'flowers'];
const EPOCHS = ['then', 'now'];

const read = (f) => JSON.parse(readFileSync(join(DIR, f)));
const X = read('crossroads.json'), C = read('city.json');
const bytes = ['crossroads.bin', 'city.bin', C.inside.bin].map((f) => gunzipSync(readFileSync(join(DIR, f))));
const print = createHash('sha256');
for (const b of bytes) print.update(b);
// And from the land's shape: site.ts, however its lines end.
print.update(readFileSync(new URL('../../../src/city3d/site.ts', import.meta.url), 'utf8').replace(/\r/g, ''));
print.update(readFileSync(new URL('../../../src/city3d/fields.ts', import.meta.url), 'utf8').replace(/\r/g, ''));
const PORT = read('port.json'), VILLAS = read('villas.json');
print.update(JSON.stringify([PORT.clear, C.plots, C.replanted, VILLAS.clear, VILLAS.plants]));
const from = print.digest().subarray(0, 8);
if (process.argv.includes('--check')) {
  const was = gunzipSync(readFileSync(join(DIR, 'plants.bin')));
  if (!was.subarray(24, 32).equals(from)) { console.error('the land and its plants: the meshes or the land have changed since they were made. Run node scripts/data/city3d/land.mjs'); process.exit(1); }
  console.log('the land and its plants: ok');
  process.exit(0);
}
const { pompeii, ROADS, chance, blotch, blotches, smooth, inRing, edgeDist } = await import('../../../src/city3d/site.ts');
const { REACH, PX, TURN, across, back, field, cropIn, cropCode, vegetable, onWay, ROWS } = await import('../../../src/city3d/fields.ts');

const RING = C.ring.map(([x, y]) => [x, -y]);
const GATES = C.places.filter((p) => p.kind === 'gate').map((p) => [p.at[0], -p.at[1]]);
const kindOf = (name) => KINDS.indexOf(name);
/** Numbers by chance, the same each time. */
const dice = (seed) => { let i = 0; return () => chance(i++, seed, 77); };
const pick = (r, table) => { let t = 0; for (const [name, share] of table) { t += share; if (r < t) return kindOf(name); } return kindOf(table.at(-1)[0]); };

// ================================================================== the town's gardens
const CELL = 0.4, x0 = C.bounds[0] - 8, z0 = -C.bounds[3] - 8;
const W = Math.ceil((C.bounds[2] + 8 - x0) / CELL), H = Math.ceil((-C.bounds[1] + 8 - z0) / CELL);
const bins = bytes.map((b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
const sets = [[X.meshes, bins[0]], [C.meshes, bins[1]], [C.inside.meshes, bins[2]]];

/** Seen from above in one epoch: the highest surface's height at each square, and what it is where a garden or a field
 * lies open to the sky (how sure we are of it, plus 1; 0 elsewhere). */
function above(epoch) {
  const top = new Float32Array(W * H).fill(-99), open = new Uint8Array(W * H);
  for (const [list, bin] of sets) for (const m of list) {
    if ((m.layer !== epoch && m.layer !== 'both') || m.mat === 'plinth' || m.mat === 'tree') continue;
    const p = new Int16Array(bin, m.pos, m.n * 3), e = new Uint8Array(bin, m.ext, m.n * 4), ix = new Uint16Array(bin, m.idx, m.ni);
    const ox = m.o ? m.o[0] : 0, oz = m.o ? -m.o[1] : 0, green = m.mat === 'garden' || m.mat === 'meadow';
    for (let i = 0; i < m.ni; i += 3) {
      const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]];
      const P = [a, b, c].map((v) => [(p[v * 3] / 100 + ox - x0) / CELL, (p[v * 3 + 2] / 100 + oz - z0) / CELL, p[v * 3 + 1] / 100]);
      const i0 = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0]) - 0.5)), i1 = Math.min(W - 1, Math.ceil(Math.max(P[0][0], P[1][0], P[2][0]) - 0.5));
      const j0 = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1]) - 0.5)), j1 = Math.min(H - 1, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1]) - 0.5));
      const det = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]);
      if (Math.abs(det) < 0.02) {
        // A wall is a line from above: the squares along it.
        const h = Math.max(P[0][2], P[1][2], P[2][2]);
        for (let s = 0; s < 3; s++) {
          const u = P[s], v = P[(s + 1) % 3], n = Math.ceil(Math.hypot(v[0] - u[0], v[1] - u[1]) * 2) || 1;
          for (let t = 0; t <= n; t++) {
            const q = Math.floor(u[1] + ((v[1] - u[1]) * t) / n) * W + Math.floor(u[0] + ((v[0] - u[0]) * t) / n);
            if (h > top[q] + 0.01) { top[q] = h; open[q] = 0; }
          }
        }
        continue;
      }
      for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
        const q = j * W + k, x = k + 0.5, y = j + 0.5;
        const l1 = ((x - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (y - P[0][1])) / det;
        const l2 = ((P[1][0] - P[0][0]) * (y - P[0][1]) - (x - P[0][0]) * (P[1][1] - P[0][1])) / det;
        if (l1 < -1e-3 || l2 < -1e-3 || l1 + l2 > 1.001) continue;
        const h = P[0][2] + l1 * (P[1][2] - P[0][2]) + l2 * (P[2][2] - P[0][2]);
        if (h > top[q] + (green ? -0.005 : 0.01)) { top[q] = Math.max(top[q], h); open[q] = green ? 1 + e[a * 4 + 2] : 0; }
      }
    }
  }
  return { top, open };
}

/** How far each green square is from the nearest that isn't (m), as far as 6 m. */
function inland(open) {
  const d = new Float32Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = open[i] ? 6 : 0;
  const D = Math.SQRT2 * CELL;
  const pass = (from, to, step) => {
    for (let q = from; q !== to; q += step) {
      if (!d[q]) continue;
      const i = q % W;
      if (i === 0 || i === W - 1 || q < W || q >= W * (H - 1)) { d[q] = Math.min(d[q], CELL / 2); continue; }
      d[q] = Math.min(d[q], d[q - step] + CELL, d[q - step * W] + CELL, d[q - step * (W + 1)] + D, d[q - step * (W - 1)] + D);
    }
  };
  pass(0, W * H, 1); pass(W * H - 1, -1, -1);
  return d;
}

/** The trees of build-city.mjs: turned shapes, five sided round the trunk, of 18 corners (cypresses) or 24. */
function stood(epoch) {
  const out = [];
  for (const [list, bin] of sets) for (const m of list) {
    if (m.mat !== 'tree' || (m.layer !== epoch && m.layer !== 'both')) continue;
    const p = new Int16Array(bin, m.pos, m.n * 3), e = new Uint8Array(bin, m.ext, m.n * 4);
    for (let v = 0, n; v < m.n; v += n) {
      const slim = e[v * 4 + 3] === 1, sides = slim ? 15 : 20;
      n = slim ? 18 : 24;
      let [x, z, lo, hi] = [0, 0, Infinity, -Infinity];
      for (let k = 0; k < sides; k++) { x += p[(v + k) * 3] / 100 / sides; z += p[(v + k) * 3 + 2] / 100 / sides; lo = Math.min(lo, p[(v + k) * 3 + 1] / 100); hi = Math.max(hi, p[(v + k) * 3 + 1] / 100); }
      const s = (hi - lo) / (slim ? 7.3 : 3.8);
      out.push({ x: x + (m.o ? m.o[0] : 0), z: z - (m.o ? m.o[1] : 0), y: lo - (slim ? 1.2 : 1.4) * s, s, slim, sure: e[v * 4 + 2] });
    }
  }
  return out;
}

/** Everything that grows inside the walls: trees and shrubs, and (`rows`) what stands in rows. */
function gardens(epoch) {
  const now = epoch === 'now', { top, open } = above(epoch), d = inland(open), out = [], r = dice(now ? 11 : 7), rows = { pieces: [], runs: [] };
  const own = new Uint8Array(W * H); // the ground that is farmed: nothing grows there by chance
  const taken = new Map(), key = (x, z) => `${Math.floor(x / 6)},${Math.floor(z / 6)}`;
  const free = (x, z, room) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of taken.get(key(x + a * 6, z + b * 6)) ?? []) if (Math.hypot(t[0] - x, t[1] - z) < Math.max(room, t[2])) return false;
    return true;
  };
  const put = (x, z, y, kind, size, sure, room) => {
    out.push({ x, z, y, kind, size, sure });
    const k = key(x, z);
    if (!taken.has(k)) taken.set(k, []);
    taken.get(k).push([x, z, room]);
  };
  // ---- the ground farmed inside the walls
  const cellOf = (x, z) => { const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
  const claim = (rings, id) => {
    for (const ring of rings) {
      const xs = ring.map((p) => p[0]), zs = ring.map((p) => -p[1]);
      for (let j = Math.floor((Math.min(...zs) - z0) / CELL); j <= (Math.max(...zs) - z0) / CELL; j++) for (let i = Math.floor((Math.min(...xs) - x0) / CELL); i <= (Math.max(...xs) - x0) / CELL; i++) {
        const q = j * W + i;
        if (q >= 0 && q < own.length && open[q] && inRing([x0 + (i + 0.5) * CELL, -(z0 + (j + 0.5) * CELL)], ring)) own[q] = id;
      }
    }
  };
  /** Plants a plot: `ang` the way its rows run (degrees, anticlockwise from east). */
  const plant = (plot, id) => {
    const a = (plot.ang * Math.PI) / 180, ex = Math.cos(a), ez = -Math.sin(a), at = (s, t) => [s * ex - t * ez, s * ez + t * ex], pts = plot.poly.flat().map(([x, y]) => [x * ex - y * ez, -x * ez - y * ex]);
    const s0 = Math.min(...pts.map((p) => p[0])), s1 = Math.max(...pts.map((p) => p[0])), t0 = Math.min(...pts.map((p) => p[1])), t1 = Math.max(...pts.map((p) => p[1])), { gap, step } = plot;
    const turn = Math.atan2(ex, ez), sure = plot.id?.startsWith('core') ? 3 : 1;
    const on = (x, z, room) => { const q = cellOf(x, z); return q >= 0 && own[q] === id && d[q] > room ? q : -1; };
    const piece = (kind, x, z, y, size, way = turn) => rows.pieces.push({ kind: PIECES.indexOf(kind), x, z, y, size, turn: way });
    const inBed = (x, z) => (plot.beds ?? []).some(([bx, by]) => { const dx = x - bx, dz = z + by; return Math.abs(dx * ex + dz * ez) < 5.4 && Math.abs(-dx * ez + dz * ex) < 4.3; });
    const fruit = () => pick(r(), [['apple', 0.34], ['fig', 0.24], ['pomegranate', 0.22], ['olive', 0.12], ['laurel', 0.08]]);
    const beds = (only, kinds) => {
      for (let t = Math.floor(t0 / ROWS.beds.gap); t * ROWS.beds.gap < t1; t++) for (let s = Math.floor(s0 / ROWS.beds.step); s * ROWS.beds.step < s1; s++) {
        const [x, z] = at((s + 0.5) * ROWS.beds.step, (t + 0.5) * ROWS.beds.gap), q = on(x, z, 0.75), l = at(1.05, 0);
        if (q < 0 || (only && !inBed(x, z)) || on(x + l[0], z + l[1], 0.3) < 0 || on(x - l[0], z - l[1], 0.3) < 0) continue;
        piece(kinds[Math.floor(chance(Math.floor(t / 3), id, 61) * kinds.length)], x, z, top[q], 0.94 + 0.12 * r());
      }
    };
    // An arbour over a path or over the couches: a frame of poles every 2.4 m, vines up it and across.
    const arbour = (x, z, way, wide) => { const q = cellOf(x, z); piece('pergola', x, z, q < 0 ? 0.3 : Math.min(0.35, top[q]), wide / 1.1, way); };
    for (const { line: [p, q], half } of now ? [] : plot.arbours ?? []) {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.floor(L / (2.4 * (half / 1.1))), dx = (q[0] - p[0]) / L, dz = -(q[1] - p[1]) / L, l = L / n;
      for (let i = 0; i < n; i++) { const x = p[0] + dx * (i + 0.5) * l, z = -p[1] + dz * (i + 0.5) * l, c = cellOf(x, z); if (c >= 0 && top[c] < 0.5 && plot.poly.some((g) => inRing([x, -z], g) && edgeDist([x, -z], g) > 1.4)) { arbour(x, z, Math.atan2(dx, dz), half); rows.runs.push({ kind: 1, x0: x - dx * l * 0.5, z0: z - dz * l * 0.5, x1: x + dx * l * 0.5, z1: z + dz * l * 0.5, y: 0.3 }); } }
    }
    for (const c of now ? [] : plot.couches ?? []) {
      const f = (c.face * Math.PI) / 180, fx = Math.cos(f), fz = -Math.sin(f), P = (s, t) => [c.at[0] + fx * s - fz * t, -c.at[1] + fz * s + fx * t];
      if (c.pergola) for (const s of [-0.95, 1.45]) for (const t of [-1.15, 1.15]) { const [x, z] = P(s, t); arbour(x, z, Math.atan2(fx, fz), 1.1); rows.runs.push({ kind: 1, x0: x - fx * 1.2, z0: z - fz * 1.2, x1: x + fx * 1.2, z1: z + fz * 1.2, y: 0.3 }); }
      if (c.shade) [['olive', 1.15, -3.1, 0.3], ['fig', 1.05, 0.2, 3.2], ['apple', 1.1, 0.4, -3.2]].forEach(([k, size, s, t]) => { const [x, z] = P(s, t); put(x, z, 0.3, kindOf(k), size, 1, 2); });
    }
    const byCouch = (x, z, room) => (plot.couches ?? []).some((c) => Math.hypot(c.at[0] - x, -c.at[1] - z) < room);
    if (plot.crop === 'vegetables' || plot.crop === 'flowers') beds(false, plot.crop === 'flowers' ? ['flowers'] : ['cabbage', 'onions', 'salad']);
    else if (plot.beds) beds(true, ['cabbage', 'onions', 'salad']);
    if (plot.crop === 'square') {
      // Trees for shade, wide apart.
      for (let n = 0; n < 700; n++) { const x = Math.min(...plot.poly.flat().map((p) => p[0])) + r() * 200, z = -Math.max(...plot.poly.flat().map((p) => p[1])) + r() * 200, q = cellOf(x, z); if (q >= 0 && top[q] < 0.4 && plot.poly.some((g) => inRing([x, -z], g) && edgeDist([x, -z], g) > 4.5) && free(x, z, 13)) put(x, z, top[q], pick(r(), [['plane', 0.7], ['pine', 0.3]]), 0.8 + 0.3 * r(), 2, 9); }
    }
    if (plot.crop === 'orchard') {
      const small = smooth(2, 5, gap);
      for (let t = Math.floor(t0 / gap); t * gap < t1; t++) for (let s = Math.floor(s0 / step); s * step < s1; s++) {
        const [x, z] = at((s + 0.5) * step + (r() - 0.5) * 0.5, (t + 0.5) * gap + (r() - 0.5) * 0.5), q = on(x, z, 1.1), odd = r();
        if (q < 0 || odd < 0.07 || byCouch(x, z, 3.6) || !free(x, z, 1.8)) continue;
        put(x, z, top[q], fruit(), (0.5 + 0.28 * small) * (0.85 + 0.35 * r()), sure, 1.6);
      }
    }
    if (plot.crop === 'vines' || plot.crop === 'mixed') for (let t = Math.floor(t0 / gap); t * gap < t1; t++) {
      let run = null;
      const end = () => { if (run && run.n > 2) rows.runs.push({ kind: 0, x0: run.a[0], z0: run.a[1], x1: run.b[0], z1: run.b[1], y: run.y }); run = null; };
      for (let s = Math.floor(s0 / step); s * step < s1; s++) {
        const [x, z] = at((s + 0.5) * step, (t + 0.5) * gap), q = on(x, z, 0.5);
        if (q < 0 || inBed(x, z) || byCouch(x, z, 3.1)) { end(); continue; }
        run ??= { a: [x, z], y: top[q], n: 0 };
        run.b = [x, z]; run.n++;
        const tree = plot.crop === 'mixed' ? t % 2 === 0 && s % 3 === 0 : r() < (plot.trees ?? 0.015);
        if (tree && d[q] > 1.1 && free(x, z, 2.2)) { put(x, z, top[q], fruit(), 0.5 + 0.25 * r(), sure, 2); continue; }
        if (r() < 0.03) continue; // one that died
        piece('vine', x + (r() - 0.5) * 0.14, z + (r() - 0.5) * 0.14, top[q], (0.8 + 0.2 * r()) * Math.min(1, 0.62 + gap * 0.17), r() * 6.28);
      }
      end();
    }
  };
  (now ? C.replanted.map((p) => ({ ...p, crop: 'vines', gap: 1.5, step: 1.2 })) : C.plots).forEach((plot, k) => claim(plot.poly, k + 1));
  // The little gardens behind the houses: herbs and vegetables in some.
  const HORTUS = C.rooms.indexOf('hortus'), small = [];
  if (!now) for (const h of C.houses) for (const [k, d0, d1, q0, q1] of h.r) {
    if (k !== HORTUS || (d1 - d0) * (q1 - q0) < 26 || chance(Math.round(h.o[0]), Math.round(h.o[1]), 62) > 0.6) continue;
    const P = (dd, q) => [h.o[0] + h.f[0] * dd + h.l[0] * q, h.o[1] + h.f[1] * dd + h.l[1] * q], c = [P(d0, q0), P(d0, q1), P(d1, q1), P(d1, q0), P(d0, q0)], long = q1 - q0 > d1 - d0 ? h.l : h.f;
    small.push({ id: 'hortus', crop: 'vegetables', ang: (Math.atan2(long[1], long[0]) * 180) / Math.PI, poly: [c] });
  }
  small.forEach((p) => claim(p.poly, 255));
  (now ? C.replanted.map((p) => ({ ...p, crop: 'vines', gap: 1.5, step: 1.2 })) : C.plots).forEach((plot, k) => plant(plot, k + 1));
  for (const p of small) plant(p, 255);
  // ---- what grows elsewhere
  for (const t of stood(epoch)) {
    const q0 = cellOf(t.x, t.z);
    if (q0 >= 0 && own[q0]) continue;
    const kind = t.slim ? kindOf('cypress') : t.sure === 1 ? kindOf('plane')
      : now ? pick(r(), [['pine', 0.24], ['oak', 0.3], ['olive', 0.2], ['laurel', 0.26]]) : pick(r(), [['fig', 0.36], ['laurel', 0.24], ['olive', 0.4]]);
    put(t.x, t.z, t.y, kind, t.s * (kind === kindOf('pine') ? 0.85 : 1), t.sure, 2.2);
  }
  // More of them, by chance: each square of green ground tries once for a tree and once for a shrub.
  const order = [];
  for (let q = 0; q < open.length; q++) if (open[q]) order.push(q);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const at = (q) => [x0 + ((q % W) + 0.2 + 0.6 * r()) * CELL, z0 + (Math.floor(q / W) + 0.2 + 0.6 * r()) * CELL];
  const bank = (q) => now && top[q] > 1.2; // over the buried parts
  for (const q of order) {
    if (r() > (bank(q) ? 0.0015 : 0.008) || d[q] < 1.7 || own[q]) continue;
    const [x, z] = at(q);
    if (!free(x, z, bank(q) ? 5 : 4.2)) continue;
    const kind = bank(q) ? pick(r(), [['oak', 0.5], ['laurel', 0.3], ['fig', 0.2]]) : now ? pick(r(), [['olive', 0.3], ['laurel', 0.3], ['fig', 0.2], ['cypress', 0.2]]) : pick(r(), [['fig', 0.35], ['laurel', 0.27], ['olive', 0.23], ['cypress', 0.15]]);
    // In a small court a small tree.
    put(x, z, top[q], kind, (0.6 + 0.35 * r()) * smooth(0.8, 3.4, d[q]) ** 0.5, open[q] - 1, 2);
  }
  for (const q of order) {
    // Beds along the walls, not in every garden, and here and there one in the middle.
    const bed = d[q] > 0.35 && d[q] < 1.5 && blotch((q % W) / 26, Math.floor(q / W) / 26, 3) > 0.36;
    if (own[q] || (bank(q) ? r() > 0.004 : r() > (bed ? 0.28 : 0.006) || d[q] < 0.45)) continue;
    const [x, z] = at(q);
    if (!free(x, z, bank(q) ? 2 : 1.15)) continue;
    const kind = bank(q) ? pick(r(), [['myrtle', 0.7], ['box', 0.3]]) : pick(blotch((q % W) / 9, Math.floor(q / W) / 9, 8) * 0.8 + 0.2 * r(), [['box', 0.42], ['myrtle', 0.3], ['oleander', 0.28]]);
    put(x, z, top[q], kind, (kind === kindOf('box') ? 0.6 : 0.75) + 0.5 * r(), open[q] - 1, 1.1);
  }
  return { plants: out, rows };
}

// ================================================================== the country round it
/** The roads out of the gates: those whose lines are known in AD 79 (site.ts); on from every other gate, away from the
 * town, bending a little. */
function roads(site, now) {
  const cx = RING.reduce((s, p) => s + p[0], 0) / RING.length, cz = RING.reduce((s, p) => s + p[1], 0) / RING.length;
  const known = now ? [] : ROADS.map((r) => r.line.slice(1).reduce((out, b, i) => {
    const a = r.line[i], k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9);
    for (let j = 1; j <= k; j++) out.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
    return out;
  }, [r.line[0]]));
  return [...known, ...GATES.flatMap(([gx, gz], n) => {
    if (known.some((l) => Math.hypot(l[0][0] - gx, l[0][1] - gz) < 25)) return [];
    let a = Math.atan2(gz - cz, gx - cx), x = gx, z = gz;
    const line = [[x, z]];
    for (let s = 0; s < 420; s++) {
      a += (blotch(s / 14, n, 40) - 0.5) * 0.045;
      x += Math.cos(a) * 9; z += Math.sin(a) * 9;
      if (Math.max(Math.abs(x), Math.abs(z)) > REACH * 1.05 || site.shore(x, z) < 30) break;
      if (!now && site.fresh(x, z, 20) < 14) break;
      line.push([x, z]);
    }
    return [line];
  })];
}

/** How far a place is from the town wall and from the sea, looked up on a grid of 12 m (both are slow to work out). */
function distances(site) {
  const S = 12, N = Math.ceil((2 * REACH) / S) + 3, wall = new Float32Array(N * N), sea = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -REACH + (i - 1) * S, z = -REACH + (j - 1) * S;
    wall[j * N + i] = edgeDist([x, z], RING); sea[j * N + i] = site.shore(x, z);
  }
  const at = (d) => (x, z) => {
    const u = Math.max(0, Math.min(N - 1.001, (x + REACH) / S + 1)), v = Math.max(0, Math.min(N - 1.001, (z + REACH) / S + 1)), i = Math.floor(u), j = Math.floor(v), q = j * N + i;
    return (d[q] * (1 - u + i) + d[q + 1] * (u - i)) * (1 - v + j) + (d[q + N] * (1 - u + i) + d[q + N + 1] * (u - i)) * (v - j);
  };
  return { wall: at(wall), sea: at(sea) };
}
/** How built up today's land is at a place: the town of Pompei to the east of the ruins, Torre Annunziata's to the west. */
const built = (x, z) => 0.95 * smooth(1500, 500, Math.hypot(x - 1750, z - 250)) + 0.8 * smooth(1300, 300, Math.hypot(x + 2300, z - 200)) + 0.75 * (blotches(x / 330, z / 330, 60) - 0.5);

function country(epoch) {
  const now = epoch === 'now', site = pompeii(epoch, 120, RING), trees = [], r = dice(now ? 23 : 19), ways = roads(site, now), far = distances(site), quay = ROADS.find((q) => q.id === 'quay').line;
  const px = new Float32Array(PX * PX * 3), M = (2 * REACH) / PX;
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  /** How steep the hill's side is at a place (m a metre): 0 on it and below it. */
  const steep = (x, z) => {
    if (Math.hypot(x, z) > 2600) return 0;
    const k = site.upHill(x, z);
    return k > 0.01 && k < 0.99 ? Math.hypot(site.height(x + 3, z) - site.height(x - 3, z), site.height(x, z + 3) - site.height(x, z - 3)) / 6 : 0;
  };
  // The ground the harbour's houses, the villas and the tombs stand on, and `m` metres round it.
  const own = VILLAS.clear.filter((c) => !c.time || c.time === epoch).map(({ ring }) => { const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]); return { ring, box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] }; });
  const plot = (x, z, m) => own.some(({ ring, box }) => x > box[0] - m && x < box[1] + m && z > box[2] - m && z < box[3] + m && (inRing([x, z], ring) || edgeDist([x, z], ring) < m));
  const held = (x, z, m) => (!now && PORT.clear.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr + m)) || plot(x, z, m);
  // What each field of AD 79 has: by its own chance and by where its middle lies.
  const known = new Map();
  const cropOf = (f) => {
    const key = f.id[0] * 4099 + f.id[1];
    let c = known.get(key);
    if (c === undefined) {
      const [x, z] = f.mid, hill = site.upHill(x, z) > 0.5;
      // (Round the farm at Villa Regina, vines: the excavators cast their roots.)
      known.set(key, (c = Math.hypot(x + 1412, z + 1279) < 130 ? 'vines' : cropIn(f.kind, !hill && site.fresh(x, z, 90) < 70 ? 'damp' : edgeDist([x, z], RING) < 230 ? 'close' : hill ? 'hill' : 'plain')));
    }
    return c;
  };
  const crops = now ? null : new Uint8Array(PX * PX);
  /** A crop's colour from afar, the ground between the plants with it: October. (Close by, scenery.ts parts the two.) */
  const COLOUR = {
    vines: (f, n, fine) => mix(mix([0.44, 0.4, 0.23], [0.47, 0.37, 0.22], f.tone), [0.39, 0.4, 0.2], 0.55 * n + 0.2 * fine),
    stubble: (f, n, fine) => mix([0.66, 0.58, 0.38], [0.57, 0.51, 0.32], 0.6 * n + 0.4 * fine),
    ploughed: (f, n, fine) => mix([0.42, 0.33, 0.24], [0.36, 0.29, 0.21], 0.5 * n + 0.5 * fine),
    pasture: (f, n, fine) => mix([0.42, 0.46, 0.24], [0.52, 0.51, 0.3], 0.7 * n + 0.3 * fine),
    olives: (f, n, fine) => mix([0.49, 0.46, 0.29], [0.42, 0.43, 0.25], 0.6 * n + 0.4 * fine),
    orchard: (f, n, fine) => mix([0.42, 0.45, 0.24], [0.48, 0.46, 0.28], 0.6 * n + 0.4 * fine),
    cabbage: (f, n, fine) => mix([0.35, 0.38, 0.25], [0.4, 0.37, 0.26], fine), onions: (f, n, fine) => mix([0.38, 0.4, 0.22], [0.43, 0.38, 0.26], fine), salad: (f, n, fine) => mix([0.37, 0.43, 0.2], [0.42, 0.38, 0.25], fine),
  };
  const paint = (x, z) => {
    const f = field(x, z, now), n = blotches(x / 34, z / 34, 31), fine = blotch(x / 4.5, z / 4.5, 32), t = 0.88 + 0.2 * f.tone;
    let c;
    if (!now) {
      const crop = cropOf(f), [u] = across(x, z);
      c = COLOUR[crop === 'vegetables' ? vegetable(u, f.id) : crop](f, n, fine).map((v) => v * t);
      if (crop === 'vines' && onWay(f.v)) c = mix(c, [0.5, 0.49, 0.3], 0.6);
    } else {
      const town = built(x, z);
      if (town > 0.42 + 0.3 * f.tone) {
        // Houses along streets, their yards and roofs.
        const a = Math.floor(f.iu / 15), b = Math.floor(f.iv / 13), roof = chance(a + f.id[0] * 9, b + f.id[1] * 11, 15), inner = Math.min(f.iu - a * 15, f.iv - b * 13);
        c = f.edge < 4 ? [0.47, 0.46, 0.45] : roof < 0.62 && inner > 3 ? (roof < 0.24 ? [0.62, 0.42, 0.33] : roof < 0.44 ? [0.68, 0.65, 0.6] : [0.55, 0.52, 0.5]) : mix([0.5, 0.48, 0.38], [0.34, 0.39, 0.22], n);
      } else {
        if (f.kind < 0.1) c = mix([0.66, 0.68, 0.66], [0.54, 0.57, 0.54], smooth(0.7, 0.95, Math.abs(Math.sin((f.u * Math.PI) / 8)))); // greenhouses
        else if (f.kind < 0.5) c = mix([0.45, 0.4, 0.28], [0.3, 0.42, 0.19], chance(Math.floor(f.u / 6), f.id[1], 14) * (0.7 + 0.6 * fine)); // market gardens
        else if (f.kind < 0.66) c = mix([0.5, 0.42, 0.31], [0.43, 0.36, 0.27], fine);
        else if (f.kind < 0.84) c = mix([0.4, 0.45, 0.24], [0.48, 0.49, 0.29], n);
        else c = mix([0.42, 0.43, 0.26], [0.36, 0.4, 0.21], fine);
        c = c.map((v) => v * t);
        // The odd house among the fields.
        const a = Math.floor(f.iu / 16), b = Math.floor(f.iv / 16);
        if (chance(a + f.id[0] * 7, b + f.id[1] * 5, 16) > 0.965 && f.edge > 3 && f.edge < 28 && f.iu - a * 16 > 5 && f.iv - b * 16 > 6) c = f.tone < 0.6 ? [0.64, 0.45, 0.36] : [0.68, 0.65, 0.6];
      }
    }
    // Between the fields: a path worn pale, or grass and brambles.
    const path = chance(f.id[0], f.id[1], 17) < 0.4;
    c = mix(c, path ? [0.58, 0.52, 0.39] : [0.32, 0.35, 0.18], (path ? 0.55 : 0.65) * smooth(now ? 2 : 2.8, 0.6, f.edge));
    // Trodden ground below the walls, and the beach.
    const wall = far.wall(x, z), sea = far.sea(x, z);
    if (wall < 60) c = mix(c, mix([0.55, 0.49, 0.36], [0.45, 0.45, 0.27], n), smooth(46, 14, wall + 14 * (n - 0.5)));
    // Round the villas and the tombs, grass and trodden earth.
    if (x < -560 && z < -120 && plot(x, z, 9)) c = mix(c, mix([0.5, 0.45, 0.33], [0.38, 0.41, 0.23], smooth(0.35, 0.65, n)), plot(x, z, 3) ? 0.9 : 0.5);
    // The hill's sides: thin grass and scrub.
    const st = steep(x, z);
    if (st > 0.16) c = mix(c, mix([0.44, 0.41, 0.28], [0.33, 0.36, 0.2], n), smooth(0.16, 0.34, st) * 0.85);
    const wet = site.fresh(x, z, 60), lush = site.marsh(x, z), dune = site.dune(x, z);
    // The dunes: dark sand, tussocks and scrub on their backs.
    if (dune) c = mix(c, mix([0.47, 0.43, 0.36], [0.33, 0.36, 0.21], smooth(0.42, 0.62, blotches(x / 13, z / 13, 34))), smooth(0.1, 0.45, dune));
    if (!now) {
      // Trodden ground behind the quay.
      const q = edgeDist([x, z], quay);
      if (q < 40) c = mix(c, mix([0.52, 0.46, 0.35], [0.45, 0.41, 0.3], n), smooth(34, 12, q + 10 * (n - 0.5)) * smooth(230, 300, z));
    }
    if (lush) c = mix(c, mix([0.27, 0.32, 0.14], [0.4, 0.39, 0.21], fine), lush);
    if (wet < 4) c = mix(c, [0.24, 0.22, 0.15], smooth(3, -3, wet)); // mud, and the bed
    if (sea < 90) c = mix(c, mix([0.24, 0.235, 0.23], [0.37, 0.355, 0.335], smooth(4, 24, sea)), smooth(64, 34, sea + 16 * (n - 0.5))); // dark volcanic sand, wet along the water
    return c;
  };
  for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) {
    // Two rays a pixel, at its opposite corners.
    const a = paint(-REACH + (i + 0.25) * M, -REACH + (j + 0.25) * M), b = paint(-REACH + (i + 0.75) * M, -REACH + (j + 0.75) * M);
    for (let k = 0; k < 3; k++) px[(j * PX + i) * 3 + k] = (a[k] + b[k]) / 2;
  }
  // The map of the crops: where one stands, clear of the edges, the roads, wet or steep ground, the harbour and the walls.
  if (crops) {
    const kept = new Uint8Array(PX * PX), R = Math.ceil(5.2 / M);
    for (const line of ways) for (let i = 1; i < line.length; i++) for (let t = 0; t < 1; t += 0.2) {
      const a = Math.floor((line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t + REACH) / M), b = Math.floor((line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t + REACH) / M);
      for (let y = Math.max(0, b - R); y <= Math.min(PX - 1, b + R); y++) for (let x = Math.max(0, a - R); x <= Math.min(PX - 1, a + R); x++) if (Math.hypot(x - a, y - b) * M < 5.2) kept[y * PX + x] = 1;
    }
    for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) {
      const x = -REACH + (i + 0.5) * M, z = -REACH + (j + 0.5) * M;
      if (kept[j * PX + i]) continue;
      const f = field(x, z);
      if (f.edge < 2.6 || far.sea(x, z) < 92) continue;
      const wall = far.wall(x, z);
      if (wall < 17 || (Math.hypot(x, z) < 1000 && inRing([x, z], RING))) continue;
      // (On the very edge of the cliff too, where the hill's own share is already whole.)
      // (The cliff goes on to the north-west, further than the land is drawn finely.)
      if ((site.sharp(x, z, 4) || site.dune(x, z) > 0 || (x > 380 && z > 1080) || (z < -880 && x < -800 && x > -1700)) && Math.hypot(site.height(x + 3, z) - site.height(x - 3, z), site.height(x, z + 3) - site.height(x, z - 3)) / 6 > 0.2) continue;
      if (steep(x, z) > 0.17 || site.fresh(x, z, 20) < 11 || site.marsh(x, z) > 0.12 || site.dune(x, z) > 0.16) continue;
      if (held(x, z, 6) || (z > 230 && edgeDist([x, z], quay) < 44)) continue;
      const crop = cropOf(f), [u, v] = across(x, z);
      if (crop === 'vines' && onWay(v)) continue;
      crops[j * PX + i] = cropCode(crop === 'vegetables' ? vegetable(u, f.id) : crop);
    }
  }
  const cropAt = (x, z) => (crops ? crops[Math.floor((z + REACH) / M) * PX + Math.floor((x + REACH) / M)] ?? 0 : 0);
  /** Lays a colour round a place (m), soft at its rim. */
  const dab = (x, z, rad, c, share, mul = false) => {
    const i = (x + REACH) / M, j = (z + REACH) / M, R = rad / M + 1;
    for (let b = Math.max(0, Math.floor(j - R)); b <= Math.min(PX - 1, j + R); b++) for (let a = Math.max(0, Math.floor(i - R)); a <= Math.min(PX - 1, i + R); a++) {
      const s = share * smooth(rad + M * 0.5, rad - M * 0.8, Math.hypot(a + 0.5 - i, b + 0.5 - j) * M), q = (b * PX + a) * 3;
      for (let k = 0; k < 3; k++) px[q + k] = mul ? px[q + k] * (1 - s * (1 - c[k])) : Math.max(px[q + k] * (1 - s) + c[k] * s, 0);
    }
  };
  for (const line of ways) for (let i = 1; i < line.length; i++) for (let t = 0; t < 1; t += 0.12) {
    const x = line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, z = line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t;
    if (!now && site.fresh(x, z, 10) < 4) continue;
    dab(x, z, now ? 4 : 3.2, now ? [0.4, 0.4, 0.4] : i < 26 ? [0.4, 0.38, 0.36] : [0.57, 0.51, 0.4], 0.5);
  }

  // ---- the trees
  const near = (x, z) => ways.some((l) => l.some((p) => Math.abs(p[0] - x) < 7 && Math.abs(p[1] - z) < 7));
  const thin = (x, z) => smooth(REACH * 1.0, REACH * 0.7, Math.max(Math.abs(x), Math.abs(z)));
  const put = (x, z, kind, size) => {
    if (Math.max(Math.abs(x), Math.abs(z)) > REACH || r() > thin(x, z) || far.sea(x, z) < (now ? 110 : 62)) return;
    if (site.fresh(x, z, 20) < 7 || site.marsh(x, z) > 0.25) return;
    if (held(x, z, 4) || (!now && edgeDist([x, z], quay) < 16)) return;
    // The dunes are too dry and windy for most: stone pines, here and there.
    if (site.dune(x, z) > 0.3) { if (r() > 0.16) return; kind = kindOf('pine'); size *= 0.75; }
    // Nothing tall on the face of the cliff.
    if (steep(x, z) > 0.3 && r() > 0.2) return;
    if (far.wall(x, z) < 9 || (Math.hypot(x, z) < 1000 && inRing([x, z], RING))) return;
    trees.push({ x, z, y: null, kind, size, sure: now ? 2 : 3 });
  };
  // Along the roads, cypresses and pines.
  for (const line of ways) for (let i = 3; i < line.length; i += 2) {
    if (r() > 0.42) continue;
    const [x, z] = line[i], [px_, pz] = line[i - 1], a = Math.atan2(z - pz, x - px_) + (r() < 0.5 ? 1 : -1) * Math.PI / 2, o = 6 + 2 * r();
    put(x + Math.cos(a) * o, z + Math.sin(a) * o, pick(r(), [['cypress', 0.55], ['pine', 0.45]]), 0.8 + 0.4 * r());
  }
  // The olive groves and the orchards, in rows; ricks of straw on the stubble.
  if (!now) {
    const rowsOf = (crop, gap, plant) => {
      const N = Math.ceil((REACH * 1.42) / gap), code = cropCode(crop);
      for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) {
        const [x, z] = back((i + 0.5) * gap + (r() - 0.5) * 0.7, (j + 0.5) * gap + (r() - 0.5) * 0.7);
        if (Math.max(Math.abs(x), Math.abs(z)) < REACH - 3 && cropAt(x, z) === code) plant(x, z, field(x, z), i);
      }
    };
    rowsOf('olives', 9.2, (x, z) => { if (r() < 0.93) put(x, z, kindOf('olive'), 0.75 + 0.4 * r()); });
    // (Three rows of a kind; closer together, and of more kinds, near the town.)
    rowsOf('orchard', 6.6, (x, z, f, i) => { if (r() < 0.94) put(x, z, pick(chance(Math.floor(i / 3), f.id[0] * 31 + f.id[1], 63), [['apple', 0.4], ['fig', 0.22], ['pomegranate', 0.22], ['laurel', 0.08], ['olive', 0.08]]), 0.62 + 0.3 * r()); });
    const seen = new Set();
    for (let z = -REACH + 60; z < REACH; z += 40) for (let x = -REACH + 60; x < REACH; x += 40) {
      const f = field(x, z), key = f.id.join();
      if (seen.has(key) || cropOf(f) !== 'stubble') continue;
      seen.add(key);
      if (f.tone > 0.55) continue;
      for (let k = 0; k < 1 + Math.floor(f.tone * 5.4); k++) { const [px_, pz] = [f.mid[0], f.mid[1]], [cu, cv] = across(px_, pz), [a, b] = back(cu - f.w / 2 + 7.5 + k * 5.6, cv - f.long / 2 + 9 + 2 * r()); if (cropAt(a, b)) put(a, b, kindOf('rick'), 0.8 + 0.3 * r()); }
    }
  }
  // Over the fields, square by square of 9.5 m: groves in rows, trees along the edges, clumps on the grazing.
  const S = 9.5, N = Math.floor(REACH / S);
  for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) {
    // The squares lie along the fields.
    const u = i * S * 1.42, v = j * S * 1.42;
    const cu = u + (r() - 0.5) * 2.2, cv = v + (r() - 0.5) * 2.2;
    const x = cu * Math.cos(TURN) - cv * Math.sin(TURN), z = cu * Math.sin(TURN) + cv * Math.cos(TURN);
    if (Math.max(Math.abs(x), Math.abs(z)) > REACH) continue;
    const f = field(x, z, now), town = now ? built(x, z) : 0, crop = now ? '' : cropOf(f), grove = now && f.kind > 0.84, graze = now ? f.kind > 0.66 && f.kind <= 0.84 : crop === 'pasture';
    if ((crop === 'olives' || crop === 'orchard') && f.edge > 5) continue; // planted above
    if (near(x, z)) continue;
    if (town > 0.42 + 0.3 * f.tone) { if (r() < 0.09) put(x, z, pick(r(), [['pine', 0.4], ['oak', 0.3], ['laurel', 0.3]]), 0.7 + 0.4 * r()); continue; }
    if (grove && f.edge > 5) { if (r() < 0.88) put(x, z, f.tone < 0.6 ? kindOf('laurel') : kindOf('olive'), 0.7 + 0.25 * r()); continue; }
    const hedge = f.edge < 9 && chance(f.id[0], f.id[1], 18) < (now ? 0.35 : 0.5);
    if (hedge) {
      if (r() > 0.42) continue;
      // Up to the edge itself.
      const s = f.side < f.edge + 0.01 ? (f.iu < f.w / 2 ? -f.iu : f.w - f.iu) : 0, q = s ? 0 : f.iv < f.long / 2 ? -f.iv : f.long - f.iv, k = 0.8 + 0.2 * r();
      put(x + s * k * Math.cos(TURN) - q * k * Math.sin(TURN), z + s * k * Math.sin(TURN) + q * k * Math.cos(TURN), pick(r(), [['oak', 0.36], ['fig', 0.2], ['olive', 0.2], ['cypress', 0.13], ['pine', 0.11]]), 0.75 + 0.5 * r());
    } else if (graze && blotches(x / 120, z / 120, 50) > 0.6) { if (r() < 0.5) put(x, z, pick(r(), [['oak', 0.55], ['laurel', 0.2], ['pine', 0.15], ['myrtle', 0.1]]), 0.8 + 0.5 * r()); }
    else if (r() < 0.012) put(x, z, pick(r(), [['oak', 0.4], ['fig', 0.3], ['olive', 0.2], ['pine', 0.1]]), 0.8 + 0.4 * r());
  }
  // The marshes' reeds, in stands with open water and mud between them; myrtle and scrub on the dunes and the cliff's ledges.
  if (!now) for (let j = -420; j <= 420; j++) for (let i = -420; i <= 420; i++) {
    const x = i * 3.6 + (r() - 0.5) * 3, z = 700 + j * 3.6 + (r() - 0.5) * 3, m = site.marsh(x, z);
    if (Math.max(Math.abs(x), Math.abs(z)) > REACH - 5) continue;
    if (m > 0.35) {
      const deep = site.fresh(x, z, 20), b = blotches(x / 22, z / 22, 52);
      if (b < 0.47 || r() > smooth(0.35, 0.8, m) * 0.75 || (deep < -5 && site.height(x, z) < site.sea - 0.75) || edgeDist([x, z], quay) < 40 || far.sea(x, z) < 40) continue;
      if (held(x, z, 3)) continue;
      trees.push({ x, z, y: null, kind: kindOf('reed'), size: 0.7 + 0.5 * r(), sure: 3 });
    } else if (site.dune(x, z) > 0.2 ? r() < 0.05 : false) {
      if (far.sea(x, z) > 48 && blotches(x / 13, z / 13, 34) > 0.5 && !held(x, z, 3) && !near(x, z)) trees.push({ x, z, y: null, kind: pick(r(), [['myrtle', 0.75], ['box', 0.25]]), size: 0.6 + 0.6 * r(), sure: 3 });
    }
  }
  // What the harbour's builder planted in its courts.
  if (!now) for (const [x, z, kind, size] of PORT.plants) trees.push({ x, z, y: null, kind: kindOf(kind), size, sure: 3 });
  // And in the villas' gardens, on their terraces; those below the town's level stand on the land itself.
  for (const p of VILLAS.plants) if (p.time === epoch) trees.push({ x: p.at[0], z: p.at[1], y: p.h === undefined || p.h < -1.9 ? null : p.h, kind: kindOf(p.kind), size: p.size, sure: now ? 0 : 2 });
  const REACHES = { reed: 1, apple: 2, pomegranate: 1.5, rick: 2, fig: 2.6, laurel: 2, olive: 2.6, cypress: 1.1, pine: 4.2, plane: 4, oak: 3.8 };
  for (const t of trees) dab(t.x, t.z, (REACHES[KINDS[t.kind]] ?? 1) * t.size * 1.1, [0.5, 0.52, 0.46], 0.8, true);
  return { trees, px, crops };
}

// ================================================================== out
/** One epoch's plants, and its fields written. */
async function make(epoch) {
  const { plants: inTown, rows } = gardens(epoch), { trees, px, crops } = country(epoch);
  const img = Buffer.alloc(PX * PX * 3);
  for (let i = 0; i < img.length; i++) img[i] = Math.max(0, Math.min(255, Math.round(px[i] * 255)));
  const jpg = await sharp(img, { raw: { width: PX, height: PX, channels: 3 } }).jpeg({ quality: 74, mozjpeg: true, chromaSubsampling: '4:2:0' }).toBuffer();
  writeFileSync(join(DIR, `land-${epoch}.jpg`), jpg);
  const count = (l) => KINDS.map((k, i) => [k, l.filter((t) => t.kind === i).length]).filter((k) => k[1]).map((k) => k.join(' ')).join(', ');
  console.log(`${epoch}: ${inTown.length} in the town (${count(inTown)}); ${trees.length} outside (${count(trees)}); the fields ${(jpg.length / 1e6).toFixed(2)} MB`);
  console.log(`${epoch}: in rows inside the walls ${PIECES.map((k, i) => `${k} ${rows.pieces.filter((p) => p.kind === i).length}`).join(', ')}; rows ${rows.runs.length}`);
  return { plants: [...inTown, ...trees], rows, crops };
}
if (!isMainThread) {
  parentPort.postMessage(await make(workerData));
  process.exit(0);
}
const all = await Promise.all(EPOCHS.map((epoch) => new Promise((ok, no) => new Worker(fileURLToPath(import.meta.url), { workerData: epoch }).once('message', ok).once('error', no))));
const [then, today] = all;
const out = Buffer.alloc(32 + 8 * (then.plants.length + today.plants.length));
[1, then.plants.length, today.plants.length].forEach((v, i) => out.writeInt32LE(v, i * 4));
from.copy(out, 24);
let o = 32;
for (const { plants } of all) for (const t of plants) {
  const turn = Math.floor(chance(Math.round(t.x * 10), Math.round(t.z * 10), 90) * 64);
  out.writeInt16LE(Math.round(t.x * 10), o); out.writeInt16LE(Math.round(t.z * 10), o + 2);
  out[o + 4] = t.y === null ? 255 : Math.max(0, Math.min(254, Math.round((t.y + 2) / 0.05)));
  out[o + 5] = t.kind; out[o + 6] = Math.max(1, Math.min(255, Math.round(t.size * 100))); out[o + 7] = turn | (t.sure << 6);
  o += 8;
}
const gz = gzipSync(out, { level: 9 });
gz[9] = 255; // the same on every system
writeFileSync(join(DIR, 'plants.bin'), gz);
console.log(`plants.bin ${(gz.length / 1e3).toFixed(0)} kB`);

// ---- what stands in rows
{
  const counts = [1, PX, then.rows.pieces.length, today.rows.pieces.length, then.rows.runs.length, today.rows.runs.length];
  const b = Buffer.alloc(32 + PX * PX + 8 * (counts[2] + counts[3]) + 12 * (counts[4] + counts[5]));
  counts.forEach((v, i) => b.writeInt32LE(v, i * 4));
  from.copy(b, 24);
  Buffer.from(then.crops.buffer ?? then.crops).copy(b, 32);
  const high = (y) => Math.max(0, Math.min(255, Math.round((y + 2) / 0.05))), place = (v) => Math.round(v * 40);
  let o = 32 + PX * PX;
  for (const { rows } of all) for (const p of rows.pieces) {
    b.writeInt16LE(place(p.x), o); b.writeInt16LE(place(p.z), o + 2);
    b[o + 4] = high(p.y); b[o + 5] = p.kind; b[o + 6] = ((Math.round((p.turn / (2 * Math.PI)) * 256) % 256) + 256) % 256; b[o + 7] = Math.min(255, Math.round(p.size * 100));
    o += 8;
  }
  for (const { rows } of all) for (const p of rows.runs) {
    [p.x0, p.z0, p.x1, p.z1].forEach((v, i) => b.writeInt16LE(place(v), o + i * 2));
    b[o + 8] = high(p.y); b[o + 9] = p.kind;
    o += 12;
  }
  const z = gzipSync(b, { level: 9 });
  z[9] = 255;
  writeFileSync(join(DIR, 'crops.bin'), z);
  console.log(`crops.bin ${(z.length / 1e3).toFixed(0)} kB`);
}
