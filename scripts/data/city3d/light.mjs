// The light of a 3D city worked out ahead of time (Look 3, docs/pompeii-3d-plan.md), by tracing rays through the
// meshes the builders wrote:
//   node scripts/data/city3d/light.mjs [--fast]   (after build.mjs and build-city.mjs; about 3 minutes, --fast 1.5)
//   node scripts/data/city3d/light.mjs --lamps    (the lamplight alone, half a minute: after a change to the shops' hours)
//   node scripts/data/city3d/light.mjs --date=july   (the Sun's light on another day of the farming year, src/city3d/seasons.ts:
//                                                  after the whole, once for each of january, april, july and september)
//   node scripts/data/city3d/light.mjs --check    (is the light the one of the meshes as they are now?)
// Reads public/data/city3d/pompeii/{crossroads,city}.{json,bin} and the houses' insides; writes beside them:
//   light.json      what is where, and the scales
//   light.bin       how much of the sky's light each vertex gets, a byte each (gzipped), for all but the ground;
//   light-in.bin    the same for the houses' insides
//   sky-*.jpg       the same for the ground, as a map (its triangles are too large to hold it), AD 79 and today
//   sun-*-HH.jpg    the Sun's light thrown back by what it falls on, for each hour of the city's day: its strength and
//                   where it comes from, on a grid of 1 m at two heights; sun-*-<date>-HHMM.jpg on the other dates
//   lamps-HH.jpg    AD 79's lamplight (Phase 3, step 2), the same way, for four hours of the night
// The sky's light doesn't depend on the hour; the Sun's path does, but the city has five days only, so both
// can be worked out here in full, light that has bounced twice included, and the app only looks them up, on phones too.
// All of it is relative: 1 is what open, level ground gets of the sky, or a surface square to the Sun of the Sun.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const DIR = join(ROOT, 'public/data/city3d/pompeii');
const FAST = process.argv.includes('--fast');
// The city's day and place (src/city3d/cities.ts), and the hours the Sun's bounced light is worked out for.
const LAT = 40.7499502, LON = 14.4880982;
// (Another of the year's five days, if one is asked for.)
const DATE = process.argv.find((a) => a.startsWith('--date='))?.slice(7), SEASONS = DATE ? await import('../../../src/city3d/seasons.ts') : null, OTHER = SEASONS?.DATES.find((d) => d.id === DATE && d.hours.length);
if (DATE && !OTHER) throw new Error(`no such date: ${DATE}`);
const DAY = OTHER ? [79, OTHER.month, OTHER.day] : [79, 10, 15];
const HOURS = OTHER?.hours ?? [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
const EPOCHS = ['then', 'now'];

/** How much light each material throws back (its own colours are the app's, colours.ts; these are their averages). */
const ALBEDO = {
  'plaster-out': 0.42, 'plaster-in': 0.4, fresco: 0.25, notice: 0.5, roof: 0.22, wood: 0.08, paving: 0.09, basalt: 0.09, sidewalk: 0.28, kerb: 0.2,
  floor: 0.22, garden: 0.12, meadow: 0.18, sand: 0.4, slabs: 0.5, marble: 0.6, stone: 0.35, ashlar: 0.38, ruin: 0.3, ruinfloor: 0.25, column: 0.5,
  cloth: 0.45, amphora: 0.3, basket: 0.15, produce: 0.3, water: 0.05, tree: 0.08, counter: 0.4, oven: 0.3, brick: 0.3, mill: 0.15, jar: 0.3, bronze: 0.2, plinth: 0.2,
};
const NAMES = Object.keys(ALBEDO), RHO = Float32Array.from(NAMES, (n) => ALBEDO[n]);
/** Lit from the map of the ground, not vertex by vertex. */
const GROUND = ['paving', 'basalt', 'sidewalk', 'kerb', 'floor', 'garden', 'meadow', 'sand', 'slabs', 'ruinfloor', 'water', 'plinth'];
/** The land around: a plane just below the town's floors, throwing back a fifth. */
const LAND_Y = -0.25, LAND_RHO = 0.2;
/** The grid of bounced light: its cell (m), its two heights, and how far off a surface it is read (the app too); and
 * the strongest light it can hold. */
const CELL = 1, LOW = 1.5, HIGH = 5, OFF = 0.9, MAX = 0.3, FAINT = 0.02;
/** The ground map's cell, and the shadow maps' (m). */
const FINE = 0.5, SHADE = 0.25;
const PROBE_RAYS = FAST ? 48 : 128, VERT_RAYS = FAST ? 32 : 96, GROUND_RAYS = FAST ? 32 : 96;

// ================================================================== the rays: a tree of boxes over the triangles
/** Builds the tree: nodes of 8 numbers (box min, first child or first triangle; box max, count), split by the surface
 * area heuristic over 16 bins. Returns the nodes and the triangles' order. */
function buildTree(tri, n) {
  const cen = new Float32Array(n * 3), lo = new Float32Array(n * 3), hi = new Float32Array(n * 3), order = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    order[i] = i;
    for (let k = 0; k < 3; k++) {
      const a = tri[i * 9 + k], b = tri[i * 9 + 3 + k], c = tri[i * 9 + 6 + k];
      const l = Math.min(a, b, c), h = Math.max(a, b, c);
      lo[i * 3 + k] = l; hi[i * 3 + k] = h; cen[i * 3 + k] = (l + h) / 2;
    }
  }
  const node = new Float32Array(new SharedArrayBuffer(n * 2 * 32)), ni = new Int32Array(node.buffer);
  let used = 1;
  const B = 16, cnt = new Int32Array(B), bl = new Float32Array(B * 3), bh = new Float32Array(B * 3), rightA = new Float32Array(B);
  const area = (r) => { const a = r[3] - r[0], b = r[4] - r[1], c = r[5] - r[2]; return a < 0 ? 0 : a * b + b * c + c * a; };
  const stack = [[0, 0, n]], c0 = [0, 0, 0], c1 = [0, 0, 0], r = [0, 0, 0, 0, 0, 0], whole = [0, 0, 0, 0, 0, 0];
  const empty = (q) => { q[0] = q[1] = q[2] = Infinity; q[3] = q[4] = q[5] = -Infinity; };
  const add = (b) => { for (let q = 0; q < 3; q++) { if (bl[b * 3 + q] < r[q]) r[q] = bl[b * 3 + q]; if (bh[b * 3 + q] > r[q + 3]) r[q + 3] = bh[b * 3 + q]; } };
  while (stack.length) {
    const [id, from, to] = stack.pop(), o = id * 8;
    empty(whole);
    c0.fill(Infinity); c1.fill(-Infinity);
    for (let i = from; i < to; i++) {
      const t = order[i] * 3;
      for (let k = 0; k < 3; k++) {
        if (lo[t + k] < whole[k]) whole[k] = lo[t + k];
        if (hi[t + k] > whole[k + 3]) whole[k + 3] = hi[t + k];
        const c = cen[t + k];
        if (c < c0[k]) c0[k] = c;
        if (c > c1[k]) c1[k] = c;
      }
    }
    for (let k = 0; k < 3; k++) { node[o + k] = whole[k]; node[o + 4 + k] = whole[k + 3]; }
    const count = to - from;
    let best = Infinity, axis = -1, split = 0;
    if (count > 3) for (let k = 0; k < 3; k++) {
      const w = c1[k] - c0[k];
      if (!(w > 1e-6)) continue;
      cnt.fill(0); bl.fill(Infinity); bh.fill(-Infinity);
      const s = B / w;
      for (let i = from; i < to; i++) {
        const t = order[i] * 3, b = Math.min(B - 1, ((cen[t + k] - c0[k]) * s) | 0);
        cnt[b]++;
        for (let q = 0; q < 3; q++) { if (lo[t + q] < bl[b * 3 + q]) bl[b * 3 + q] = lo[t + q]; if (hi[t + q] > bh[b * 3 + q]) bh[b * 3 + q] = hi[t + q]; }
      }
      empty(r);
      let c = 0;
      for (let b = B - 1; b > 0; b--) { add(b); c += cnt[b]; rightA[b] = c ? area(r) * c : 0; }
      empty(r); c = 0;
      for (let b = 0; b < B - 1; b++) {
        add(b); c += cnt[b];
        if (!c || c === count) continue;
        const cost = area(r) * c + rightA[b + 1];
        if (cost < best) { best = cost; axis = k; split = b; }
      }
    }
    if (axis < 0 || (count <= 8 && best >= area(whole) * (count - 0.5))) { ni[o + 3] = from; ni[o + 7] = count; continue; }
    const s = B / (c1[axis] - c0[axis]);
    let i = from, j = to - 1;
    while (i <= j) {
      if (Math.min(B - 1, ((cen[order[i] * 3 + axis] - c0[axis]) * s) | 0) <= split) i++;
      else { const t = order[i]; order[i] = order[j]; order[j--] = t; }
    }
    const left = used; used += 2;
    ni[o + 3] = left; ni[o + 7] = 0;
    stack.push([left, from, i], [left + 1, i, to]);
  }
  return { node, order };
}

