// Where a walker can go: works out a map from a 3D city's meshes (walk.mjs for Pompeii, ostia/walk.mjs for Ostia).
import { gzipSync } from 'node:zlib';

/** How near a walker comes to a wall (the eye must stay clear of it), the highest step up (m). */
const CLEAR = 0.27, STEP = 0.45;
/** The smallest walled-in ground worth standing in (m²). */
const COURT = 25;
/** The heights over the ground at which something in the way stops a walker: the knees and the eyes. */
const BODY = [0.6, 1.5];
/** What can be walked on (src/city3d/viewer.ts has the same list). */
const GROUND = new Set(['paving', 'basalt', 'sidewalk', 'stone', 'floor', 'ruinfloor', 'garden', 'marble', 'kerb', 'meadow', 'sand', 'slabs', 'mosaic']);
export const EPOCHS = ['then', 'now'];
const NONE = -99;

/** A map, gzipped (walk.mjs has its shape): of these meshes, inside this box (west, north, east, south), from these streets on.
 * land: the open ground's height, outside the walls (there every square has a ground to stand on, and the streets are its own);
 * wet: how high the water stands over it, in each time; floor: the ground where there is none; rooms: the houses to walk into, to
 * count those that can be; climb: outlines (x east, y north) inside which, about the older time, the highest ground is meant: seats,
 * stairs, the tops of high bases; lids: [outline, from, to]: inside it, about the older time, the highest ground between those two
 * heights is meant, the later in the list the stronger; only: nothing else counts, and today there is nothing (one floor of a house
 * upstairs); raw: the map as it is, not gzipped; solid: whether upright faces of what can be walked on (marble walls, basins) stop a walker too. */
export function walkable({ name, sets, box: [bx0, bz0, bx1, bz1], streets, print: made, land = null, wet = null, floor = 0, rooms = null, cell: CELL = 0.2, climb = [], solid = false, lids = [], only = false, raw = false }) {
const x0 = Math.floor(bx0), z0 = Math.floor(bz0);
const w = Math.ceil((bx1 - x0) / CELL), h = Math.ceil((bz1 - z0) / CELL);
const col = (x) => Math.floor((x - x0) / CELL), row = (z) => Math.floor((z - z0) / CELL);

/** The squares inside those outlines. */
const high = new Uint8Array(climb.length ? w * h : 0), lid = new Uint8Array(lids.length ? w * h : 0);
const inside = (r, on, mark) => {
  const xs = r.map((p) => p[0]), zs = r.map((p) => -p[1]);
  for (let j = Math.max(0, row(Math.min(...zs))); j <= Math.min(h - 1, row(Math.max(...zs))); j++) {
    const z = z0 + (j + 0.5) * CELL, cut = [];
    for (let k = 0; k < r.length; k++) { const a = k, b = (k + 1) % r.length; if ((zs[a] > z) !== (zs[b] > z)) cut.push(xs[a] + ((z - zs[a]) * (xs[b] - xs[a])) / (zs[b] - zs[a])); }
    cut.sort((a, b) => a - b);
    for (let c = 0; c + 1 < cut.length; c += 2) for (let i = Math.max(0, col(cut[c] + CELL / 2)); i < w && x0 + (i + 0.5) * CELL < cut[c + 1]; i++) on[j * w + i] = mark;
  }
};
for (const r of climb) inside(r, high, 1);
lids.forEach((l, k) => inside(l[0], lid, k + 1));

/** Every triangle of an epoch: its corners (x, y, z in metres, one after the other) and whether it is ground. */
function triangles(epoch, each) {
  const t = new Float64Array(9);
  for (const [list, bin] of sets) for (const m of list) {
    if ((m.layer !== epoch && m.layer !== 'both') || m.mat === 'plinth' || m.mat === 'dark') continue;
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
      const under = epoch === 'then' && lid[k] ? lids[lid[k] - 1] : null;
      if (under) { if (y >= under[1] && y <= under[2] && y > was) g[k] = y; continue; }
      if (only) continue;
      if (epoch === 'then' && high[k]) { if (y > was) g[k] = y; continue; }
      if (y < 1.6 ? was > 1.6 || y > was : was === NONE || (was > 1.6 && y < was)) g[k] = y;
    }
  });
  // (Outside the walls: not up a cliff or a steep bank.)
  const steep = new Uint8Array(land ? w * h : 0), m = 4;
  if (land) for (let j = m; j < h - m; j++) for (let i = m; i < w - m; i++) { const k = j * w + i, x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL, y = land[epoch](x, z); if (Math.abs(g[k] - y) < 0.01 && Math.hypot(land[epoch](x + 1, z) - y, land[epoch](x, z + 1) - y) > 0.8) steep[k] = 1; }
  if (wet) for (let k = 0; k < w * h; k++) if (g[k] < wet[epoch]) steep[k] = 1;
  // What stands in the way: every other surface where it passes at a walker's height, and the room kept clear of it.
  const shut = land ? steep : new Uint8Array(w * h), R = Math.ceil(CLEAR / CELL) + 1;
  triangles(epoch, (t, ground) => {
    if (ground) {
      if (!solid) return;
      const a = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], b = [t[6] - t[0], t[7] - t[1], t[8] - t[2]], n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      if (Math.abs(n[1]) > 0.3 * Math.hypot(...n)) return;
    }
    const i = col((t[0] + t[3] + t[6]) / 3), j = row((t[2] + t[5] + t[8]) / 3);
    const g0 = i >= 0 && j >= 0 && i < w && j < h && g[j * w + i] !== NONE ? g[j * w + i] : floor;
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
  // (Outside the walls, terraces stand over open ground, and upstairs a landing ends over the steps below: nothing leads straight up or
  // down such an edge.)
  if (land || only) { const edge = []; for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const k = j * w + i; for (const o of [k + 1, k + w]) if (Math.abs(g[k] - g[o]) > STEP) edge.push(k, o); } for (const k of edge) shut[k] = 1; }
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
  if (epoch === 'then' && rooms) {
    const lost = {};
    for (const hs of rooms.houses) for (const r of hs.r) {
      let ok = false;
      for (let d = r[1] + 0.5; d < r[2] - 0.4 && !ok; d += 0.3) for (let l = r[3] + 0.5; l < r[4] - 0.4 && !ok; l += 0.3) {
        ok = seen[row(-(hs.o[1] + d * hs.f[1] + l * hs.l[1])) * w + col(hs.o[0] + d * hs.f[0] + l * hs.l[0])] === 1;
      }
      const kind = (lost[rooms.kinds[r[0]]] ??= [0, 0]);
      kind[0]++; if (ok) kind[1]++;
    }
    console.log('rooms, and those that can be walked into:', Object.entries(lost).map(([k, v]) => `${k} ${v.join('/')}`).join(', '));
  }
  console.log(`${name}, ${epoch}: ${(n * CELL * CELL / 1e4).toFixed(1)} ha within reach of the streets, ${(inCourts * CELL * CELL / 1e4).toFixed(1)} ha in ${courts} courts and gardens walled in`);
});
if (raw) return out;
const gz = gzipSync(out, { level: 9 });
gz[9] = 3; // the same bytes from every system
console.log(`${name}: ${w} × ${h} squares of ${CELL * 100} cm, ${(gz.length / 1024).toFixed(0)} KB`);
return gz;
}
