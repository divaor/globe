// Where a walker can go in a 3D city: the ground that can be reached on foot from its streets, through its doors, in
// AD 79 and today; and the open ground no street leads to in the model (a temple's court, the amphitheatre's arena, a
// walled garden), where a walker can still be set down. The app (src/city3d/walkmap.ts) finds the way to a tapped place
// on it, the way out of a house, and the nearest place to stand to where the camera is.
//   node scripts/data/city3d/walk.mjs            (after build.mjs, build-city.mjs and build-villas.mjs; needs Node 24; half a
//                                                minute)
//   node scripts/data/city3d/walk.mjs --check    (are the maps the ones of the meshes as they are now?)
// Reads public/data/city3d/pompeii/{crossroads,city,villas}.{json,bin} and the houses' insides; writes walk.bin beside them, and
// since Phase 4 a map of the same kind for the ground round each of the places outside the walls that can be walked into
// (ZONES: walk-tombs.bin, the road of tombs and the Villa of Diomedes; walk-misteri.bin; walk-farm.bin). Each gzipped: a head of 32 bytes (the version, how many squares across and down, the west and north edges and a square's
// side in cm, the print of the meshes it was made from), then a bit for each square: AD 79's streets and all they lead
// to, today's, AD 79's walled-in open ground, today's; row after row from the north, each row as its difference from the
// one above (which packs smaller).
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '../../..', 'public/data/city3d/pompeii');
/** A square's side, how near a walker comes to a wall (the eye must stay clear of it), the highest step up (m). */
const CELL = 0.2, CLEAR = 0.27, STEP = 0.45;
/** The smallest walled-in ground worth standing in (m²). */
const COURT = 25;
/** The heights over the ground at which something in the way stops a walker: the knees and the eyes. */
const BODY = [0.6, 1.5];
/** What can be walked on (src/city3d/viewer.ts has the same list). */
const GROUND = new Set(['paving', 'basalt', 'sidewalk', 'stone', 'floor', 'ruinfloor', 'garden', 'marble', 'kerb', 'meadow', 'sand', 'slabs', 'mosaic']);
const EPOCHS = ['then', 'now'], NONE = -99;
/** The ground outside the walls with maps of its own: west, north, east, south (m; x east, z south). */
const ZONES = { 'walk-tombs.bin': [-862, -334, -586, -168], 'walk-misteri.bin': [-942, -470, -846, -364], 'walk-farm.bin': [-1450, -1308, -1370, -1236] };

const read = (f) => JSON.parse(readFileSync(join(DIR, f)));
const X = read('crossroads.json'), C = read('city.json');
const bytes = ['crossroads.bin', 'city.bin', C.inside.bin].map((f) => gunzipSync(readFileSync(join(DIR, f))));
const print = createHash('sha256');
for (const b of bytes) print.update(b);
const from = print.digest().subarray(0, 8);
// The places outside: from their meshes and the shape of the land.
const V = read('villas.json'), outside = gunzipSync(readFileSync(join(DIR, V.bin))), fromOut = createHash('sha256').update(outside).update(readFileSync(join(DIR, '../../../../src/city3d/site.ts'), 'utf8').replace(/\r/g, '')).digest().subarray(0, 8);

if (process.argv.includes('--check')) {
  for (const [f, want] of [['walk.bin', from], ...Object.keys(ZONES).map((k) => [k, fromOut])]) {
    if (!gunzipSync(readFileSync(join(DIR, f))).subarray(24, 32).equals(want)) { console.error(`the walkers' map ${f}: the meshes have changed since it was made. Run node scripts/data/city3d/walk.mjs`); process.exit(1); }
  }
  console.log("the walkers' maps: ok");
  process.exit(0);
}