// ================================================================== the lamps of AD 79
/** The hours of the night the lamplight is worked out for: before dawn, and as the bars close one after another. */
const LAMP_HOURS = [5, 19, 21.5, 23.25], NIGHT = 17.4, DAWN = 6.3;
/** How far a lamp's light is followed (m), and the strongest the pictures hold (the light of one lamp at 1 m is 1). */
const LAMP_REACH = 15, LAMP_MAX = 1.2;
/** Every oil lamp out of doors or in an open front: [x, z, y, lit from, till]. The streets themselves had none. In the
 * bars they hung in the opening (bronze ones with several flames were found there); bakers worked by them before dawn; the
 * Forum Baths alone gave over a thousand, so people probably bathed after dark; the brothels, the neighbourhood shrines and the great
 * houses' doors when guests went home are likely places. */
function lampsOf(X, C) {
  const out = [], r2 = (v) => Math.round(v * 100) / 100, add = (x, y, h, a, b) => out.push([r2(x), r2(-y), r2(h), r2(a), r2(b)]), F = C.floor;
  for (const s of [...X.shops, ...C.shops]) {
    if (!s.hours || (s.kind !== 'bar' && s.kind !== 'bakery')) continue;
    const nx = Math.cos(s.face), ny = Math.sin(s.face), deep = s.in + 0.55, n = s.w > 3.2 ? 2 : 1;
    for (let i = 0; i < n; i++) { const a = n === 1 ? 0 : (i - 0.5) * s.w * 0.5; add(s.at[0] + nx * deep - ny * a, s.at[1] + ny * deep + nx * a, F + 2.2, ...(s.kind === 'bar' ? [NIGHT, s.hours[1]] : [s.hours[0] - 0.7, DAWN])); }
  }
  // Beside a door: on the wall to its right, at a man's height; the door's step is half a metre and a bit out from the wall.
  const door = ([x, y, f], a, b) => add(x + Math.cos(f) * 0.12 + Math.sin(f) * 1.15, y + Math.sin(f) * 0.12 - Math.cos(f) * 1.15, F + 1.95, a, b);
  const domus = C.houses.filter((h) => h.h).sort((a, b) => b.r.length - a.r.length).slice(0, 24);
  domus.forEach((h, i) => door([h.doors[0][0] - h.f[0] * 0.5, h.doors[0][1] - h.f[1] * 0.5, Math.atan2(h.f[1], h.f[0])], NIGHT + 0.1, 20.6 + (i % 7) * 0.25));
  for (const p of C.places) {
    if (p.kind === 'shrine') add(p.at[0], p.at[1], F + 1.35, NIGHT + 0.2, 22.5);
    // On the street's side of the brothels, found from the street nearest to them.
    if (p.kind === 'brothel') { const q = streetBy(C, p.at); if (q) add(q[0], q[1], F + 2.1, NIGHT + 0.2, 23.9); }
  }
  // The Forum Baths and the Stabian Baths, by the doors people go in at (cities.ts).
  for (const p of [[-341, 42], [-34.08, -18.72]]) { const q = streetBy(C, p, 30); add(q[0], q[1], F + 2.2, NIGHT, 19.8); }
  return out;
}
/** Just out from the wall of the pavement nearest to a place. */
function streetBy(C, p, reach = 14) {
  let best = null, bd = reach;
  for (const w of C.walks) for (let i = 1; i < w.line.length; i++) {
    const a = w.line[i - 1], b = w.line[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L ** 2)), q = [a[0] + dx * t, a[1] + dy * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (d >= bd) continue;
    const side = dx * (p[1] - a[1]) - dy * (p[0] - a[0]) >= 0 ? 1 : -1;
    bd = d; best = [q[0] - (dy / L) * side * (w.w + 0.45), q[1] + (dx / L) * side * (w.w + 0.45)];
  }
  return best;
}

let S = null; // the epoch at hand: its tree, triangles, shadows and grids
const stackT = new Int32Array(256), stackD = new Float64Array(256);
const hit = { t: 0, back: false, nx: 0, ny: 0, nz: 0, mat: 0, backs: 0 };
/** The nearest triangle along a ray; false when it leaves the town. */
function trace(ox, oy, oz, dx, dy, dz) {
  const node = S.node, ni = S.ni, tri = S.tri;
  const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
  let tBest = 1e9, best = -1, sp = 0, id = 0;
  for (;;) {
    const o = id * 8, count = ni[o + 7];
    let next = -1;
    if (count) {
      for (let i = ni[o + 3], e = i + count; i < e; i++) {
        const q = i * 9;
        const e1x = tri[q + 3], e1y = tri[q + 4], e1z = tri[q + 5], e2x = tri[q + 6], e2y = tri[q + 7], e2z = tri[q + 8];
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (det > -1e-12 && det < 1e-12) continue;
        const inv = 1 / det, sx = ox - tri[q], sy = oy - tri[q + 1], sz = oz - tri[q + 2];
        const u = (sx * px + sy * py + sz * pz) * inv;
        if (u < -1e-6 || u > 1.000001) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
        const v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < -1e-6 || u + v > 1.000001) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (t > 1e-4 && t < tBest) { tBest = t; best = i; }
      }
    } else {
      // Both children, the nearer first.
      const a = ni[o + 3];
      let nd = 0, far = -1, fd = 0;
      for (let c = a; c < a + 2; c++) {
        const p = c * 8;
        let t0 = (node[p] - ox) * ix, t1 = (node[p + 4] - ox) * ix, lo = t0 < t1 ? t0 : t1, hi = t0 < t1 ? t1 : t0;
        t0 = (node[p + 1] - oy) * iy; t1 = (node[p + 5] - oy) * iy;
        if (t0 > t1) { const s = t0; t0 = t1; t1 = s; }
        if (t0 > lo) lo = t0;
        if (t1 < hi) hi = t1;
        t0 = (node[p + 2] - oz) * iz; t1 = (node[p + 6] - oz) * iz;
        if (t0 > t1) { const s = t0; t0 = t1; t1 = s; }
        if (t0 > lo) lo = t0;
        if (t1 < hi) hi = t1;
        if (hi < 0 || lo > hi + 1e-5 || lo > tBest) continue;
        if (next < 0) { next = c; nd = lo; } else if (lo < nd) { far = next; fd = nd; next = c; nd = lo; } else { far = c; fd = lo; }
      }
      if (far >= 0) { stackT[sp] = far; stackD[sp++] = fd; }
    }
    while (next < 0 && sp) { sp--; if (stackD[sp] <= tBest) next = stackT[sp]; }
    if (next < 0) break;
    id = next;
  }
  if (best < 0) return false;
  const q = best * 9;
  const e1x = tri[q + 3], e1y = tri[q + 4], e1z = tri[q + 5], e2x = tri[q + 6], e2y = tri[q + 7], e2z = tri[q + 8];
  let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
  const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
  nx *= l; ny *= l; nz *= l;
  hit.back = nx * dx + ny * dy + nz * dz > 0;
  if (hit.back) { nx = -nx; ny = -ny; nz = -nz; }
  hit.t = tBest; hit.nx = nx; hit.ny = ny; hit.nz = nz; hit.mat = S.mat[best];
  return true;
}

