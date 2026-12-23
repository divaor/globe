// The country round a 3D city and everything that grows there and in its gardens (Look 4), worked out ahead of time.
//   node scripts/data/city3d/land.mjs            (after build.mjs, build-city.mjs and build-port.mjs; needs Node 24; about
//                                                half a minute)
//   node scripts/data/city3d/land.mjs --check    (was it made from the meshes and the land as they are now?)
// Writes, beside the meshes in public/data/city3d/pompeii/:
//   land-then.jpg, land-now.jpg  the fields, seen from above: 2 REACH metres a side, north up. src/city3d/scenery.ts lays
//                                them on the land.
//   plants.bin (gzipped)         every tree and shrub, for src/city3d/plants.ts: a head of 32 bytes (Int32: the version, how
//                                many in AD 79 and today; from byte 24 the print of the meshes), then 8 bytes for each, AD
//                                79's first: east and south in decimetres (Int16), the ground's height above -2 m in steps
//                                of 5 cm (255: on the land outside the walls), the kind (KINDS), the size in hundredths, and
//                                a turn (6 bits) with how sure we are of it (2 bits).
// The trees that build-city.mjs stood in the gardens, the palaestra and on the buried parts keep their places; the rest
// are put in by rule: shrubs in beds along the gardens' walls, as Jashemski found their roots, more trees where there is
// room; outside, a patchwork of fields along the lines of the Roman land division (about 20 degrees off north), with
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
const KINDS = ['fig', 'laurel', 'olive', 'cypress', 'pine', 'plane', 'box', 'myrtle', 'oleander', 'oak', 'reed'];
/** Half the side of the fields' map (m), and its side in pixels. */
const REACH = 2400, PX = 2048;
const EPOCHS = ['then', 'now'];

const read = (f) => JSON.parse(readFileSync(join(DIR, f)));
const X = read('crossroads.json'), C = read('city.json');
const bytes = ['crossroads.bin', 'city.bin', C.inside.bin].map((f) => gunzipSync(readFileSync(join(DIR, f))));
const print = createHash('sha256');
for (const b of bytes) print.update(b);
// And from the land's shape: site.ts, however its lines end.
print.update(readFileSync(new URL('../../../src/city3d/site.ts', import.meta.url), 'utf8').replace(/\r/g, ''));
const PORT = read('port.json');
print.update(JSON.stringify(PORT.clear));
const from = print.digest().subarray(0, 8);
if (process.argv.includes('--check')) {
  const was = gunzipSync(readFileSync(join(DIR, 'plants.bin')));
  if (!was.subarray(24, 32).equals(from)) { console.error('the land and its plants: the meshes or the land have changed since they were made. Run node scripts/data/city3d/land.mjs'); process.exit(1); }
  console.log('the land and its plants: ok');
  process.exit(0);
}
const { pompeii, ROADS, chance, blotch, blotches, smooth, inRing, edgeDist } = await import('../../../src/city3d/site.ts');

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

