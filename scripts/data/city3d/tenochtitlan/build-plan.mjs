#!/usr/bin/env node
// Tenochtitlan in 3D, step 1 (Phase 7, docs/pompeii-3d-plan.md): the ground plan. In 1519 the island in its lake: the causeways, the
// main streets and canals, the squares, the plots between them, the great temples as plain steps. Today: what has been dug out, the
// houses round it, a few landmarks as plain blocks; the rest of Mexico City is a picture on the ground (land.mjs).
//   node scripts/data/city3d/tenochtitlan/build-plan.mjs     (after extract.mjs and relief.mjs; some seconds; needs Node 24)
// Writes public/data/city3d/tenochtitlan/city.json and city-<mark>.bin, in the shape of the other towns' files (Town in
// src/city3d/viewer.ts): the meshes, then from byte `light` on the sky's light on every vertex.
// Two works lie in these files side by side, each in its own layer: 1519 ('then') is made from Hanns J. Prem's plans, CC BY-SA 3.0
// (prem.ts), and so is under that licence itself; today ('now') from OpenStreetMap, ODbL 1.0.
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { Meshes, box, floor, pack, quad, rim, wall } from '../mesh.mjs';
import { bufferLine, diff, hash, inRing, inter, ringArea, segDist } from '../geom.mjs';
import { AQUEDUCT, CANALS, CAUSEWAYS, DIKE, ISLAND, ISLETS, PENINSULA, PRECINCT, SHORE, STREETS, TLATELOLCO } from './prem.ts';
import { LAKE, setValley, tenochtitlan } from '../../../../src/city3d/site-tenochtitlan.ts';
import { Homes } from './homes.mjs';
import { AREAS, KINDS, NOTE, PLACES, WAYS } from './texts.mjs';

const DIR = 'scripts/data/city3d/tenochtitlan', OUT = 'public/data/city3d/tenochtitlan', O = JSON.parse(readFileSync(`${DIR}/osm-tenochtitlan.json`, 'utf8')), RELIEF = JSON.parse(readFileSync(`${DIR}/relief.json`, 'utf8'));
const VALLEY = { relief: RELIEF, shore: SHORE, peninsula: PENINSULA, springs: ISLETS.find((i) => i.id === 'lake-isle').ring, island: ISLAND };
setValley(VALLEY);
const land = tenochtitlan('then'), DUG = 1, LIKE = 2, GUESS = 3, KNOWN = 0; // how sure we are (mesh.mjs)
const shut = (r) => (Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) < 1e-6 ? r : [...r, r[0]]), r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100, round = (r) => r.map((p) => p.map(r1));
const mid = (r) => { let x = 0, y = 0, a = 0; for (let i = 1; i < r.length; i++) { const k = r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1]; a += k; x += (r[i - 1][0] + r[i][0]) * k; y += (r[i - 1][1] + r[i][1]) * k; } return a ? [x / (3 * a), y / (3 * a)] : r[0]; };
const toLine = (p, l) => { let d = Infinity; for (let i = 1; i < l.length; i++) d = Math.min(d, segDist(p, l[i - 1], l[i]).d); return d; }, sum = (mp) => mp.reduce((s, p) => s + Math.abs(ringArea(p[0])) - p.slice(1).reduce((t, h) => t + Math.abs(ringArea(h)), 0), 0);
const way = (id) => CAUSEWAYS.find((c) => c.id === id).line;

/** The city's own grid: turned 7.5° clockwise, as its temples are and as many of today's streets in the centre still run. a: along it to
 * the east, b: to the north. */
const TURN = (7.5 * Math.PI) / 180, E = [Math.cos(TURN), -Math.sin(TURN)], N = [Math.sin(TURN), Math.cos(TURN)];
const at = (a, b) => [a * E[0] + b * N[0], a * E[1] + b * N[1]], back = ([x, y]) => [x * E[0] + y * E[1], x * N[0] + y * N[1]], rect = (a0, b0, a1, b1) => [[at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1), at(a0, b0)]];