// ================================================================== what light a point has
let G = null; // what every worker shares: the measures, the Sun's hours, the meshes
/** The Sun's share on a surface at an hour: the cosine, or nothing in shadow. The shadow maps hold, for each line of
 * sunlight (named by where it meets the ground), the highest thing in its way (mm). */
function sunOn(k, x, y, z, nx, ny, nz) {
  const s = G.suns[k], c = nx * s[0] + ny * s[1] + nz * s[2];
  if (c <= 0) return 0;
  const i = Math.floor((x - (y * s[0]) / s[1] - G.sx) / SHADE), j = Math.floor((z - (y * s[2]) / s[1] - G.sz) / SHADE);
  if (i < 0 || j < 0 || i >= G.sw || j >= G.sh) return c;
  return y * 1000 >= S.shade[k][j * G.sw + i] - s[3] ? c : 0;
}
const CH = HOURS.length + 1, SKY = CH - 1; // the Sun's hours, and the sky
const got = new Float32Array(CH);
/** The bounced light (and the sky's) falling on a surface, from the grid, as the app reads it: into got[], from
 * channel k0 on. */
function gridOn(grid, x, y, z, nx, ny, nz, k0) {
  const fx = (x + nx * OFF - G.x0) / CELL - 0.5, fz = (z + nz * OFF - G.z0) / CELL - 0.5;
  got.fill(0);
  if (fx < 0 || fz < 0 || fx >= G.w - 1 || fz >= G.h - 1) { got[SKY] = (1 + ny) / 2 + (LAND_RHO * (1 - ny)) / 2; return; }
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, hh = Math.max(0, Math.min(1, (y - LOW) / (HIGH - LOW)));
  for (let c = 0; c < 8; c++) {
    const w = (c & 1 ? u : 1 - u) * (c & 2 ? v : 1 - v) * (c & 4 ? hh : 1 - hh);
    if (w < 1e-3) continue;
    let o = ((((c >> 2) * G.h + j + ((c >> 1) & 1)) * G.w + i + (c & 1)) * CH + k0) * 4;
    for (let k = k0; k < CH; k++, o += 4) { const e = grid[o] + grid[o + 1] * nx + grid[o + 2] * ny + grid[o + 3] * nz; if (e > 0) got[k] += w * e; }
  }
}
const lit = new Float32Array(CH);
/** The light coming back along a ray, for each hour and the sky (`grid`: the bounced light so far, if any), into
 * lit[] (radiance times pi). False when the ray hit the back of a face. */
function look(grid, ox, oy, oz, dx, dy, dz, skyOnly) {
  let x, y, z, nx, ny, nz, rho;
  lit.fill(0);
  if (trace(ox, oy, oz, dx, dy, dz)) {
    if (hit.back && !S.two[hit.mat]) return false;
    x = ox + dx * hit.t; y = oy + dy * hit.t; z = oz + dz * hit.t; nx = hit.nx; ny = hit.ny; nz = hit.nz; rho = RHO[hit.mat];
  } else if (dy < 0 && oy > LAND_Y) {
    const t = (LAND_Y - oy) / dy; x = ox + dx * t; y = LAND_Y; z = oz + dz * t; nx = 0; ny = 1; nz = 0; rho = LAND_RHO;
  } else { if (dy > 0) lit[SKY] = 1; return true; }
  if (grid) gridOn(grid, x, y, z, nx, ny, nz, skyOnly ? SKY : 0); else got.fill(0);
  if (!skyOnly) for (let k = 0; k < SKY; k++) lit[k] = rho * (sunOn(k, x, y, z, nx, ny, nz) + got[k]);
  lit[SKY] = rho * got[SKY];
  return true;
}
/** Directions spread evenly over the sphere, or over a hemisphere by the cosine (about +y). */
const GA = Math.PI * (3 - Math.sqrt(5));
const spiral = (n, at) => { const a = new Float32Array(n * 3); for (let k = 0; k < n; k++) { const [r, y] = at((k + 0.5) / n); a.set([r * Math.cos(k * GA), y, r * Math.sin(k * GA)], k * 3); } return a; };
const DIRS = spiral(PROBE_RAYS, (t) => [Math.sqrt(1 - (1 - 2 * t) ** 2), 1 - 2 * t]);
const HEMI = spiral(VERT_RAYS, (t) => [Math.sqrt(t), Math.sqrt(1 - t)]), HEMIG = spiral(GROUND_RAYS, (t) => [Math.sqrt(t), Math.sqrt(1 - t)]);
/** The sky's light on a surface, bounced light included, against what an open one facing the same way gets. */
function skyOn(x, y, z, nx, ny, nz, hemi) {
  // A frame round the normal, the same for a whole wall, so that what the rays miss changes smoothly along it.
  let tx = 1, ty = 0, tz = 0;
  if (Math.abs(ny) < 0.99) { const l = 1 / Math.hypot(nx, nz); tx = -nz * l; tz = nx * l; }
  const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
  const ox = x + nx * 0.02, oy = y + ny * 0.02, oz = z + nz * 0.02, n = hemi.length / 3;
  let s = 0, back = 0;
  for (let i = 0; i < n; i++) {
    const a = hemi[i * 3], b = hemi[i * 3 + 1], c = hemi[i * 3 + 2];
    if (!look(S.grid, ox, oy, oz, a * tx + b * nx + c * bx, a * ty + b * ny + c * by, a * tz + b * nz + c * bz, true)) back++;
    s += lit[SKY];
  }
  hit.backs = back / n;
  return s / n / ((1 + ny) / 2 + (LAND_RHO * (1 - ny)) / 2);
}