/** Everything that grows inside the walls. */
function gardens(epoch) {
  const now = epoch === 'now', { top, open } = above(epoch), d = inland(open), out = [], r = dice(now ? 11 : 7);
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
  for (const t of stood(epoch)) {
    const kind = t.slim ? kindOf('cypress') : t.sure === 1 ? kindOf('plane')
      : now ? pick(r(), [['pine', 0.24], ['oak', 0.3], ['olive', 0.2], ['laurel', 0.26]]) : pick(r(), [['fig', 0.36], ['laurel', 0.24], ['olive', 0.4]]);
    put(t.x, t.z, t.y, kind, t.s * (kind === kindOf('pine') ? 0.85 : 1), t.sure, 2.2);
  }
  // More of them, by chance: each square of green ground tries once for a tree and once for a shrub.
  const order = [];
  for (let q = 0; q < open.length; q++) if (open[q]) order.push(q);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const at = (q) => [x0 + ((q % W) + 0.2 + 0.6 * r()) * CELL, z0 + (Math.floor(q / W) + 0.2 + 0.6 * r()) * CELL];
  const field = (q) => now && top[q] > 1.2; // on the buried parts' bank
  for (const q of order) {
    if (r() > (field(q) ? 0.0015 : 0.008) || d[q] < 1.7) continue;
    const [x, z] = at(q);
    if (!free(x, z, field(q) ? 5 : 4.2)) continue;
    const kind = field(q) ? pick(r(), [['oak', 0.5], ['laurel', 0.3], ['fig', 0.2]]) : now ? pick(r(), [['olive', 0.3], ['laurel', 0.3], ['fig', 0.2], ['cypress', 0.2]]) : pick(r(), [['fig', 0.35], ['laurel', 0.27], ['olive', 0.23], ['cypress', 0.15]]);
    // In a small court a small tree.
    put(x, z, top[q], kind, (0.6 + 0.35 * r()) * smooth(0.8, 3.4, d[q]) ** 0.5, open[q] - 1, 2);
  }
  for (const q of order) {
    // Beds along the walls, not in every garden, and here and there one in the middle.
    const bed = d[q] > 0.35 && d[q] < 1.5 && blotch((q % W) / 26, Math.floor(q / W) / 26, 3) > 0.36;
    if (field(q) ? r() > 0.004 : r() > (bed ? 0.28 : 0.006) || d[q] < 0.45) continue;
    const [x, z] = at(q);
    if (!free(x, z, field(q) ? 2 : 1.15)) continue;
    const kind = field(q) ? pick(r(), [['myrtle', 0.7], ['box', 0.3]]) : pick(blotch((q % W) / 9, Math.floor(q / W) / 9, 8) * 0.8 + 0.2 * r(), [['box', 0.42], ['myrtle', 0.3], ['oleander', 0.28]]);
    put(x, z, top[q], kind, (kind === kindOf('box') ? 0.6 : 0.75) + 0.5 * r(), open[q] - 1, 1.1);
  }
  return out;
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

/** The field a place lies in: its kind and tone by chance, how far to its edges, and the place along and across it. */
const TURN = (-20 * Math.PI) / 180;
function field(x, z, now) {
  const u = x * Math.cos(TURN) + z * Math.sin(TURN), v = -x * Math.sin(TURN) + z * Math.cos(TURN);
  const long = now ? 130 : 210, row = Math.floor(v / long), w = now ? 24 + 46 * chance(row, 3, 1) : 45 + 80 * chance(row, 3, 1);
  const u2 = u + 300 * chance(row, 7, 1), col = Math.floor(u2 / w);
  const eu = Math.min(u2 - col * w, (col + 1) * w - u2), ev = Math.min(v - row * long, (row + 1) * long - v);
  return { kind: chance(col, row, now ? 12 : 11), tone: chance(col, row, 13), id: [col, row], u: u2, v, iu: u2 - col * w, iv: v - row * long, w, long, edge: Math.min(eu, ev), side: eu };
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
  const paint = (x, z) => {
    const f = field(x, z, now), n = blotches(x / 34, z / 34, 31), fine = blotch(x / 4.5, z / 4.5, 32), t = 0.88 + 0.2 * f.tone;
    let c;
    if (!now) {
      // October: vines after the harvest, stubble, ploughed earth, grazing, olive groves, kitchen gardens.
      if (f.kind < 0.3) c = mix([0.5, 0.45, 0.3], [0.27, 0.33, 0.14], 0.72 * smooth(0.15, 0.6, Math.abs(Math.sin((f.u * Math.PI) / 7))) * (0.75 + 0.5 * fine));
      else if (f.kind < 0.5) c = mix([0.62, 0.55, 0.36], [0.55, 0.5, 0.33], fine);
      else if (f.kind < 0.65) c = mix([0.46, 0.37, 0.27], [0.4, 0.32, 0.23], smooth(0.2, 0.8, Math.abs(Math.sin((f.u * Math.PI) / 5))) * 0.7 + 0.3 * fine);
      else if (f.kind < 0.86) c = mix([0.44, 0.46, 0.25], [0.52, 0.5, 0.3], n);
      else if (f.kind < 0.93) c = mix([0.47, 0.45, 0.28], [0.41, 0.42, 0.24], n);
      else c = mix([0.42, 0.35, 0.24], [0.3, 0.38, 0.17], chance(Math.floor(f.u / 8), f.id[1], 14) * (0.7 + 0.6 * fine));
      c = c.map((v) => v * t);
      c = mix(c, [0.45, 0.45, 0.27], 0.35 * n);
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
    if (!now && (PORT.clear.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr + 4) || edgeDist([x, z], quay) < 16)) return;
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
  // Over the fields, square by square of 9.5 m: groves in rows, trees along the edges, clumps on the grazing.
  const S = 9.5, N = Math.floor(REACH / S);
  for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) {
    // The squares lie along the fields.
    const u = i * S * 1.42, v = j * S * 1.42;
    const cu = u + (r() - 0.5) * 2.2, cv = v + (r() - 0.5) * 2.2;
    const x = cu * Math.cos(TURN) - cv * Math.sin(TURN), z = cu * Math.sin(TURN) + cv * Math.cos(TURN);
    if (Math.max(Math.abs(x), Math.abs(z)) > REACH) continue;
    const f = field(x, z, now), town = now ? built(x, z) : 0, grove = now ? f.kind > 0.84 : f.kind >= 0.86 && f.kind < 0.93, graze = now ? f.kind > 0.66 && f.kind <= 0.84 : f.kind >= 0.65 && f.kind < 0.86;
    if (near(x, z)) continue;
    if (town > 0.42 + 0.3 * f.tone) { if (r() < 0.09) put(x, z, pick(r(), [['pine', 0.4], ['oak', 0.3], ['laurel', 0.3]]), 0.7 + 0.4 * r()); continue; }
    if (grove && f.edge > 5) { if (r() < 0.88) put(x, z, now && f.tone < 0.6 ? kindOf('laurel') : kindOf('olive'), now ? 0.7 + 0.25 * r() : 0.8 + 0.4 * r()); continue; }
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
      if (PORT.clear.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr + 3)) continue;
      trees.push({ x, z, y: null, kind: kindOf('reed'), size: 0.7 + 0.5 * r(), sure: 3 });
    } else if (site.dune(x, z) > 0.2 ? r() < 0.05 : false) {
      if (far.sea(x, z) > 48 && blotches(x / 13, z / 13, 34) > 0.5 && !PORT.clear.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr + 3) && !near(x, z)) trees.push({ x, z, y: null, kind: pick(r(), [['myrtle', 0.75], ['box', 0.25]]), size: 0.6 + 0.6 * r(), sure: 3 });
    }
  }
  // What the harbour's builder planted in its courts.
  if (!now) for (const [x, z, kind, size] of PORT.plants) trees.push({ x, z, y: null, kind: kindOf(kind), size, sure: 3 });
  const REACHES = { reed: 1, fig: 2.6, laurel: 2, olive: 2.6, cypress: 1.1, pine: 4.2, plane: 4, oak: 3.8 };
  for (const t of trees) dab(t.x, t.z, (REACHES[KINDS[t.kind]] ?? 1) * t.size * 1.1, [0.5, 0.52, 0.46], 0.8, true);
  return { trees, px };
}