const TILE = 400, M = new Meshes({ x0: -3000, y0: -3000, w: TILE, h: TILE }), BED = LAKE - 1.3;
const e = (p, sure, face = 2, more = 0) => [Math.floor(hash(p[0], p[1], 5) * 255), face, sure, more];
/** A piece of ground with upright sides: its top at h, its sides down to `to`. */
function pad(mp, h, mat, layer, sure, { to = BED, uv, side = mat, more = 0, c = mid(mp[0][0]) } = {}) {
  const top = e(c, sure, 2, more), edge = e(c, sure, 0, side === 'stucco' ? 0 : more), [x0, y0, x1, y1] = boxOf(mp);
  if (Math.max(x1 - x0, y1 - y0) < 240) { M.at(...c); floor(M, mp, h, mat, layer, top, uv); rim(M, mp, to, h, side, layer, edge); return; }
  // (A mesh reaches 327 m from its tile's middle and no further: a large one in pieces.)
  for (let x = Math.floor(x0 / 200) * 200; x < x1; x += 200) for (let y = Math.floor(y0 / 200) * 200; y < y1; y += 200) { const q = inter(mp, [[[x, y], [x + 200, y], [x + 200, y + 200], [x, y + 200], [x, y]]]); if (q.length) { M.at(x + 100, y + 100); floor(M, q, h, mat, layer, top, uv); } }
  for (const poly of mp) poly.forEach((ring, r) => { const turn = (ringArea(ring) > 0) === !r ? 1 : -1; for (let i = 1; i < ring.length; i++) { const [a, b] = [ring[i - 1], ring[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.ceil(L / 120), n = [((b[1] - a[1]) / L) * turn, ((a[0] - b[0]) / L) * turn, 0], p = (t) => [a[0] + ((b[0] - a[0]) * t) / k, a[1] + ((b[1] - a[1]) * t) / k]; for (let t = 0; t < k; t++) { const [u, v] = [p(t), p(t + 1)]; M.at((u[0] + v[0]) / 2, (u[1] + v[1]) / 2); quad(M, side, layer, [[...u, to], [...v, to], [...v, h], [...u, h]], n, [[0, to], [L / k, to], [L / k, h], [0, h]], edge); } } });
}
/** A road or a wall along a line, `half` to each side, its corners mitred; cut short where `gaps` ([from, to] in metres along it) are. */
function strip(l, half, h, to, mat, side, sure, { off = 0, gaps = [], layer = 'then', more = 0 } = {}) {
  const P = []; let run = 0;
  // A point wherever it bends or is cut, and every 120 m.
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), cuts = new Set([0, ...Array.from({ length: Math.floor(L / 120) }, (_, k) => (k + 1) * 120)]);
    for (const g of gaps) for (const t of g) if (t > run && t < run + L) cuts.add(t - run);
    for (const t of [...cuts].sort((p, q) => p - q)) if (L - t > 0.01 || i === l.length - 1) P.push({ p: [a[0] + ((b[0] - a[0]) * t) / L, a[1] + ((b[1] - a[1]) * t) / L], s: run + t });
    run += L;
  }
  P.push({ p: l.at(-1), s: run });
  const dir = P.slice(1).map((q, i) => { const d = [q.p[0] - P[i].p[0], q.p[1] - P[i].p[1]], L = Math.hypot(...d) || 1; return [d[0] / L, d[1] / L]; });
  const across = P.map((_, i) => { const a = dir[Math.max(0, i - 1)], b = dir[Math.min(dir.length - 1, i)], n = [-(a[1] + b[1]), a[0] + b[0]], L = Math.hypot(...n) || 1, k = Math.min(1.6, 1 / Math.max(0.3, (n[0] * -b[1] + n[1] * b[0]) / L)); return [(n[0] / L) * k, (n[1] / L) * k]; });
  const edge = (i, w) => [P[i].p[0] + across[i][0] * w, P[i].p[1] + across[i][1] * w];
  for (let i = 1; i < P.length; i++) {
    const s = (P[i - 1].s + P[i].s) / 2;
    if (P[i].s - P[i - 1].s < 0.05 || gaps.some(([a, b]) => s > a && s < b)) continue;
    const [a, b, c, d] = [edge(i - 1, off - half), edge(i, off - half), edge(i, off + half), edge(i - 1, off + half)], m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], n = [-dir[i - 1][1], dir[i - 1][0]], L = P[i].s - P[i - 1].s, E2 = e([Math.round(l[0][0]), half], sure, 2, more), E0 = [E2[0], 0, sure, more];
    M.at(...m);
    quad(M, mat, layer, [[...a, h], [...b, h], [...c, h], [...d, h]], [0, 0, 1], [[-half, 0], [-half, L], [half, L], [half, 0]], E2);
    quad(M, side, layer, [[...a, to], [...b, to], [...b, h], [...a, h]], [-n[0], -n[1], 0], [[0, to], [L, to], [L, h], [0, h]], E0);
    quad(M, side, layer, [[...c, to], [...d, to], [...d, h], [...c, h]], [...n, 0], [[0, to], [L, to], [L, h], [0, h]], E0);
    for (const [k, p, q, z] of [[i - 1, d, a, -1], [i, b, c, 1]]) if (k === 0 || k === P.length - 1 || gaps.some((g) => g.some((t) => Math.abs(t - P[k].s) < 0.02))) quad(M, side, layer, [[...p, to], [...q, to], [...q, h], [...p, h]], [dir[i - 1][0] * z, dir[i - 1][1] * z, 0], [[0, to], [half * 2, to], [half * 2, h], [0, h]], E0);
  }
  return run;
}
/** Where a line crosses others, in metres along it, and which way it runs there. */
function crossings(l, others) {
  const out = []; let run = 0;
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (const { line, half } of others) for (let j = 1; j < line.length; j++) {
      const [c, d] = [line[j - 1], line[j]], r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], k = r[0] * s[1] - r[1] * s[0];
      if (Math.abs(k) / (L * Math.hypot(...s)) < 0.4) continue;
      const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / k, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) out.push({ s: run + t * L, p: [a[0] + r[0] * t, a[1] + r[1] * t], d: [r[0] / L, r[1] / L], half });
    }
    run += L;
  }
  return out.sort((p, q) => p.s - q.s).filter((q, i, l2) => !i || q.s - l2[i - 1].s > 14);
}