// ================================================================== the workers' tasks
const TRY = [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]];
const TASKS = {
  tree({ epoch }) {
    const e = G.epochs[epoch], { node, order } = buildTree(e.raw, e.count);
    // The triangles in the tree's order, as a corner and two edges.
    const tri = new Float32Array(new SharedArrayBuffer(e.count * 36)), mat = new Uint8Array(new SharedArrayBuffer(e.count));
    for (let i = 0; i < e.count; i++) {
      const s = order[i] * 9, d = i * 9;
      for (let k = 0; k < 3; k++) { tri[d + k] = e.raw[s + k]; tri[d + 3 + k] = e.raw[s + 3 + k] - e.raw[s + k]; tri[d + 6 + k] = e.raw[s + 6 + k] - e.raw[s + k]; }
      mat[i] = e.rawMat[order[i]];
    }
    return { node, tri, mat };
  },
  /** The shadows of an hour: every triangle laid along the sunlight on to the ground, its height kept where highest. */
  shade({ epoch, k }) {
    const e = G.epochs[epoch], s = G.suns[k], map = new Int16Array(new SharedArrayBuffer(G.sw * G.sh * 2)).fill(-32000), raw = e.raw;
    const ax = s[0] / s[1], az = s[2] / s[1], at = (o, q) => [(raw[o + q] - raw[o + q + 1] * ax - G.sx) / SHADE - 0.5, (raw[o + q + 2] - raw[o + q + 1] * az - G.sz) / SHADE - 0.5];
    for (let i = 0; i < e.count; i++) {
      const o = i * 9, [xa, za] = at(o, 0), [xb, zb] = at(o, 3), [xc, zc] = at(o, 6);
      const ya = raw[o + 1] * 1000, yb = raw[o + 4] * 1000, yc = raw[o + 7] * 1000;
      const d = (xb - xa) * (zc - za) - (xc - xa) * (zb - za);
      if (Math.abs(d) < 1e-9) continue;
      const i0 = Math.max(0, Math.ceil(Math.min(xa, xb, xc))), i1 = Math.min(G.sw - 1, Math.floor(Math.max(xa, xb, xc)));
      const j0 = Math.max(0, Math.ceil(Math.min(za, zb, zc))), j1 = Math.min(G.sh - 1, Math.floor(Math.max(za, zb, zc)));
      for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) {
        const u = ((q - xa) * (zc - za) - (xc - xa) * (j - za)) / d, v = ((xb - xa) * (j - za) - (q - xa) * (zb - za)) / d;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const h = ya + (yb - ya) * u + (yc - ya) * v, c = j * G.sw + q;
        if (h > map[c]) map[c] = h;
      }
    }
    return map;
  },
  /** A few rows of the grid: at each cell and height, the light coming from all round, as its mean and its slope. */
  probes({ from, to, pass }) {
    const out = pass ? S.grid : S.first, prev = pass ? S.first : null, n = DIRS.length / 3, sum = new Float32Array(CH * 4);
    for (let r = from; r < to; r++) for (let i = 0; i < G.w; i++) {
      const level = (r / G.h) | 0, j = r % G.h, c = r * G.w + i, y = level ? HIGH : LOW;
      if (pass && !S.ok[c]) continue;
      // Inside a wall, a little to one side or the other of it: where the fewest rays meet the back of a face.
      let bestBack = Infinity;
      for (let t = pass ? S.ok[c] - 1 : 0, last = pass ? t : 4; t <= last; t++) {
        const x = G.x0 + (i + 0.5 + TRY[t][0]) * CELL, z = G.z0 + (j + 0.5 + TRY[t][1]) * CELL;
        sum.fill(0);
        let back = 0;
        for (let q = 0; q < n && back <= n * 0.12; q++) {
          const dx = DIRS[q * 3], dy = DIRS[q * 3 + 1], dz = DIRS[q * 3 + 2];
          if (!look(prev, x, y, z, dx, dy, dz, false)) { back++; continue; }
          for (let k = 0, o = 0; k < CH; k++, o += 4) { const l = lit[k]; sum[o] += l; sum[o + 1] += l * dx; sum[o + 2] += l * dy; sum[o + 3] += l * dz; }
        }
        if (back > n * 0.12 || back >= bestBack) continue;
        bestBack = back;
        S.ok[c] = t + 1;
        // The light on a surface facing n is mean + slope . n: the first two terms of the light all round, spread by the
        // cosine (hence the 2).
        for (let o = 0, p = c * CH * 4; o < CH * 4; o++) out[p + o] = (sum[o] / n) * (o % 4 ? 2 : 1);
        // Under a floor or a roof lower than the upper height (awnings aside)?
        if (!pass && !level) S.under[c] = trace(x, y, z, 0, 1, 0) && hit.t > 1 && y + hit.t < HIGH && NAMES[hit.mat] !== 'cloth' ? 1 : 0;
        if (!back) break;
      }
    }
  },
  /** A few rows of the grid by lamplight: straight from each lamp in sight, and once thrown back; as its mean and its slope,
   * like the Sun's. */
  lamps({ from, to }) {
    const K = LAMP_HOURS.length, n = 48, sum = new Float32Array(K * 4), near = [];
    /** The light of the lamps near a point: f(which lamp, its direction, how strong). */
    const lampsAt = (x, y, z, f) => {
      for (const l of near) {
        const dx = l[0] - x, dy = l[2] - y, dz = l[1] - z, d = Math.hypot(dx, dy, dz);
        if (d > LAMP_REACH || d < 0.05) continue;
        if (trace(x, y, z, dx / d, dy / d, dz / d) && hit.t < d - 0.04) continue;
        f(l, dx / d, dy / d, dz / d, 1 / Math.max(d * d, 0.12));
      }
    };
    for (let r = from; r < to; r++) for (let i = 0; i < G.w; i++) {
      const level = (r / G.h) | 0, j = r % G.h, c = r * G.w + i, y = level ? HIGH : LOW, cx = G.x0 + (i + 0.5) * CELL, cz = G.z0 + (j + 0.5) * CELL;
      near.length = 0;
      for (const l of G.lamps) if (Math.abs(l[0] - cx) < LAMP_REACH && Math.abs(l[1] - cz) < LAMP_REACH) near.push(l);
      if (!near.length) { S.ok[c] = 1; continue; }
      let bestBack = Infinity;
      for (let t = 0; t <= 4; t++) {
        const x = cx + TRY[t][0] * CELL, z = cz + TRY[t][1] * CELL;
        sum.fill(0);
        let back = 0;
        for (let q = 0; q < n && back <= n * 0.12; q++) {
          const o = (((q + 0.5) * DIRS.length) / 3 / n | 0) * 3, dx = DIRS[o], dy = DIRS[o + 1], dz = DIRS[o + 2];
          if (!trace(x, y, z, dx, dy, dz)) continue;
          if (hit.back && !S.two[hit.mat]) { back++; continue; }
          const rho = RHO[hit.mat], nx = hit.nx, ny = hit.ny, nz = hit.nz, px = x + dx * hit.t + nx * 0.03, py = y + dy * hit.t + ny * 0.03, pz = z + dz * hit.t + nz * 0.03;
          lampsAt(px, py, pz, (l, lx, ly, lz, e) => {
            const v = (rho * e * Math.max(0, nx * lx + ny * ly + nz * lz)) / n;
            if (v > 0) for (let k = 0; k < K; k++) if (LAMP_HOURS[k] >= l[3] && LAMP_HOURS[k] < l[4]) { const p = k * 4; sum[p] += v; sum[p + 1] += 2 * v * dx; sum[p + 2] += 2 * v * dy; sum[p + 3] += 2 * v * dz; }
          });
        }
        if (back > n * 0.12 || back >= bestBack) continue;
        bestBack = back;
        // Straight from the lamps: what a surface gets of a light from one side, as a mean and a slope.
        lampsAt(x, y, z, (l, lx, ly, lz, e) => { for (let k = 0; k < K; k++) if (LAMP_HOURS[k] >= l[3] && LAMP_HOURS[k] < l[4]) { const p = k * 4; sum[p] += e / 4; sum[p + 1] += (e / 2) * lx; sum[p + 2] += (e / 2) * ly; sum[p + 3] += (e / 2) * lz; } });
        S.ok[c] = 1;
        S.lamplight.set(sum, c * K * 4);
        if (!level) S.under[c] = trace(x, y, z, 0, 1, 0) && hit.t > 1 && y + hit.t < HIGH && NAMES[hit.mat] !== 'cloth' ? 1 : 0;
        if (!back) break;
      }
    }
  },
  /** A few rows of the ground's map: the sky's light on the ground there. */
  ground({ from, to }) {
    for (let j = from; j < to; j++) for (let i = 0; i < G.fw; i++) {
      const c = j * G.fw + i;
      if (S.wall[c]) continue;
      const v = skyOn(G.x0 + (i + 0.5) * FINE, S.height[c] / 1000, G.z0 + (j + 0.5) * FINE, 0, 1, 0, HEMIG);
      if (hit.backs > 0.2) S.wall[c] = 1; else S.sky[c] = v;
    }
  },
  /** One mesh, vertex by vertex. A wall's top corners are right under the eaves: the light there says little about the
   * wall below. So points are taken all over each triangle, and the corners get the values that fit them best. */
  mesh({ id }) {
    const m = G.meshes[id], ox = m.o ? m.o[0] : 0, oz = m.o ? -m.o[1] : 0, bin = G.bins[m.set];
    const p = new Int16Array(bin, m.pos, m.n * 3), nr = new Int8Array(bin, m.nrm, m.n * 4), ix = new Uint16Array(bin, m.idx, m.ni);
    // Corners at the same place facing the same way are one.
    const own = new Int32Array(m.n), size = 1 << Math.ceil(Math.log2(m.n * 2)), table = new Int32Array(size).fill(-1);
    let V = 0;
    for (let i = 0; i < m.n; i++) {
      const a = p[i * 3], b = p[i * 3 + 1], c = p[i * 3 + 2], d = nr[i * 4], e = nr[i * 4 + 1], f = nr[i * 4 + 2];
      let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791) ^ Math.imul(d * 65537 + e * 257 + f, 2654435761)) & (size - 1);
      for (; ; h = (h + 1) & (size - 1)) {
        const q = table[h];
        if (q < 0) { table[h] = i; own[i] = V++; break; }
        if (p[q * 3] === a && p[q * 3 + 1] === b && p[q * 3 + 2] === c && nr[q * 4] === d && nr[q * 4 + 1] === e && nr[q * 4 + 2] === f) { own[i] = own[q]; break; }
      }
    }
    const ids = [], w = [], val = [];
    for (let t = 0; t < m.ni; t += 3) {
      const I = [ix[t], ix[t + 1], ix[t + 2]];
      const P = I.map((i) => [p[i * 3] / 100 + ox, p[i * 3 + 1] / 100, p[i * 3 + 2] / 100 + oz]), N = I.map((i) => [nr[i * 4], nr[i * 4 + 1], nr[i * 4 + 2]]);
      const U = P[1].map((q, k) => q - P[0][k]), W = P[2].map((q, k) => q - P[0][k]);
      const A = Math.hypot(U[1] * W[2] - U[2] * W[1], U[2] * W[0] - U[0] * W[2], U[0] * W[1] - U[1] * W[0]) / 2;
      const k = Math.max(1, Math.min(24, Math.ceil(A / 0.6)));
      for (let q = 0; q < k; q++) {
        // Points spread evenly over the triangle (the R2 sequence, folded).
        let a = (0.5 + 0.7548776662 * (q + 1)) % 1, b = (0.5 + 0.5698402909 * (q + 1)) % 1;
        if (k === 1) a = b = 1 / 3; else if (a + b > 1) { a = 1 - a; b = 1 - b; }
        const c = 1 - a - b, n = [0, 1, 2].map((x) => c * N[0][x] + a * N[1][x] + b * N[2][x]), l = 1 / (Math.hypot(...n) || 1);
        const s = skyOn(P[0][0] + a * U[0] + b * W[0], P[0][1] + a * U[1] + b * W[1], P[0][2] + a * U[2] + b * W[2], n[0] * l, n[1] * l, n[2] * l, HEMI);
        ids.push(own[I[0]], own[I[1]], own[I[2]]); w.push(c, a, b);
        // As its square root, as it is stored: closer to how it changes up a wall, and finer in the dark.
        val.push(Math.sqrt(Math.min(1, s)));
      }
    }
    // Fitted: from each corner's mean, a few rounds of steps towards the values that leave the least difference.
    const v = new Float64Array(V), wt = new Float64Array(V), g = new Float64Array(V), n = val.length;
    for (let s = 0; s < n * 3; s++) { v[ids[s]] += w[s] * val[(s / 3) | 0]; wt[ids[s]] += w[s]; }
    for (let i = 0; i < V; i++) v[i] = wt[i] ? v[i] / wt[i] : 0;
    const mean = v.slice();
    for (let it = 0; it < 24; it++) {
      g.fill(0);
      for (let s = 0; s < n; s++) {
        const a = s * 3, d = val[s] - (w[a] * v[ids[a]] + w[a + 1] * v[ids[a + 1]] + w[a + 2] * v[ids[a + 2]]);
        g[ids[a]] += w[a] * d; g[ids[a + 1]] += w[a + 1] * d; g[ids[a + 2]] += w[a + 2] * d;
      }
      for (let i = 0; i < V; i++) if (wt[i]) v[i] += 0.9 * (g[i] / wt[i] + 0.08 * (mean[i] - v[i]));
    }
    return Uint8Array.from(own, (i) => Math.max(0, Math.min(127, Math.round(v[i] * 127))));
  },
};