// ================================================================== out
/** One epoch's plants, and its fields written. */
async function make(epoch) {
  const inTown = gardens(epoch), { trees, px } = country(epoch);
  const img = Buffer.alloc(PX * PX * 3);
  for (let i = 0; i < img.length; i++) img[i] = Math.max(0, Math.min(255, Math.round(px[i] * 255)));
  const jpg = await sharp(img, { raw: { width: PX, height: PX, channels: 3 } }).jpeg({ quality: 74, mozjpeg: true, chromaSubsampling: '4:2:0' }).toBuffer();
  writeFileSync(join(DIR, `land-${epoch}.jpg`), jpg);
  const count = (l) => KINDS.map((k, i) => [k, l.filter((t) => t.kind === i).length]).filter((k) => k[1]).map((k) => k.join(' ')).join(', ');
  console.log(`${epoch}: ${inTown.length} in the town (${count(inTown)}); ${trees.length} outside (${count(trees)}); the fields ${(jpg.length / 1e6).toFixed(2)} MB`);
  return [...inTown, ...trees];
}
if (!isMainThread) {
  parentPort.postMessage(await make(workerData));
  process.exit(0);
}
const all = await Promise.all(EPOCHS.map((epoch) => new Promise((ok, no) => new Worker(fileURLToPath(import.meta.url), { workerData: epoch }).once('message', ok).once('error', no))));
const out = Buffer.alloc(32 + 8 * (all[0].length + all[1].length));
[1, all[0].length, all[1].length].forEach((v, i) => out.writeInt32LE(v, i * 4));
from.copy(out, 24);
let o = 32;
for (const list of all) for (const t of list) {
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