// ================================================================== 1519: the plan
/** Half the width of a causeway or a street (m). The one to Iztapalapa was dug through: 15 to 20 m on top; the others by rule. */
const HALF = { iztapalapa: 8, 'iztapalapa-east': 6, south: 6, coyohuacan: 5, tlacopan: 7, tepeyacac: 7, tenayuca: 4.5, azcapotzalco: 4.5, harbour: 6, mixiuhca: 2.5, 'coltonco-road': 3, 'san-juan': 5 }, ROAD = 0.35;
const WIDE = new Set(['palace', 'east', 'south', 'san-juan', 'apartado', 'tezontlalli', 'soledad', 'merced']), canals = CANALS.map((c) => ({ ...c, half: WIDE.has(c.id) ? 6 : 4.2 }));
const roads = [...CAUSEWAYS.map((c) => ({ ...c, over: true })), ...STREETS].map((r) => ({ ...r, half: HALF[r.id] ?? 4 }));
/** The squares: the precinct and Tlatelolco's as Prem has them; the plaza south of the precinct, and the two palaces beside it, where
 * the sources and the finds put them, their outlines by rule. */
const RECT = { plaza: [-190, -455, 22, -243], motecuhzoma: [36, -440, 196, -290], axayacatl: [-545, -250, -345, -48] };
const squares = { precinct: [[shut(PRECINCT)]], tlatelolco: [[shut(TLATELOLCO)]], ...Object.fromEntries(Object.entries(RECT).map(([k, r]) => [k, [rect(...r)]])) };
const island = [[shut(ISLAND)]], water = canals.map((c) => ({ id: c.id, mp: bufferLine(c.line, c.half) })), ways = roads.map((r) => ({ id: r.id, mp: bufferLine(r.line, r.half) })), taken = [...water, ...ways, ...Object.entries(squares).map(([id, mp]) => ({ id, mp }))];
function boxOf(mp) { let b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of mp) for (const [x, y] of p[0]) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; return b; }
const parts = taken.flatMap((t) => t.mp.map((p) => ({ mp: [p], box: boxOf([p]) })));
const touching = (b) => parts.filter((t) => t.box[0] < b[2] && t.box[2] > b[0] && t.box[1] < b[3] && t.box[3] > b[1]);

// The squares, and the roads over land and lake, a wooden bridge wherever a canal runs under one; the causeways open every 600 m or so.
pad(squares.plaza, ROAD + 0.05, 'sidewalk', 'then', LIKE, { side: 'stone' });
pad(squares.precinct, 0.75, 'patio', 'then', LIKE, { more: 255, side: 'stucco' });
pad(squares.tlatelolco, 0.55, 'patio', 'then', LIKE, { more: 220 });
for (const k of ['motecuhzoma', 'axayacatl']) pad(squares[k], 3.2, 'patio', 'then', LIKE, { more: 255, side: 'stucco' });
let bridges = 0;
for (const r of roads) {
  const over = crossings(r.line, canals).filter((c) => inRing(c.p, ISLAND));
  if (r.over) { let run = 0; for (let i = 1; i < r.line.length; i++) { const [a, b] = [r.line[i - 1], r.line[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = Math.ceil(run / 620) * 620; s < run + L; s += 620) { const t = (s - run) / L, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; if (s > 200 && land.height(p[0], -p[1]) < LAKE - 0.4 && !inRing(p, ISLAND)) over.push({ s, p, d: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], half: 3 }); } run += L; } }
  strip(r.line, r.half, ROAD, LAKE - 2.6, 'sidewalk', 'stone', inRing(r.line[1], ISLAND) ? LIKE : DUG, { gaps: over.map((c) => [c.s - c.half - 1, c.s + c.half + 1]) });
  for (const c of over) { M.at(...c.p); box(M, 'wood', 'then', c.p, ROAD - 0.32, r.half * 1.5, c.half * 2 + 4, 0.38, Math.atan2(c.d[1], c.d[0]) - Math.PI / 2, e(c.p, LIKE, 1)); bridges++; }
}
// The aqueduct beside the causeway: two channels on a bank of their own, one in use while the other was cleaned; and the dike.
{
  const c = way('tlacopan'), from = c.findIndex((p) => Math.hypot(p[0] - AQUEDUCT.at(-1)[0], p[1] - AQUEDUCT.at(-1)[1]) < 160), l = [...AQUEDUCT, ...c.slice(0, from < 0 ? 9 : from).toReversed()].filter((p, i, q) => !i || Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) > 30), off = -(HALF.tlacopan + 4);
  strip(l, 3.2, -0.1, LAKE - 2.6, 'sidewalk', 'stone', LIKE, { off });
  for (const d of [-1.3, 1.3]) { strip(l, 0.9, 1.6, -0.1, 'stucco', 'stucco', LIKE, { off: off + d }); if (d > 0) strip(l, 0.45, 1.63, 1.5, 'water', 'stucco', LIKE, { off: off + d }); }
  strip(DIKE, 4, -0.2, LAKE - 2.6, 'stone', 'stone', LIKE, { gaps: [2100, 4700, 7300, 9900, 12300].map((s) => [s, s + 9]) });
}