if (!isMainThread) {
  G = workerData;
  const two = Uint8Array.from(NAMES, (n) => (['jar', 'water', 'cloth', 'tree'].includes(n) ? 1 : 0));
  parentPort.on('message', ({ job, scene, ...args }) => {
    if (scene) S = { ...scene, ni: new Int32Array(scene.node.buffer), two };
    else parentPort.postMessage(TASKS[job](args));
  });
}

// ================================================================== the whole
/** The grid's cells inside walls take the mean of their neighbours'; the upper height under a low roof, the lower's. */
function fillGrid(grid, ok, under, w, h, N = CH * 4) {
  const n = w * h;
  for (let c = 0; c < n; c++) if (under[c] && ok[c]) grid.copyWithin((n + c) * N, c * N, (c + 1) * N);
  const has = Uint8Array.from(ok, (v, c) => (v || (c >= n && under[c - n]) ? 1 : 0));
  for (let round = 0; round < 3; round++) {
    const add = [];
    for (let l = 0; l < 2; l++) for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
      const c = l * n + j * w + i;
      if (has[c]) continue;
      const near = [c - 1, c + 1, c - w, c + w, c - w - 1, c - w + 1, c + w - 1, c + w + 1].filter((q) => has[q]);
      if (!near.length) continue;
      for (let k = 0; k < N; k++) { let s = 0; for (const q of near) s += grid[q * N + k]; grid[c * N + k] = s / near.length; }
      add.push(c);
    }
    for (const c of add) has[c] = 1;
  }
}
/** Each cell takes up to half of its light from those of its four neighbours that have about as much: the rays' noise goes, the
 * walls between rooms and streets stay. */