const bins = [...bytes, outside].map((b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
/** A map: of these meshes, from x0, z0, w by h squares, from these streets on; `land`: the open ground's height, outside the
 * walls (there every square has a ground to stand on, and the streets are its own). */
function map(name, { sets, box: [bx0, bz0, bx1, bz1], streets, print: made, land = null }) {
const x0 = Math.floor(bx0), z0 = Math.floor(bz0);
const w = Math.ceil((bx1 - x0) / CELL), h = Math.ceil((bz1 - z0) / CELL);
const col = (x) => Math.floor((x - x0) / CELL), row = (z) => Math.floor((z - z0) / CELL);

/** Every triangle of an epoch: its corners (x, y, z in metres, one after the other) and whether it is ground. */
function triangles(epoch, each) {
  const t = new Float64Array(9);
  for (const [list, bin] of sets) for (const m of list) {
    if ((m.layer !== epoch && m.layer !== 'both') || m.mat === 'plinth') continue;
    const p = new Int16Array(bin, m.pos, m.n * 3), ix = new Uint16Array(bin, m.idx, m.ni), ox = m.o ? m.o[0] : 0, oz = m.o ? -m.o[1] : 0, ground = GROUND.has(m.mat);
    for (let i = 0; i < m.ni; i += 3) {
      for (let k = 0; k < 3; k++) { const v = ix[i + k] * 3; t[k * 3] = p[v] / 100 + ox; t[k * 3 + 1] = p[v + 1] / 100 + (m.h ?? 0); t[k * 3 + 2] = p[v + 2] / 100 + oz; }
      each(t, ground);
    }
  }
}

function reachable(epoch) {
  // The ground: the highest within a man's height of the streets, else the lowest above (a bank of ash, a terrace).
  const g = new Float32Array(w * h).fill(NONE), top = new Float32Array(w * h).fill(NONE);
  if (land) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g[j * w + i] = top[j * w + i] = land[epoch](x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL);
  triangles(epoch, (t, ground) => {
    const ax = t[0], az = t[2], ux = t[3] - ax, uz = t[5] - az, vx = t[6] - ax, vz = t[8] - az, det = ux * vz - vx * uz;
    if (Math.abs(det) < 1e-7) return;
    const i0 = Math.max(0, col(Math.min(ax, t[3], t[6]))), i1 = Math.min(w - 1, col(Math.max(ax, t[3], t[6])));
    const j0 = Math.max(0, row(Math.min(az, t[5], t[8]))), j1 = Math.min(h - 1, row(Math.max(az, t[5], t[8])));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = x0 + (i + 0.5) * CELL - ax, pz = z0 + (j + 0.5) * CELL - az, u = (px * vz - vx * pz) / det, v = (ux * pz - px * uz) / det;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const y = t[1] + u * (t[4] - t[1]) + v * (t[7] - t[1]), k = j * w + i, was = g[k];
      if (y > top[k]) top[k] = y;
      if (!ground) continue;
      if (y < 1.6 ? was > 1.6 || y > was : was === NONE || (was > 1.6 && y < was)) g[k] = y;
    }
  });
  // (Outside the walls: not up a cliff or a steep bank.)
  const steep = new Uint8Array(land ? w * h : 0), m = 4;
  if (land) for (let j = m; j < h - m; j++) for (let i = m; i < w - m; i++) { const k = j * w + i, x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL, y = land[epoch](x, z); if (Math.abs(g[k] - y) < 0.01 && Math.hypot(land[epoch](x + 1, z) - y, land[epoch](x, z + 1) - y) > 0.8) steep[k] = 1; }
  // What stands in the way: every other surface where it passes at a walker's height, and the room kept clear of it.
  const shut = land ? steep : new Uint8Array(w * h), R = Math.ceil(CLEAR / CELL) + 1;
  triangles(epoch, (t, ground) => {
    if (ground) return;
    const i = col((t[0] + t[3] + t[6]) / 3), j = row((t[2] + t[5] + t[8]) / 3);
    const g0 = i >= 0 && j >= 0 && i < w && j < h && g[j * w + i] !== NONE ? g[j * w + i] : C.floor;
    const lo = Math.min(t[1], t[4], t[7]), hi = Math.max(t[1], t[4], t[7]);
    for (const b of BODY) {
      const Y = g0 + b;
      if (lo > Y || hi < Y || lo === hi) continue;
      const q = [];
      for (let k = 0; k < 9; k += 3) {
        const n = (k + 3) % 9, a = t[k + 1] - Y, c = t[n + 1] - Y;
        if (a * c > 0 || a === c) continue;
        const s = a / (a - c);
        q.push(t[k] + s * (t[n] - t[k]), t[k + 2] + s * (t[n + 2] - t[k + 2]));
      }
      if (q.length < 4) continue;
      const steps = Math.max(1, Math.ceil(Math.hypot(q[2] - q[0], q[3] - q[1]) / (CELL / 2)));
      for (let s = 0; s <= steps; s++) {
        const x = q[0] + ((q[2] - q[0]) * s) / steps, z = q[1] + ((q[3] - q[1]) * s) / steps, ci = col(x), cj = row(z);
        for (let jj = Math.max(0, cj - R); jj <= Math.min(h - 1, cj + R); jj++) for (let ii = Math.max(0, ci - R); ii <= Math.min(w - 1, ci + R); ii++) {
          const dx = x0 + (ii + 0.5) * CELL - x, dz = z0 + (jj + 0.5) * CELL - z;
          if (dx * dx + dz * dz <= CLEAR * CLEAR) shut[jj * w + ii] = 1;
        }
      }
    }
  });
  // (Outside the walls, terraces stand over open ground: nothing leads straight up or down such an edge.)
  if (land) { const edge = []; for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const k = j * w + i; for (const o of [k + 1, k + w]) if (Math.abs(g[k] - g[o]) > STEP) edge.push(k, o); } for (const k of edge) shut[k] = 1; }
  // From every street's middle, on and on.
  const seen = new Uint8Array(w * h), next = new Int32Array(w * h);
  let n = 0;
  for (const st of streets) for (const l of st.lines) for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]], steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5) || 1;
    for (let s = 0; s <= steps; s++) {
      const ci = col(a[0] + ((b[0] - a[0]) * s) / steps), cj = row(-(a[1] + ((b[1] - a[1]) * s) / steps)), k = cj * w + ci;
      if (ci < 0 || cj < 0 || ci >= w || cj >= h || seen[k] || shut[k] || g[k] === NONE) continue;
      seen[k] = 1; next[n++] = k;
    }
  }
  const spread = (e, mark) => {
    for (; e < n; e++) {
      const k = next[e], i = k % w;
      for (const o of [i > 0 ? k - 1 : -1, i < w - 1 ? k + 1 : -1, k - w, k + w]) {
        if (o < 0 || o >= w * h || seen[o] || shut[o] || g[o] === NONE || Math.abs(g[o] - g[k]) > STEP) continue;
        seen[o] = mark; next[n++] = o;
      }
    }
  };
  spread(0, 1);
  const byStreet = n;
  // Then from under the open sky wherever no street leads: a court or a garden is kept, a nook between walls is not.
  let courts = 0;
  for (let k = 0; k < w * h; k++) {
    if (seen[k] || shut[k] || g[k] === NONE || top[k] > g[k] + 0.6) continue;
    const e = n;
    seen[k] = 2; next[n++] = k;
    spread(e, 2);
    if ((n - e) * CELL * CELL >= COURT) courts++;
    else { for (let a = e; a < n; a++) seen[next[a]] = 3; n = e; }
  }
  return { seen, n: byStreet, courts, inCourts: n - byStreet };
}