/** The plots, by rule: blocks on the city's own grid, in the middle of both towns and along the main streets houses wall to wall, further
 * out garden strips in the water, each second one with a house at its end. Lanes one way, small canals the other. */
const BA = 112, BB = 92, main = roads.filter((r) => inRing(r.line[0], ISLAND) || inRing(r.line[1], ISLAND)), centres = [[[-60, -30], 900], [[-560, 1760], 560]];
let yards = 0, gardens = 0, built = 0, green = 0, huts = 0;
/** What is left of a block (`free`) cut out for one plot. */
const layer = (free, whole) => (r, h, mat, o = {}, then = null) => { const mp = whole ? [r] : inter([r], free).filter((p) => Math.abs(ringArea(p[0])) > 24); for (const p of mp) { pad([p], h, mat, 'then', GUESS, o); then?.(whole || Math.abs(ringArea(p[0])) > Math.abs(ringArea(r[0])) - 0.5 ? null : p[0]); } return mp.length; };
const homes = new Homes(at, TURN);
/** A block of garden strips, side by side across it or along it, some with a house at one end. */
function strips(lay, [a0, b0, a1, b1], i, j, wide, houses) {
  const along = hash(i, j, 7) < 0.72, L = along ? a1 - a0 : b1 - b0, k = Math.round(L / (wide + 2.5 * hash(i, j, 8))), W = L / k;
  for (let q = 0; q < k; q++) {
    const u0 = q * W + 0.9, u1 = (q + 1) * W - 0.9, half = hash(i, j, 9) < 0.5, lo = along ? b0 : a0, hi = along ? b1 : a1, m = (lo + hi) / 2;
    for (const [v0, v1] of half ? [[lo, m - 1], [m + 1, hi]] : [[lo, hi]]) {
      const o = along ? [a0 + u0, v0] : [v0, b0 + u0], r = along ? rect(a0 + u0, v0, a0 + u1, v1) : rect(v0, b0 + u0, v1, b0 + u1), base = back(at(...o));
      const h = r2(-0.72 - 0.12 * hash(i, j, q)), home = hash(i, j, q, Math.round(v0)) < houses, id = [i, j, q, Math.round(v0)], uv = (x, y) => { const [a, b2] = back([x, y]); return along ? [a - base[0], b2 - base[1]] : [b2 - base[1], a - base[0]]; };
      gardens += lay(r, h, 'milpa', { uv }, (ring) => homes.bed(!along, (along ? a0 : b0) + u0, (along ? a0 : b0) + u1, home ? v0 + 12 : v0, v1, ring, h, id));
      if (home) { const f = along ? [a0 + u0 + 0.6, v0 + 0.8, a0 + u1 - 0.6, v0 + 12] : [v0 + 0.8, b0 + u0 + 0.6, v0 + 12, b0 + u1 - 0.6]; yards += lay(rect(...f), -0.25, 'patio', { to: -1, more: 0 }, (ring) => { huts += homes.hut(f, ring, -0.25, id); }); }
    }
  }
}
for (let i = -30; i < 30; i++) for (let j = -32; j < 34; j++) {
  const c = at((i + 0.5) * BA, (j + 0.5) * BB);
  if (!inRing(c, ISLAND) && toLine(c, [...ISLAND, ISLAND[0]]) > 75) continue;
  const busy = Math.max(...centres.map(([m, R]) => 1 - Math.hypot(c[0] - m[0], c[1] - m[1]) / R), ...main.map((r) => 0.42 - toLine(c, r.line) / 260)) + 0.3 * (hash(i, j, 3) - 0.5), town = busy > 0;
  // A small canal on the west side of every second block in town, on all sides of the gardens; lanes elsewhere.
  const wet = (k, n) => ((k % n) + n) % n === 0, [w, s] = town ? [wet(i, 2) ? 2.2 : 0, wet(j, 3) ? 1.8 : 0] : [1.6, 1.6], [x, n] = town ? [wet(i + 1, 2) ? 2.2 : 0, wet(j + 1, 3) ? 1.8 : 0] : [1.6, 1.6];
  const a0 = i * BA + w, b0 = j * BB + s, a1 = (i + 1) * BA - x, b1 = (j + 1) * BB - n, cell = [rect(a0, b0, a1, b1)], b = boxOf(cell);
  let free = inter(cell, island);
  for (const t of touching(b)) if (free.length) free = diff(free, t.mp);
  free = free.filter((p) => Math.abs(ringArea(p[0])) > 60);
  if (!free.length) continue;
  const lay = layer(free, Math.abs(sum(free) - sum(cell)) < 1);
  if (town) {
    for (const p of free) pad([p], 0, 'sidewalk', 'then', GUESS, { side: 'stone', c: mid(p[0]) });
    built += sum(free);
    // Four rows of plots with lanes of 2 to 3 m between them, a plot wall to wall with the next; the great lords' broader ones in the middle.
    const nb = 4, lane = 1.3, step = (b1 - b0) / nb, rich = Math.max(0, Math.min(1, busy));
    for (let q = 0; q < nb; q++) {
      let a = a0 + 1.4; const B0 = b0 + q * step + lane, B1 = b0 + (q + 1) * step - lane;
      for (let k = 0; a < a1 - 9; k++) {
        const grand = rich > 0.5 && hash(i, j, q, k, 8) < 0.45 * rich, wide = (grand ? 23 : 11) + (grand ? 10 : 11) * hash(i, j, q * 9 + k), rest = a1 - 1.4 - a - wide, W = rest < 10.5 ? a1 - 1.4 - a : wide, f = [a, B0, a + W, B1], h = r2(0.3 + (grand ? 0.5 : 0) + 0.35 * hash(i, j, q, k));
        yards += lay(rect(...f), h, 'patio', { to: 0, more: Math.round(90 * rich) }, (ring) => homes.plot(f, ring, h, rich, [i, j, q, k], q % 2 ? 2 : 0, !k)); a += W;
      }
    }
  } else {
    green += sum(free);
    strips(lay, [a0, b0, a1, b1], i, j, 10.5, 0.45);
  }
}