function smooth(grid, w, h) {
  const N = CH * 4, was = grid.slice();
  for (let l = 0; l < 2; l++) for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const c = ((l * h + j) * w + i) * N;
    for (let k = 0; k < N; k += 4) {
      const a = was[c + k];
      let n = 0, s0 = 0, s1 = 0, s2 = 0, s3 = 0;
      for (const d of [-N, N, -w * N, w * N]) { const q = c + d + k, b = was[q]; if (b > a * 2 + 0.004 || a > b * 2 + 0.004) continue; n++; s0 += b; s1 += was[q + 1]; s2 += was[q + 2]; s3 += was[q + 3]; }
      if (!n) continue;
      const f = n * 0.125; // half, when all four are alike
      grid[c + k] += (s0 / n - a) * f; grid[c + k + 1] += (s1 / n - was[c + k + 1]) * f; grid[c + k + 2] += (s2 / n - was[c + k + 2]) * f; grid[c + k + 3] += (s3 / n - was[c + k + 3]) * f;
    }
  }
}
/** The ground's map under the walls: the darker side's, so that no light leaks into a room along its walls' feet. */
function fillGround(sky, wall, w, h) {
  const left = wall.slice();
  for (let round = 0; round < 4; round++) {
    const add = [];
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
      const c = j * w + i;
      if (!left[c]) continue;
      let s = Infinity;
      for (const q of [c - 1, c + 1, c - w, c + w, c - w - 1, c - w + 1, c + w - 1, c + w + 1]) if (!left[q] && sky[q] < s) s = sky[q];
      if (s < Infinity) add.push(c, s);
    }
    for (let i = 0; i < add.length; i += 2) { sky[add[i]] = add[i + 1]; left[add[i]] = 0; }
  }
}

/** The meshes the light is worked out for, as a short print of their files: the light goes to their vertices by order
 * alone, so any change to them needs it worked out again. */
function meshesNow() {
  const C = JSON.parse(readFileSync(join(DIR, 'city.json'))), h = createHash('sha256');
  for (const f of ['crossroads.bin', 'city.bin', C.inside.bin]) h.update(gunzipSync(readFileSync(join(DIR, f))));
  return h.digest('hex').slice(0, 16);
}