const stride = Math.ceil(w / 8), out = Buffer.alloc(32 + 4 * stride * h);
[2, w, h, x0 * 100, z0 * 100, CELL * 100].forEach((v, i) => out.writeInt32LE(Math.round(v), i * 4));
made.copy(out, 24);
EPOCHS.forEach((epoch, e) => {
  const { seen, n, courts, inCourts } = reachable(epoch);
  for (const mark of [1, 2]) {
    const at = 32 + (e + 2 * (mark - 1)) * stride * h;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (seen[j * w + i] === mark) out[at + j * stride + (i >> 3)] |= 1 << (i & 7);
    for (let j = h - 1; j > 0; j--) for (let b = 0; b < stride; b++) out[at + j * stride + b] ^= out[at + (j - 1) * stride + b];
  }
  // How many of the houses to walk into can be: their entrance passages' floors.
  if (epoch === 'then' && !land) {
    const lost = {};
    for (const hs of C.houses) for (const r of hs.r) {
      let ok = false;
      for (let d = r[1] + 0.5; d < r[2] - 0.4 && !ok; d += 0.3) for (let l = r[3] + 0.5; l < r[4] - 0.4 && !ok; l += 0.3) {
        ok = seen[row(-(hs.o[1] + d * hs.f[1] + l * hs.l[1])) * w + col(hs.o[0] + d * hs.f[0] + l * hs.l[0])] === 1;
      }
      const kind = (lost[C.rooms[r[0]]] ??= [0, 0]);
      kind[0]++; if (ok) kind[1]++;
    }
    console.log('rooms, and those that can be walked into:', Object.entries(lost).map(([k, v]) => `${k} ${v.join('/')}`).join(', '));
  }
  console.log(`${name}, ${epoch}: ${(n * CELL * CELL / 1e4).toFixed(1)} ha within reach of the streets, ${(inCourts * CELL * CELL / 1e4).toFixed(1)} ha in ${courts} courts and gardens walled in`);
});
const gz = gzipSync(out, { level: 9 });
gz[9] = 3; // the same bytes from every system
writeFileSync(join(DIR, name), gz);
console.log(`${name}: ${w} × ${h} squares of ${CELL * 100} cm, ${(gz.length / 1024).toFixed(0)} KB`);
}
map('walk.bin', { sets: [[X.meshes, bins[0]], [C.meshes, bins[1]], [C.inside.meshes, bins[2]]], box: [C.bounds[0] - 6, -C.bounds[3] - 6, C.bounds[2] + 6, -C.bounds[1] + 6], streets: [...C.streets, ...X.streets], print: from });
{
  const { pompeii, ROADS } = await import('../../../src/city3d/site.ts'), ring = C.ring.map(([x, y]) => [x, -y]), land = Object.fromEntries(EPOCHS.map((e) => [e, pompeii(e, 120, ring).height]));
  // (Their streets: the road of tombs, and whatever road passes; the farm's yard.)
  const streets = [...V.streets, ...ROADS.map((r) => ({ lines: [r.line.map(([x, z]) => [x, -z])] }))];
  for (const [name, box] of Object.entries(ZONES)) map(name, { sets: [[V.meshes, bins[3]]], box, streets, print: fromOut, land });
}