// The small islands: gardens too, in broader strips further off. (The one with the hot springs is of the land: site-tenochtitlan.ts.)
for (const isle of ISLETS) if (isle.id !== 'lake-isle') {
  const ring = [[shut(isle.ring)]], c = back(mid(ring[0][0])), r = Math.max(...isle.ring.map((p) => Math.hypot(p[0] - mid(ring[0][0])[0], p[1] - mid(ring[0][0])[1]))), far = Math.hypot(...c) > 4000, [A, B] = far ? [170, 120] : [BA, BB];
  for (let i = Math.floor(-r / A); i * A < r; i++) for (let j = Math.floor(-r / B); j * B < r; j++) {
    const q = [c[0] + i * A + 1.4, c[1] + j * B + 1.4, c[0] + (i + 1) * A - 1.4, c[1] + (j + 1) * B - 1.4], cell = [rect(...q)], free = inter(cell, ring).filter((p) => Math.abs(ringArea(p[0])) > 60);
    if (free.length) { green += sum(free); strips(layer(free, Math.abs(sum(free) - sum(cell)) < 1), q, Math.round(c[0]) + i, Math.round(c[1]) + j, far ? 24 : 12, 0.3); }
  }
}

/** A stepped temple: its middle, half its side, how high its top is, how many steps back; its stairs to the west (two of them side by
 * side where there are two shrines), what stands on top. */