if (isMainThread && process.argv.includes('--check')) {
  const info = JSON.parse(readFileSync(join(DIR, 'light.json'))), X = JSON.parse(readFileSync(join(DIR, 'crossroads.json'))), C = JSON.parse(readFileSync(join(DIR, 'city.json')));
  const bad = [], ground = new Set(info.ground), files = new Set(readdirSync(DIR));
  if (info.from !== meshesNow()) bad.push('the meshes have changed since the light was worked out');
  const want = (l) => l.reduce((s, m) => s + (ground.has(m.mat) ? 0 : m.n * (m.layer === 'both' ? 2 : 1)), 0);
  for (const [f, l] of [['light.bin', [...X.meshes, ...C.meshes]], ['light-in.bin', C.inside.meshes]]) {
    const n = gunzipSync(readFileSync(join(DIR, f))).length;
    if (n !== want(l)) bad.push(`${f} holds ${n} vertices' light, the meshes have ${want(l)}`);
  }
  if (JSON.stringify(info.lamps?.at) !== JSON.stringify(lampsOf(X, C))) bad.push('the lamps are not where the shops are now (--lamps)');
  for (const f of info.lamps?.files ?? []) if (!files.has(f)) bad.push(`${f} is missing`);
  for (const e of EPOCHS) for (const f of [`sky-${e}.jpg`, ...info.hours.map((h) => `sun-${e}-${String(h).padStart(2, '0')}.jpg`)]) if (!files.has(f)) bad.push(`${f} is missing`);
  for (const [d, l] of Object.entries(info.dates ?? {})) {
    if (l.from !== info.from) bad.push(`${d}'s light is of other meshes (--date=${d})`);
    for (const e of EPOCHS) for (const h of l.hours) { const f = `sun-${e}-${d}-${String(Math.round(h * 100)).padStart(4, '0')}.jpg`; if (!files.has(f)) bad.push(`${f} is missing`); }
  }
  if (Object.keys(info.dates ?? {}).length !== 4) bad.push('not all of the four other dates have their light (--date)');
  if (bad.length) { console.error(`the town's light: ${bad.join('; ')}. Run node scripts/data/city3d/light.mjs`); process.exit(1); }
  console.log("the town's light: ok");
} else if (isMainThread) {
  const { default: sharp } = await import('sharp');
  const { Observer, Equator, Horizon, Body, MakeTime } = await import('astronomy-engine');
  const t0 = Date.now(), say = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)} s  ${s}`);
  const bin = (f) => { let b = readFileSync(join(DIR, f)); if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b); const s = new SharedArrayBuffer(b.length); new Uint8Array(s).set(b); return s; };
  const X = JSON.parse(readFileSync(join(DIR, 'crossroads.json'))), C = JSON.parse(readFileSync(join(DIR, 'city.json')));
  const bins = [bin('crossroads.bin'), bin('city.bin'), bin(C.inside.bin)];
  const meshes = [[X.meshes, 0], [C.meshes, 1], [C.inside.meshes, 2]].flatMap(([l, set]) => l.map((m) => ({ ...m, set })));

  // ---- the triangles of each epoch
  const epochs = {}, only = process.argv.includes('--lamps');
  for (const e of only ? ['then'] : EPOCHS) {
    const mine = meshes.filter((m) => (m.layer === e || m.layer === 'both') && m.mat !== 'plinth');
    const count = mine.reduce((s, m) => s + m.ni / 3, 0);
    const raw = new Float32Array(new SharedArrayBuffer(count * 36)), rawMat = new Uint8Array(new SharedArrayBuffer(count));
    let o = 0;
    for (const m of mine) {
      if (!(m.mat in ALBEDO)) throw new Error(`no albedo for ${m.mat}`);
      const p = new Int16Array(bins[m.set], m.pos, m.n * 3), ix = new Uint16Array(bins[m.set], m.idx, m.ni), ox = m.o ? m.o[0] : 0, oz = m.o ? -m.o[1] : 0;
      rawMat.fill(NAMES.indexOf(m.mat), o / 3, o / 3 + m.ni / 3);
      for (let i = 0; i < m.ni; i++) { const v = ix[i] * 3; raw[o * 3] = p[v] / 100 + ox; raw[o * 3 + 1] = p[v + 1] / 100; raw[o * 3 + 2] = p[v + 2] / 100 + oz; o++; }
    }
    epochs[e] = { raw, rawMat, count };
  }
  say(Object.keys(epochs).map((e) => `${e} ${epochs[e].count} triangles`).join(', '));

  // ---- the Sun's hours (the direction to it: x east, y up, z south; and the shadows' slack, mm)
  const obs = new Observer(LAT, LON, 0), d0 = new Date(Date.UTC(2000, DAY[1] - 1, DAY[2]));
  d0.setUTCFullYear(DAY[0]);
  const suns = HOURS.map((h) => {
    const t = MakeTime(new Date(d0.getTime() + (h - LON / 15) * 3600000)), eq = Equator(Body.Sun, t, obs, true, true), hz = Horizon(t, obs, eq.ra, eq.dec, 'normal');
    const a = (hz.altitude * Math.PI) / 180, z = (hz.azimuth * Math.PI) / 180;
    return [Math.sin(z) * Math.cos(a), Math.sin(a), -Math.cos(z) * Math.cos(a), 100 + 1000 * SHADE * Math.tan(a)];
  });
  const [bx0, by0, bx1, by1] = C.bounds, M = 8, F = CELL / FINE;
  const x0 = Math.floor(bx0 - M), z0 = Math.floor(-by1 - M), w = Math.ceil(bx1 + M - x0), h = Math.ceil(-by0 + M - z0), fw = w * F, fh = h * F;
  G = { epochs, suns, bins, meshes, lamps: lampsOf(X, C), x0, z0, w, h, fw, fh, sx: x0 - 40, sz: z0 - 40, sw: Math.ceil((w + 80) / SHADE), sh: Math.ceil((h + 80) / SHADE) };

  // ---- the workers: jobs handed out one at a time
  const pool = Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => new Worker(fileURLToPath(import.meta.url), { workerData: G, argv: process.argv.slice(2) }));
  const run = (jobs) => new Promise((done, bad) => {
    const out = new Array(jobs.length);
    let next = 0, left = jobs.length;
    for (const wk of pool) {
      let at = -1;
      const go = () => { if (next < jobs.length) { at = next++; wk.postMessage(jobs[at]); } };
      wk.removeAllListeners('message'); wk.removeAllListeners('error');
      wk.on('error', bad);
      wk.on('message', (m) => { out[at] = m; if (!--left) done(out); else go(); });
      go();
    }
  });
  const trees = await run(Object.keys(epochs).map((epoch) => ({ job: 'tree', epoch })));
  say('trees built');
  const float = (n) => new Float32Array(new SharedArrayBuffer(n * 4)), bytes = (n) => new Uint8Array(new SharedArrayBuffer(n));
  const sizes = {}, write = (f, b) => { writeFileSync(join(DIR, f), b); sizes[f] = b.length; };
  const rows = (n, step, f) => Array.from({ length: Math.ceil(n / step) }, (_, i) => f(i * step, Math.min(n, (i + 1) * step)));
  /** A picture of the grid's light (three tiles, one under the other): low and high, the light's mean (red: its square
   * root, 0 to `max`), its slope east (green) and south (blue), as a share of twice the mean, from -1 to 1; then the
   * slope up, low (red) and high (green). Where there is hardly any light its direction is left out (FAINT): it would be
   * noise, and most of the picture's bytes. `of`: the four numbers of a cell. */
  const picture = (of) => {
    const n = w * h, px = Buffer.alloc(n * 3 * 3, 128), share = (s, a) => Math.max(0, Math.min(255, Math.round(127.5 + (127.5 * s) / (2 * a + FAINT))));
    for (let c = 0; c < n; c++) for (const l of [0, 1]) {
      const [a, east, up, south] = of(l * n + c), q = (l * n + c) * 3;
      px[q] = Math.round(Math.sqrt(Math.max(0, Math.min(1, a / MAX))) * 255);
      px[q + 1] = share(east, a); px[q + 2] = share(south, a);
      px[(2 * n + c) * 3 + l] = share(up, a);
    }
    return sharp(px, { raw: { width: w, height: h * 3, channels: 3 } }).jpeg({ quality: 72, chromaSubsampling: '4:4:4', mozjpeg: true }).toBuffer();
  };
  /** The lamps' pictures: scaled into the Sun's range, which the app undoes. */
  const byLamplight = async (tree) => {
    const K = LAMP_HOURS.length, n = w * h, lamplight = float(n * 2 * K * 4), ok = bytes(n * 2), under = bytes(n), files = LAMP_HOURS.map((t) => `lamps-${String(Math.floor(t)).padStart(2, '0')}.jpg`), s = MAX / LAMP_MAX;
    for (const wk of pool) wk.postMessage({ scene: { ...tree, lamplight, ok, under } });
    await run(rows(h * 2, 4, (from, to) => ({ job: 'lamps', from, to })));
    fillGrid(lamplight, ok, under, w, h, K * 4);
    for (const [k, f] of files.entries()) write(f, await picture((c) => { const o = (c * K + k) * 4; return [lamplight[o] * s, lamplight[o + 1] * s, lamplight[o + 2] * s, lamplight[o + 3] * s]; }));
    say(`lamplight: ${G.lamps.length} lamps, ${files.map((f) => `${f} ${Math.round(sizes[f] / 1024)} KB`).join(', ')}`);
    return { hours: LAMP_HOURS, files, times: LAMP_MAX / MAX, at: G.lamps };
  };
  if (only) {
    const info = JSON.parse(readFileSync(join(DIR, 'light.json')));
    info.lamps = await byLamplight(trees[0]);
    write('light.json', Buffer.from(JSON.stringify(info)));
    for (const wk of pool) wk.terminate();
    process.exit(0);
  }
  // (On the other dates only the Sun's own light changes.)
  const was = OTHER || readdirSync(DIR).includes('light.json') ? JSON.parse(readFileSync(join(DIR, 'light.json'))) : {};
  if (OTHER && was.from !== meshesNow()) throw new Error('first the whole: the meshes have changed since');
  const shades = await run(EPOCHS.flatMap((epoch) => HOURS.map((_, k) => ({ job: 'shade', epoch, k }))));
  say('shadows laid');

  const ground = new Set(GROUND), verts = {};
  const old = readdirSync(DIR).filter((f) => (OTHER ? f.startsWith('sun-') && f.includes(`-${DATE}-`) : /^(light|sky-|sun-\w+-\d\d\.|lamps-)/.test(f)));
  const cells = w * h * 2, first = float(cells * CH * 4), grid = float(cells * CH * 4);
  for (const [ei, epoch] of EPOCHS.entries()) {
    // ---- the ground's height, and where walls stand (a cell a wall touches is left to its darker side)
    const height = new Int16Array(new SharedArrayBuffer(fw * fh * 2)).fill(LAND_Y * 1000), wall = bytes(fw * fh), sky = float(fw * fh);
    const { raw, rawMat, count } = epochs[epoch];
    const kind = Uint8Array.from(NAMES, (n) => (['plaster-out', 'plaster-in', 'ashlar', 'ruin'].includes(n) ? 2 : ground.has(n) && n !== 'kerb' ? 1 : 0));
    for (let i = 0; i < count; i++) {
      const what = kind[rawMat[i]], o = i * 9;
      if (!what) continue;
      const X_ = [0, 3, 6].map((q) => (raw[o + q] - x0) / FINE - 0.5), Z_ = [0, 3, 6].map((q) => (raw[o + q + 2] - z0) / FINE - 0.5), Y = [raw[o + 1], raw[o + 4], raw[o + 7]];
      if (what === 1 && Math.max(...Y) < 4) {
        const d = (X_[1] - X_[0]) * (Z_[2] - Z_[0]) - (X_[2] - X_[0]) * (Z_[1] - Z_[0]);
        if (Math.abs(d) < 1e-9) continue;
        for (let j = Math.max(0, Math.ceil(Math.min(...Z_))); j <= Math.min(fh - 1, Math.floor(Math.max(...Z_))); j++) for (let q = Math.max(0, Math.ceil(Math.min(...X_))); q <= Math.min(fw - 1, Math.floor(Math.max(...X_))); q++) {
          const u = ((q - X_[0]) * (Z_[2] - Z_[0]) - (X_[2] - X_[0]) * (j - Z_[0])) / d, v = ((X_[1] - X_[0]) * (j - Z_[0]) - (q - X_[0]) * (Z_[1] - Z_[0])) / d;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const y = (Y[0] + (Y[1] - Y[0]) * u + (Y[2] - Y[0]) * v) * 1000, c = j * fw + q;
          if (y > height[c]) height[c] = y;
        }
      } else if (what === 2 && Math.min(...Y) < 1.1 && Math.max(...Y) > 1.1) {
        // Where the wall's face crosses 1.1 m above the street: the cells along it.
        const cut = [];
        for (let k = 0; k < 3; k++) { const l = (k + 1) % 3; if ((Y[k] < 1.1) !== (Y[l] < 1.1)) { const t = (1.1 - Y[k]) / (Y[l] - Y[k]); cut.push([X_[k] + (X_[l] - X_[k]) * t, Z_[k] + (Z_[l] - Z_[k]) * t]); } }
        if (cut.length < 2) continue;
        const n = Math.ceil(Math.hypot(cut[1][0] - cut[0][0], cut[1][1] - cut[0][1]) * 3) + 1;
        for (let s = 0; s <= n; s++) { const q = Math.round(cut[0][0] + ((cut[1][0] - cut[0][0]) * s) / n), j = Math.round(cut[0][1] + ((cut[1][1] - cut[0][1]) * s) / n); if (q >= 0 && j >= 0 && q < fw && j < fh) wall[j * fw + q] = 1; }
      }
    }
    first.fill(0); grid.fill(0);
    const ok = bytes(cells), under = bytes(w * h);
    const scene = { ...trees[ei], shade: shades.slice(ei * HOURS.length, (ei + 1) * HOURS.length), first, grid, ok, under, height, wall, sky };
    for (const wk of pool) wk.postMessage({ scene });

    // ---- the grid, twice: the Sun's light thrown back once, then what of that is thrown back again
    for (const pass of [0, 1]) {
      await run(rows(h * 2, 4, (from, to) => ({ job: 'probes', from, to, pass })));
      fillGrid(pass ? grid : first, ok, under, w, h);
      say(`${epoch}: bounced light, pass ${pass + 1}`);
    }

    if (OTHER) {
      smooth(grid, w, h);
      for (const [k, hour] of HOURS.entries()) write(SEASONS.sunFile(epoch, DATE, hour), await picture((c) => { const o = (c * CH + k) * 4; return [grid[o], grid[o + 1], grid[o + 2], grid[o + 3]]; }));
      say(`${epoch}: the hours' pictures`);
      continue;
    }

    // ---- the ground's map
    await run(rows(fh, 8, (from, to) => ({ job: 'ground', from, to })));
    fillGround(sky, wall, fw, fh);
    write(`sky-${epoch}.jpg`, await sharp(Buffer.from(Uint8Array.from(sky, (v) => Math.round(Math.sqrt(Math.max(0, Math.min(1, v))) * 255))), { raw: { width: fw, height: fh, channels: 1 } }).toColourspace('b-w').jpeg({ quality: 78, mozjpeg: true }).toBuffer());
    say(`${epoch}: the ground's map`);

    // ---- the vertices, the largest meshes first
    const jobs = meshes.map((m, id) => ({ m, id })).filter(({ m }) => !ground.has(m.mat) && (m.layer === epoch || m.layer === 'both')).sort((a, b) => b.m.ni - a.m.ni);
    const res = await run(jobs.map(({ id }) => ({ job: 'mesh', id })));
    jobs.forEach(({ id }, i) => { (verts[id] ??= {})[epoch] = res[i]; });
    say(`${epoch}: ${jobs.length} meshes' vertices`);

    // ---- the hours' pictures
    smooth(grid, w, h);
    for (const [k, hour] of HOURS.entries()) write(`sun-${epoch}-${String(hour).padStart(2, '0')}.jpg`, await picture((c) => { const o = (c * CH + k) * 4; return [grid[o], grid[o + 1], grid[o + 2], grid[o + 3]]; }));
    say(`${epoch}: the hours' pictures`);
  }
  if (OTHER) {
    for (const wk of pool) wk.terminate();
    write('light.json', Buffer.from(JSON.stringify({ ...was, dates: { ...was.dates, [DATE]: { from: was.from, hours: HOURS } } })));
    for (const f of old) if (!(f in sizes)) unlinkSync(join(DIR, f));
    say(`${DATE}: ${Object.keys(sizes).length - 1} pictures, ${(Object.entries(sizes).reduce((s, [f, n]) => s + (f.endsWith('.jpg') ? n : 0), 0) / 1e6).toFixed(1)} MB`);
    process.exit(0);
  }
  const lamps = await byLamplight(trees[EPOCHS.indexOf('then')]);
  for (const wk of pool) wk.terminate();

  // ---- the vertices' file: mesh after mesh in the index's order, AD 79's bytes then today's; each byte as its
  // difference from the one four before (the corners of a face come in fours), which packs smaller.
  const pack = (sets) => {
    const all = meshes.flatMap((m, id) => (sets.includes(m.set) && verts[id] ? EPOCHS.flatMap((e) => (verts[id][e] ? [verts[id][e]] : [])) : []));
    const out = new Uint8Array(all.reduce((s, a) => s + a.length, 0));
    let o = 0;
    for (const a of all) { for (let i = 0; i < a.length; i++) out[o + i] = (a[i] - (i > 3 ? a[i - 4] : 0)) & 255; o += a.length; }
    return gzipSync(out, { level: 9 });
  };
  write('light.bin', pack([0, 1]));
  write('light-in.bin', pack([2]));
  write('light.json', Buffer.from(JSON.stringify({ about: 'The light worked out ahead of time by scripts/data/city3d/light.mjs from the meshes beside it (ODbL, as they are).', from: meshesNow(), at: [x0, z0], size: [w, h], cell: CELL, heights: [LOW, HIGH], off: OFF, max: MAX, faint: FAINT, hours: HOURS, ground: GROUND, lamps, ...(was.dates ? { dates: was.dates } : {}) })));
  for (const f of old) if (!(f in sizes)) unlinkSync(join(DIR, f));
  const kb = (f) => Math.round(sizes[f] / 1024), of = (e) => Object.keys(sizes).filter((f) => f.startsWith(`sun-${e}`)).map(kb);
  say(`written: ${Object.keys(sizes).filter((f) => !f.startsWith('sun-')).map((f) => `${f} ${kb(f)} KB`).join(', ')}; the hours, ${EPOCHS.map((e) => `${e} ${of(e).join(' ')} KB`).join(', ')}`);
}