function temple(c, half, top, tiers, ang, { twin = true, base = 0.5, shrine = 13, sure = LIKE, name } = {}) {
  const u = [Math.cos(ang), Math.sin(ang)], v = [-u[1], u[0]], p = (a, b) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b], back1 = half * 0.115, up = top / tiers, E1 = (q, more = 0) => [Math.floor(hash(...q, name.length) * 255), 1, sure, more];
  M.group(name, c[0], c[1], 0);
  const mk = (a, b, h0, w, d, h, more = 0, mat = 'stucco') => box(M, mat, 'then', p(a, b), base + h0, w, d, h, ang, E1([a, b], more), 'top');
  for (let t = 0; t < tiers; t++) { const s = half - t * back1; mk(t * back1 * 0.35, 0, t * up, 2 * s, 2 * s, up); if (t < tiers - 1) mk(t * back1 * 0.35, 0, (t + 1) * up - up * 0.16, 2 * s + 0.7, 2 * s + 0.7, up * 0.16); }
  const s1 = half - (tiers - 1) * back1, west = -s1 + (tiers - 1) * back1 * 0.35, foot = -half - half * 0.2, n = Math.round(top / 0.62), wide = twin ? half * 0.42 : half * 0.7;
  for (const b of twin ? [-wide * 0.62, wide * 0.62] : [0]) for (let k = 0; k < n; k++) { const a = foot + ((west - foot) * k) / n; mk((a + west + 1) / 2, b, (top * k) / n, west + 1 - a, wide, top / n, 0); }
  for (const b of twin ? [-wide * 1.24, 0, wide * 1.24] : [-wide * 0.58, wide * 0.58]) for (let k = 0; k < 24; k++) { const a = foot + ((west - foot) * k) / 24; mk((a + west + 1) / 2, b, (top * k) / 24, west + 1 - a, half * 0.06, top / 24 + 0.5, 0); }
  const deep = s1 * 0.8, x0 = (tiers - 1) * back1 * 0.35 + s1 * 0.35;
  for (const [b, col] of twin ? [[s1 * 0.48, 3], [-s1 * 0.48, 2]] : [[0, 1]]) { const w = twin ? s1 * 0.78 : s1 * 1.1; mk(x0, b, top, deep, w, shrine * 0.42, 0); mk(x0, b, top + shrine * 0.42, deep * 0.94, w * 0.94, shrine * 0.5, col); mk(x0, b, top + shrine * 0.92, deep * 0.8, w * 1.02, shrine * 0.08, 0); }
}
const AXIS = (-6.3 * Math.PI) / 180;
temple([-9, -9], 41, 30, 4, AXIS, { base: 0.75, shrine: 15, sure: DUG, name: 'great' });
temple([-640, 1797], 36, 27, 4, -TURN, { base: 0.55, shrine: 12, name: 'twin' });
const QUARTER = { atzacualco: [305, 627], cuepopan: [-1030, 668], moyotlan: [-1215, -520], zoquiapan: [92, -985] };
for (const [k, c] of Object.entries(QUARTER)) { pad([rect(...((q) => [q[0] - 34, q[1] - 30, q[0] + 30, q[1] + 30])(back(c)))], 0.5, 'patio', 'then', LIKE, { more: 200 }); temple(c, 13, 9, 3, -TURN, { twin: false, shrine: 6, name: `q-${k}` }); }

// ================================================================== today
const PIT = new Set(['w1040120541']);
for (const s of O.site) { const ring = [[shut(s.ring)]], c = mid(ring[0][0]); M.at(...c); floor(M, ring, 0.3, 'ruinfloor', 'now', e(c, KNOWN)); rim(M, ring, -1, 0.3, 'ruin', 'now', e(c, KNOWN, 0)); }
for (const l of O.walls) for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; wall(M.at(...m), a, b, { t: 0.8, base: -0.5, top: () => 1.6 + 2.2 * hash(Math.round(m[0] / 12), Math.round(m[1] / 12), 3), step: 1000, layer: 'now', mats: ['ruin', 'ruin'], faces: [0, 0], seed: 40, cert: KNOWN }); }
for (const r of O.ruins) { const ring = shut(r.ring), c = mid(ring), a = Math.abs(ringArea(ring)), h = Math.min(4.5, 0.7 + Math.sqrt(a) * 0.14); if (a > 6) { M.at(...c); rim(M, [[ring]], -0.5, h, 'ruin', 'now', e(c, KNOWN, 0)); floor(M, [[ring]], h, 'ruin', 'now', e(c, KNOWN, 2)); } }
let modern = 0;
for (const b of O.buildings) {
  const rings = b.rings.map(shut), c = mid(rings[0]), a = Math.abs(ringArea(rings[0])), north = c[1] > 1300, cathedral = b.id === 'w862852010';
  if (a < 40 || b.id === 'w1423783282' || O.site.some((s) => PIT.has(s.id) && inRing(c, shut(s.ring)))) continue;
  const h = cathedral ? 25 : b.h && !b.church ? b.h : b.f ? b.f * (north ? 2.9 : 4.2) + 1 : b.church ? 15 : north ? 8 : 9 + 6 * hash(...c, 2);
  // Concrete, lime plaster, the dark red stone of the centre; roofs of concrete or red tiles.
  const r = hash(...c, 4), wallOf = cathedral ? 4 : north ? (r < 0.7 ? 4 : 0) : r < 0.3 ? 4 : r < 0.55 ? 5 : r < 0.8 ? 6 : 0;
  M.at(...c); rim(M, [rings], -1, h, 'stucco', 'now', e(c, KNOWN, 1, wallOf)); floor(M, [rings], h, 'stucco', 'now', e(c, KNOWN, 2, hash(...c, 6) < 0.3 ? 7 : 4)); modern++;
  // The cathedral's two towers, over the square.
  if (cathedral) { const q = rings[0].map(back), w = Math.min(...q.map((p) => p[0])), x = Math.max(...q.map((p) => p[0])), s = Math.min(...q.map((p) => p[1])); for (const k of [w + 9, x - 9]) { const p = at(k, s + 9); box(M, 'stucco', 'now', p, 0, 15, 15, 48, -TURN, e(p, KNOWN, 1, 4), 'top'); box(M, 'stucco', 'now', p, 48, 10, 10, 14, -TURN, e(p, KNOWN, 1, 6), 'top'); } }
}
/** Three landmarks further off, as blocks: the Latin American Tower, the Palace of Fine Arts, the Monument to the Revolution. */
const blocks = { latino: [[-961, -123], [[0, 0, 0, 38, 32, 55], [0, 0, 55, 27, 27, 83], [0, 0, 138, 7, 7, 20], [0, 0, 158, 1.6, 1.6, 24]]], 'fine-arts': [[-1029, 22], [[0, 0, 0, 92, 78, 22], [0, 0, 22, 44, 44, 14], [0, 0, 36, 24, 24, 15]]], revolution: [[-2436, 127], [...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * 15, b * 15, 0, 13, 13, 40]), [0, 0, 40, 43, 43, 7], [0, 0, 47, 25, 25, 20]]] };
for (const [k, [c, l]] of Object.entries(blocks)) { M.group(`b-${k}`, c[0], c[1], 0); for (const [a, b, h0, w, d, h] of l) box(M, 'stucco', 'now', [c[0] + a * E[0] + b * N[0], c[1] + a * E[1] + b * N[1]], h0, w, d, h, -TURN, e(c, KNOWN, 1, k === 'latino' ? 8 : k === 'fine-arts' ? 0 : 6), 'all'); }

// ================================================================== the places
const places = [], labels = [], spots = [], disc = ([x, y], r) => shut(Array.from({ length: 16 }, (_, k) => [r1(x + r * Math.cos((k * Math.PI) / 8)), r1(y + r * Math.sin((k * Math.PI) / 8))]));
const along = (l, w) => bufferLine(l, w).map((p) => round(p[0])), osm = (id) => round(shut(O.site.find((s) => s.id === id)?.ring ?? O.buildings.find((b) => b.id === id).rings[0]));
const isle = (id) => round(shut(ISLETS.find((i) => i.id === id).ring));
const SHAPE = {
  'great-temple': () => [rect(-62, -52, 44, 40)[0]], precinct: () => [squares.precinct[0][0]], plaza: () => [squares.plaza[0][0]], motecuhzoma: () => [squares.motecuhzoma[0][0]], axayacatl: () => [squares.axayacatl[0][0]],
  market: () => [squares.tlatelolco[0][0]], 'tlatelolco-temple': () => [rect(...((q) => [q[0] - 47, q[1] - 38, q[0] + 38, q[1] + 38])(back([-640, 1797])))[0]],
  dike: () => along(DIKE, 16), aqueduct: () => along(AQUEDUCT, 30), harbour: () => [disc([1290, -230], 75)], springs: () => [isle('lake-isle')], iztacalco: () => [isle('iztacalco')], mixiuhca: () => [isle('mixiuhca')], coltonco: () => [isle('coltonco')],
  atzacualco: () => [disc(QUARTER.atzacualco, 34)], cuepopan: () => [disc(QUARTER.cuepopan, 34)], moyotlan: () => [disc(QUARTER.moyotlan, 34)], zoquiapan: () => [disc(QUARTER.zoquiapan, 34)],
  chapultepec: () => [disc([-5300, -1620], 340)], tepeyac: () => [disc([1620, 5760], 420)],
  ruins: () => [osm('w1040120541')], tlatelolco: () => [osm('w146024228')], cathedral: () => [osm('w862852010'), osm('w862420735')], national: () => [rect(25, -405, 215, -180)[0]], zocalo: () => [rect(-205, -405, 12, -190)[0]],
  latino: () => [disc(blocks.latino[0], 26)], 'fine-arts': () => [disc(blocks['fine-arts'][0], 62)], revolution: () => [disc(blocks.revolution[0], 36)],
};
/** Long ones have their name in the middle of their line, or where it passes the city. */
const LINES = { dike: DIKE, aqueduct: AQUEDUCT }, halfway = (l) => { const cum = l.reduce((a, p, i) => [...a, i ? a.at(-1) + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0], []), s = cum.at(-1) / 2, i = cum.findIndex((v) => v >= s), t = (s - cum[i - 1]) / (cum[i] - cum[i - 1]); return [0, 1].map((k) => l[i - 1][k] + (l[i][k] - l[i - 1][k]) * t); };
for (const p of PLACES) {
  const poly = SHAPE[p.id]().map(round), c = (p.at ?? (LINES[p.id] ? halfway(LINES[p.id]) : mid(shut(poly[0])))).map(r2);
  places.push({ id: p.id, kind: p.kind, name: p.name, text: p.text, today: p.today, at: c, poly, ...(p.epoch ? { epoch: p.epoch } : {}), ...(p.note ? { note: p.note } : {}) });
  if (p.far) labels.push({ text: p.label ?? p.name, at: c, h: p.h ?? 8, far: p.far, ...(p.epoch ? { epoch: p.epoch } : {}) });
  if (p.go) spots.push({ id: p.id, name: p.name, at: c, dist: p.go });
}
for (const a of AREAS) labels.push({ text: a.name, at: a.at, h: 25, far: a.far, epoch: 'then' });
const lines = Object.entries(WAYS).map(([id, w]) => ({ id, ...w, half: HALF[id] ?? 4, line: [...CAUSEWAYS, ...STREETS].find((r) => r.id === id).line.map((p) => p.map(r1)) }));

// ================================================================== out
const all = [...M.parts.values()].flat().filter((p) => p.n), { buf, index } = pack(M, new Set(['sidewalk', 'patio', 'ruinfloor', 'meadow']));
/** The sky's light on the vertices, by rule: open ground has nearly all of it, an upright side about half, less near the water. */
const sky = Buffer.concat(all.flatMap((p) => (p.layer === 'both' ? [p, p] : [p])).map((p) => {
  const v = Uint8Array.from({ length: p.n }, (_, i) => (p.nrm[i * 3 + 1] > 0.5 ? 124 : 76 + 22 * Math.max(0, Math.min(1, (p.pos[i * 3 + 1] + 1) / 4))));
  return Buffer.from(v.map((b, i) => (b - (i > 3 ? v[i - 4] : 0)) & 255));
}));
const gz = gzipSync(Buffer.concat([buf, sky]), { level: 9 });
gz[9] = 3; // the same on every system
mkdirSync(OUT, { recursive: true });
const grown = homes.write(OUT);
const bin = `city-${createHash('sha256').update(buf).update(sky).digest('hex').slice(0, 8)}.bin`;
for (const f of readdirSync(OUT)) if (/^city(-[0-9a-f]{8})?\.bin$/.test(f) && f !== bin) unlinkSync(`${OUT}/${f}`);
writeFileSync(`${OUT}/${bin}`, gz);
/** French has a space that never breaks before : ; ? ! and inside « ». */
const french = (k, v) => (k === 'fr' && typeof v === 'string' ? v.replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0') : v);
writeFileSync(`${OUT}/city.json`, JSON.stringify({
  about: 'Tenochtitlan’s ground plan in 1519, and Mexico City today; made by scripts/data/city3d/tenochtitlan/build-plan.mjs. 1519 (layer "then", and the lines of "ways"): adapted from two plans by Hanns J. Prem, Wikimedia Commons, and under their licence, CC BY-SA 3.0. Today (layer "now"): © OpenStreetMap contributors, ODbL 1.0. Relief: Terrain Tiles on AWS (Mapzen), from INEGI’s Continental Relief and SRTM, changed.',
  origin: O.origin, floor: 0, bounds: [-2700, -2700, 1700, 3000], ring: round(shut(ISLAND)), walls: [], note: NOTE, valley: { ...VALLEY, relief: { ...RELIEF, about: undefined } },
  streets: [], walks: [], ways: lines, places, kinds: KINDS, labels, spots, dug: [], meshes: index, bin, light: buf.byteLength, ...grown, format: 6,
}, french) + '\n');
const by = {};
for (const m of index) by[m.mat] = (by[m.mat] ?? 0) + m.ni / 3;
console.log(homes.counts, `trees ${homes.trees.length}, room for ${homes.people} people, garden homes ${huts}`);
console.log(`yards ${yards}, garden plots ${gardens}; built-up blocks ${(built / 1e4).toFixed(0)} ha, gardens ${(green / 1e4).toFixed(0)} ha; bridges ${bridges}; ${modern} houses of today; ${places.length} places`);
console.log(`meshes ${index.length}, vertices ${index.reduce((s, m) => s + m.n, 0)}, triangles ${index.reduce((s, m) => s + m.ni / 3, 0)}; ${(gz.length / 1e6).toFixed(2)} MB, ${(buf.length / 1e6).toFixed(1)} unpacked`, by);
