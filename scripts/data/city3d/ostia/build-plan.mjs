#!/usr/bin/env node
// Ostia in 3D, steps 1 to 3 (Phase 6, docs/pompeii-3d-plan.md): the ground plan, the
// buildings, the streets with their pavements and what is behind the doors. About AD 200 the streets, the town wall and the houses with their storeys and roofs: the famous ones by hand
// (famous.mjs), the others by rule on the plots of the map (layout.mjs, fill.mjs), and made-up ones where nothing is mapped. Today
// the ruins' walls, the streets and the modern houses round about. The rooms to walk into (rooms.mjs, places.mjs) are a file of
// their own, rooms-<mark>.bin, which the app loads after the town.
//   node scripts/data/city3d/ostia/build-plan.mjs     (after extract.mjs; some seconds; needs Node 24)
// Writes public/data/city3d/ostia/city.json and city-<mark>.bin, in the shape of the other towns' files (Town in src/city3d/viewer.ts;
// the mark is of what is in it, for the phone apps read both from the website and keep them): the meshes, then from byte `light` on the sky's light on every vertex (as for what stands outside Pompeii's walls).
// The walls, streets and names are © OpenStreetMap contributors, ODbL 1.0; so are these files.
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { Meshes, box, floor, lathe, pack, quad, rim, wall } from '../mesh.mjs';
import * as geom from '../geom.mjs';
import { GROUND, HEXAGON, KEPT, LAGOON_OSTIA, MOLES, NORTH_WALL, RIVER_BASIN, ROADS_OSTIA, SHORE_OSTIA, TIBER, TIBER_NOW, TIBER_THEN, WALLS, ostia } from '../../../../src/city3d/site-ostia.ts';
import { BASIN, ROOMS } from './room-texts.mjs';
import { KINDS, NAMES, NOTE, PLACES, STREETS, WATER_NOTE } from './texts.mjs';
import { drawFamous, footprint, footprints } from './famous.mjs';
import { OPEN } from './places.mjs';
import { fillTown } from './fill.mjs';
import { builder } from './houses.mjs';
import { layOut } from './layout.mjs';
import { finder } from './plots.mjs';
import { plantsFile } from './plants.mjs';
import { groundLight, lampList, ledger } from './life.mjs';
import { drawBasins, drawQuay } from './quay.mjs';
import { roomer } from './rooms.mjs';
import { hAt, heights, highest, indoors, lightOf } from './skylight.mjs';

const O = JSON.parse(readFileSync('scripts/data/city3d/ostia/osm-ostia.json', 'utf8')), OUT = 'public/data/city3d/ostia';
const { hash, inMP, inRing, mpArea, ringArea } = geom;
/** polygon-clipping loses its way now and then among many pieces that nearly touch: everything goes in to a whole centimetre, two
 * by two, and a pair that fails is tried again moved by a millimetre or two. */
const cm = (mp) => mp.map((p) => p.map((r) => r.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100])).filter((r) => new Set(r.map(String)).size > 2)).filter((p) => p.length);
const pair = (f) => (a, b) => {
  const A = cm(a), B = cm(b);
  for (let k = 0; k < 6; k++) try { const d = 0.0013 * k; return f(A, k ? B.map((p) => p.map((r) => r.map(([x, y]) => [x + d, y - d * 0.7]))) : B); } catch { /* moved a little, again */ }
  throw new Error('two outlines that cannot be joined');
};
const union2 = pair(geom.union), diff2 = pair(geom.diff), inter2 = pair(geom.inter);
const union = (...l) => { let q = l.filter((m) => m?.length); while (q.length > 1) q = q.reduce((o, m, i) => (i % 2 ? [...o.slice(0, -1), union2(o.at(-1), m)] : [...o, m]), []); return q[0] ?? []; };
const diff = (a, ...l) => l.reduce((r, m) => (r.length && m.length ? diff2(r, m) : r), a), inter = (a, b) => (a.length && b.length ? inter2(a, b) : []);
/** A strip along a line, `w` to each side, round at its bends. */
const bufferLine = (l, w) => union(...l.slice(1).flatMap((b, i) => {
  const a = l[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 0.02) return [];
  const n = [(-(b[1] - a[1]) / L) * w, ((b[0] - a[0]) / L) * w], strip = [[[[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]], [a[0] + n[0], a[1] + n[1]]]]];
  return i < l.length - 2 ? [strip, [[Array.from({ length: 13 }, (_, k) => [b[0] + w * 0.999 * Math.cos(((k % 12) * Math.PI) / 6 + 0.1), b[1] + w * 0.999 * Math.sin(((k % 12) * Math.PI) / 6 + 0.1)])]]] : [strip];
}));
const KNOWN = 0, DUG = 1, LIKE = 2, GUESS = 3; // how sure we are (mesh.mjs)
const up = (l) => l.map(([x, z]) => [x, -z]), shut = (r) => (Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) < 1e-6 ? r : [...r, r[0]]);
const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100, mid = (r) => { let x = 0, y = 0, a = 0; for (let i = 1; i < r.length; i++) { const k = r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1]; a += k; x += (r[i - 1][0] + r[i][0]) * k; y += (r[i - 1][1] + r[i][1]) * k; } return a ? [x / (3 * a), y / (3 * a)] : r[0]; };
const seedAt = (x, y) => Math.floor(hash(x, y, 5) * 255), len = (l) => l.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);
const land = { then: ostia('then'), now: ostia('now') }, ground = (time, x, y) => land[time].height(x, -y);
const disc = ([x, y, r]) => Array.from({ length: 13 }, (_, k) => [r1(x + r * Math.cos((k % 12) * Math.PI / 6)), r1(y + r * Math.sin((k % 12) * Math.PI / 6))]);
const RING = shut(up(GROUND)), SITE = [[RING]];

// ================================================================== the plan
/** The streets: half as wide as (m). The main ones are as wide as they were measured, about 9 m and 7 m; the others by rule. */
const HALF = { 'Decumano Massimo': 4.6, 'Cardo Massimo': 3.5, 'Via della Foce': 3, 'Via di Diana': 2.6, 'Via dei Molini': 2.6, 'Semita dei Cippi': 2.8, 'Via degli Horrea Epagathiana': 2.4, 'Via della Fontana': 2.2, 'Via delle Corporazioni': 2.6 };
const byName = new Map();
for (const s of O.streets) {
  // The park's own paths, and the walk round the Square of the Guilds, are no streets of the town.
  if (!s.name || s.cls === 'steps' || /^(Sentiero|Piazzale|Vico Cieco|Piccolo)/.test(s.name)) continue;
  const l = byName.get(s.name) ?? byName.set(s.name, []).get(s.name);
  l.push(s.pts);
}
const streets = [...byName].map(([name, lines]) => ({ name, c: HALF[name] ?? 1.8, lines })).sort((a, b) => b.c - a.c);
const outlines = O.outlines.map((o) => ({ ...o, mp: [o.rings.map(shut)], area: Math.abs(ringArea(shut(o.rings[0]))) })).filter((o) => o.id !== 'r15824763');
/** The walls: outlines of their own, or single lines drawn 55 cm thick. */
const shapes = O.shapes.map((s) => ({ ...s, mp: [s.rings.map(shut)] }));
const thick = O.lines.filter((l) => len(l.pts) > 0.5);

const paved = streets.map((s) => ({ ...s, mp: union(...s.lines.map((l) => bufferLine(l, s.c))) }));
const road = union(...paved.map((s) => s.mp));
// The squares keep to what is open: OpenStreetMap maps the forum, the crossing at the fort's west gate and two smaller ones.
const squares = diff(union(...O.squares.filter((s) => s.rings).map((s) => [s.rings.map(shut)])), road);
/** The floors of the buildings that are mapped as such, without the streets. */
const named = diff(union(...outlines.filter((o) => o.area > 12).map((o) => o.mp)), road, squares);
/** The dug-out part: round every wall, floor and street, the gaps between them closed. On a grid of 2 m: 9 m further all round,
 * then 6 m back; its outline follows the squares, with fewer corners. */
const dug = (() => {
  const G = 2, x0 = -760, y0 = -620, W = 800, H = 620, on = new Uint8Array(W * H), at = (x, y) => [Math.floor((x - x0) / G), Math.floor((y - y0) / G)];
  const dot = (x, y) => { const [i, j] = at(x, y); if (i >= 0 && j >= 0 && i < W && j < H) on[j * W + i] = 1; };
  const draw = (l) => { for (let i = 1; i < l.length; i++) { const n = Math.ceil(len([l[i - 1], l[i]])); for (let k = 0; k <= n; k++) dot(l[i - 1][0] + ((l[i][0] - l[i - 1][0]) * k) / (n || 1), l[i - 1][1] + ((l[i][1] - l[i - 1][1]) * k) / (n || 1)); } };
  for (const s of [...shapes, ...outlines]) for (const r of s.mp[0]) draw(r);
  for (const l of [...thick.map((q) => q.pts), ...streets.flatMap((s) => s.lines)]) draw(l);
  for (const o of outlines) { const r = o.mp[0][0], xs = r.map((p) => p[0]), ys = r.map((p) => p[1]); for (let x = Math.min(...xs); x < Math.max(...xs); x += G) for (let y = Math.min(...ys); y < Math.max(...ys); y += G) if (inMP([x, y], o.mp)) dot(x, y); }
  const spread = (from, r, v) => { const out = from.slice(), R = r / G; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (from[j * W + i] === v) for (let b = -Math.ceil(R); b <= R; b++) for (let a = -Math.ceil(R); a <= R; a++) if (a * a + b * b <= R * R && i + a >= 0 && j + b >= 0 && i + a < W && j + b < H) out[(j + b) * W + i + a] = v; return out; };
  const m = spread(spread(on, 9, 1), 6, 0), is = (i, j) => i >= 0 && j >= 0 && i < W && j < H && m[j * W + i] === 1;
  // Round the squares' outer edges, the dug side on the left.
  const next = new Map(), edge = (a, b, c, d) => { const k = `${a},${b}`; (next.get(k) ?? next.set(k, []).get(k)).push([c, d]); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (is(i, j)) { if (!is(i, j - 1)) edge(i, j, i + 1, j); if (!is(i + 1, j)) edge(i + 1, j, i + 1, j + 1); if (!is(i, j + 1)) edge(i + 1, j + 1, i, j + 1); if (!is(i - 1, j)) edge(i, j + 1, i, j); }
  const rings = [];
  for (const [k] of next) while (next.get(k)?.length) {
    const ring = [k.split(',').map(Number)];
    for (let p = ring[0]; ;) { const l = next.get(`${p[0]},${p[1]}`), q = ring.at(-2); const n = l.length > 1 && q ? l.splice(l.findIndex((t) => (p[0] - q[0]) * (t[1] - p[1]) - (p[1] - q[1]) * (t[0] - p[0]) > 0) === 0 ? 0 : 1, 1)[0] : l.pop(); ring.push(n); p = n; if (n[0] === ring[0][0] && n[1] === ring[0][1]) break; }
    rings.push(ring.map(([i, j]) => [x0 + i * G, y0 + j * G]));
  }
  const thin = (l, d) => { const keep = new Uint8Array(l.length); keep[0] = keep[l.length - 1] = 1; const go = (a, b) => { let far = 0, w = -1; const [x, y] = l[a], dx = l[b][0] - x, dy = l[b][1] - y, L = Math.hypot(dx, dy); for (let i = a + 1; i < b; i++) { const q = L ? Math.abs((l[i][0] - x) * dy - (l[i][1] - y) * dx) / L : Math.hypot(l[i][0] - x, l[i][1] - y); if (q > far) { far = q; w = i; } } if (far > d) { keep[w] = 1; go(a, w); go(w, b); } }; go(0, l.length - 1); return l.filter((_, i) => keep[i]); };
  const fine = rings.map((r) => thin(r, 1.6)).filter((r) => r.length > 4), outer = fine.filter((r) => ringArea(r) > 150), holes = fine.filter((r) => ringArea(r) < -260);
  return inter(outer.map((r) => [r, ...holes.filter((h) => inRing([h[0][0] + 0.7, h[0][1] + 0.7], r) && inRing(h[Math.floor(h.length / 2)], r))]), SITE);
})();
/** What stood where about AD 200 (layout.mjs): the famous buildings' own ground (famous.mjs), the other plots, the lanes between. */
const hand = footprints(); hand.outer = dug;
const open200 = diff(union(...OPEN.map((r) => [[shut(ringArea(shut(r)) > 0 ? r : r.toReversed())]])), road, squares, ...hand), squares200 = union(squares, open200);
const lay200 = layOut({ O, tools: { union, diff, inter, bufferLine }, streets, outlines, shapes, thick, squares: squares200, RING, WALLS, hand }), lanes = [...lay200.lanes, ...lay200.made.map((l) => ({ c: l.c ?? 2.1, line: l.line, mp: l.mp ?? bufferLine(l.line, 2.1) }))].map((l) => ({ ...l, mp: diff(inter(l.mp, SITE), lay200.quay, open200) })).filter((l) => l.mp.length);
const taken = union(road, squares, named), lots = diff(dug, taken), bare = diff(SITE, union(dug, taken));

// ================================================================== the meshes
const TILE = 200, grid = { x0: -900, y0: -700, w: TILE, h: TILE }, M = new Meshes(grid), I = new Meshes(grid), box0 = [-900, -700, 900, 700], life = ledger(), rooms = roomer(I, builder(I), life);
/** A floor cut into the tiles: the file counts in centimetres from each tile's middle. */
function lay(mp, h, mat, layer, e) {
  for (let x = box0[0]; x < box0[2]; x += TILE) for (let y = box0[1]; y < box0[3]; y += TILE) {
    const part = inter(mp, [[[[x, y], [x + TILE, y], [x + TILE, y + TILE], [x, y + TILE], [x, y]]]]);
    if (part.length) floor(M.at(x + 1, y + 1), part, h, mat, layer, e);
  }
}
const e = (x, y, sure, face = 2) => [seedAt(x, y), face, sure, 0];
// The ground: nothing mapped, dug out, a building's floor, a square.
{
  const ways = union(road, squares200, ...lanes.map((l) => l.mp)), town = union(lay200.inside, dug);
  lay(diff(SITE, union(ways, town)), -0.03, 'meadow', 'then', e(1, 1, GUESS)); lay(diff(inter(town, SITE), union(ways, lay200.quay)), -0.02, 'sidewalk', 'then', e(2, 1, LIKE)); lay(diff(lay200.quay, ways), 0, 'sidewalk', 'then', e(3, 1, GUESS)); lay(squares, 0, 'slabs', 'then', e(4, 1, DUG)); lay(open200, 0, 'slabs', 'then', e(5, 1, LIKE));
}
lay(bare, -0.03, 'meadow', 'now', e(1, 2, KNOWN)); lay(lots, -0.02, 'ruinfloor', 'now', e(2, 2, KNOWN)); lay(named, 0, 'ruinfloor', 'now', e(3, 2, KNOWN)); lay(squares, 0, 'ruinfloor', 'now', e(4, 2, KNOWN));
/** The streets: pavements along the wider ones (how wide is by rule: on the Decumanus some are kept), and between them the
 * carriageway, a step lower. In the narrow ones carts and people shared the whole width. */
const pavement = (c) => (c > 4 ? 1.5 : c >= 2.6 ? 1.1 : c >= 2.2 ? 0.8 : 0), SUNK = -0.14;
// The carriageways: a strip along each, its first coordinate across it (the ruts); where two cross, the wider one's on top.
const carts = { then: [], now: [] };
{
  let over = [];
  for (const s of paved) {
    for (const l of s.lines) for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.05) continue;
      const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], across = (x, y) => [-(x - a[0]) * d[1] + (y - a[1]) * d[0], (x - a[0]) * d[0] + (y - a[1]) * d[1]];
      const c = s.c - pavement(s.c);
      let strip = bufferLine([a, b], c);
      // (The outside of a bend, which the strips' square ends leave open.)
      if (i < l.length - 1) { const p = [], [x, y] = b; for (let k = 0; k <= 10; k++) p.push([x + c * Math.cos((k % 10) * Math.PI / 5), y + c * Math.sin((k % 10) * Math.PI / 5)]); strip = union(strip, [[p]]); }
      const free = over.length ? diff(strip, over) : strip;
      if (free.length) floor(M.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), free, SUNK, 'paving', 'both', e(s.c, 7, KNOWN), across);
      over = over.length ? union(over, strip) : strip;
    }
  }
  carts.now = over;
  // The lanes between the imagined blocks, about AD 200 only.
  for (const s of lanes) for (let i = 1; i < s.line.length; i++) {
    const [a, b] = [s.line[i - 1], s.line[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.05) continue;
    const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], across = (x, y) => [-(x - a[0]) * d[1] + (y - a[1]) * d[0], (x - a[0]) * d[0] + (y - a[1]) * d[1]], strip = inter(s.mp, bufferLine(i < s.line.length - 1 ? [a, b, s.line[i + 1]] : [a, b], s.c - pavement(s.c))), free = diff(strip, over, squares);
    if (free.length) { floor(M.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), free, SUNK, 'paving', 'then', e(a[0], a[1], GUESS), across); over = union(over, free); }
  }
  carts.then = over;
}
// The pavements, and the kerbs all round the carriageways.
const walks = { then: diff(union(road, ...lanes.map((l) => l.mp)), carts.then, squares), now: diff(road, carts.now) };
for (const time of ['then', 'now']) {
  const sure = time === 'then' ? LIKE : KNOWN, on = finder(walks[time].map((p) => [p]));
  lay(walks[time], 0, 'sidewalk', time, e(5, time === 'then' ? 1 : 2, sure));
  for (const poly of carts[time]) for (const ring of poly) for (let i = 1; i < ring.length; i++) {
    const [a, b] = [ring[i - 1], ring[i]], L = len([a, b]), n = Math.max(1, Math.ceil(L / 9));
    if (L < 0.04) continue;
    for (let k = 0; k < n; k++) {
      const [p, q] = [k / n, (k + 1) / n].map((t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], d = [(b[1] - a[1]) / L, (a[0] - b[0]) / L], sg = inMP([m[0] + d[0] * 0.08, m[1] + d[1] * 0.08], [poly]) ? 1 : -1, o = [-d[0] * sg * 0.3, -d[1] * sg * 0.3], l = L / n, g = e(...m, sure, 0);
      quad(M.at(...m), 'kerb', time, [[...p, SUNK - 0.03], [...q, SUNK - 0.03], [...q, 0.01], [...p, 0.01]], [d[0] * sg, d[1] * sg, 0], [[0, SUNK], [l, SUNK], [l, 0], [0, 0]], g);
      if (on([m[0] + o[0], m[1] + o[1]]) >= 0) quad(M, 'kerb', time, [[...p, 0.01], [...q, 0.01], [q[0] + o[0], q[1] + o[1], 0.01], [p[0] + o[0], p[1] + o[1], 0.01]], [0, 0, 1], [[0, 0], [l, 0], [l, 0.3], [0, 0.3]], e(...m, sure, 2));
    }
  }
}
/** How high a mapped wall is drawn: today as ruins, higher here and lower there; about AD 200 only out by the roads, where no
 * building of ours takes it in, cut off level. */
const CUT = 2.2, overAt = finder([...lay200.plots.map((p) => [[shut(p.ring)]]), ...hand]), covered = (x, y) => overAt([x, y]) >= 0 || inMP([x, y], lay200.inside), ruinAt = (x, y) => 0.9 + 1.7 * hash(Math.round(x / 9), Math.round(y / 9), 3) + 0.5 * hash(x, y, 4);
for (const s of shapes) {
  const [x, y] = mid(s.mp[0][0]), inTown = inRing([x, y], RING), c = [x, y];
  for (const time of covered(x, y) ? ['now'] : ['then', 'now']) {
    const g = inTown ? 0 : ground(time, x, y), top = g + (time === 'then' ? CUT : ruinAt(x, y)), mat = 'brick', sure = time === 'then' ? DUG : KNOWN;
    M.at(...c);
    rim(M, s.mp, g - 0.5, top, mat, time, e(x, y, sure, 0)); floor(M, s.mp, top, mat, time, e(x, y, sure, 2));
  }
}
for (const l of thick) for (let i = 1; i < l.pts.length; i++) {
  const [a, b] = [l.pts[i - 1], l.pts[i]], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, inTown = inRing([x, y], RING);
  for (const time of covered(x, y) ? ['now'] : ['then', 'now']) {
    const g = inTown ? 0 : ground(time, x, y), top = time === 'then' ? CUT : ruinAt(x, y);
    wall(M.at(x, y), a, b, { t: 0.55, base: g - 0.5, top: () => g + top, step: 1000, layer: time, mats: ['brick', 'brick'], faces: [0, 0], seed: seedAt(x, y), cert: time === 'then' ? DUG : KNOWN });
  }
}
// The Capitolium's brick walls stand nearly as high as they were built, on a high base, its front to the forum.
{
  const [A, B, C, D] = outlines.find((o) => o.id === 'w143735478').rings[0], c = mid(shut([A, B, C, D])), P = [[shut([A, B, C, D].map((p) => [c[0] + (p[0] - c[0]) * 1.09, c[1] + (p[1] - c[1]) * 1.09]))]], L = len([C, D]);
  M.group('capitolium', c[0], c[1], 0);
  for (const time of ['now']) {
    const sure = KNOWN, o = { t: 1.3, base: 3.4, top: () => 17, step: 1000, layer: time, mats: ['brick', 'brick'], faces: [0, 0], seed: 90, cert: sure };
    rim(M, P, -0.5, 3.4, 'brick', time, e(...c, sure, 0)); floor(M, P, 3.4, 'sidewalk', time, e(...c, sure, 2));
    wall(M, D, A, o); wall(M, A, B, o); wall(M, B, C, o); wall(M, C, D, { ...o, openings: [{ t0: L / 2 - 2.6, t1: L / 2 + 2.6, sill: 3.4, head: 13.5 }] });
  }
}
// The town wall, 1.8 m thick: 4.5 m of it stand at one place, how high it was isn't known; today where a stretch of it stands.
{
  const w = up(WALLS), WALL_H = 5.6;
  for (let i = 1; i < w.length; i++) {
    const n = Math.ceil(len([w[i - 1], w[i]]) / 60), kept = KEPT.includes(i - 1);
    // (Open where the streets go through.)
    const gate = [[619, 366], [276, -155], [-233, -330]];
    for (let k = 0; k < n; k++) {
      const at = (t) => [w[i - 1][0] + (w[i][0] - w[i - 1][0]) * t, w[i - 1][1] + (w[i][1] - w[i - 1][1]) * t], a = at(k / n), b = at((k + 1) / n), L = len([a, b]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      const open = [];
      for (const [gx, gy] of gate) { const s = (gx - a[0]) * d[0] + (gy - a[1]) * d[1], q = Math.abs(-(gx - a[0]) * d[1] + (gy - a[1]) * d[0]); if (q < 6 && s > -3 && s < L + 3) open.push({ t0: Math.max(0, s - 2.6), t1: Math.min(L, s + 2.6), sill: -1, head: 40 }); }
      const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], o = { t: 1.8, base: -0.7, step: 1000, faces: [0, 0], openings: open, seed: seedAt(...c), mats: ['ashlar', 'ashlar'] };
      wall(M.at(...c), a, b, { ...o, top: () => WALL_H, layer: 'then', cert: kept ? DUG : LIKE });
      if (kept) wall(M.at(...c), a, b, { ...o, top: () => 1 + 1.2 * hash(...c, 9), layer: 'now', cert: KNOWN });
    }
  }
}
// About AD 200, the buildings.
const B = builder(M, life);
const { climb } = drawFamous(M, B, rooms);
const filled = fillTown(M, B, lay200, { streets, squares: squares200, taken: hand, kindOf, rooms });
const river = (() => { const r = up(GROUND), i = r.findIndex(([x, y]) => x === -600 && y === 40), j = r.findIndex(([x, y]) => x === 562 && y === 479); return r.slice(i, j + 1); })();
const quay = drawQuay(M, I, rooms, { union, diff, inter, bufferLine, lay, SITE, river, tiber: up(TIBER_THEN.line), half: TIBER_THEN.half });
/** Where a narrower way meets or crosses one of the wider streets. */
const crossings = (() => {
  const all = [...streets.flatMap((s) => s.lines.map((line) => ({ c: s.c, line }))), ...lanes.map((l) => ({ c: l.c, line: l.line }))], out = [];
  for (const w of all) if (pavement(w.c) >= 1) for (const v of all) if (v !== w && v.c <= w.c) for (let i = 1; i < w.line.length; i++) for (let j = 1; j < v.line.length; j++) {
    const [a, b, c, d] = [w.line[i - 1], w.line[i], v.line[j - 1], v.line[j]], u = [b[0] - a[0], b[1] - a[1]], q = [d[0] - c[0], d[1] - c[1]], cr = u[0] * q[1] - u[1] * q[0], L = Math.hypot(...u);
    if (Math.abs(cr) < 1e-6 || L < 1) continue;
    const s = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / cr, t = ((c[0] - a[0]) * u[1] - (c[1] - a[1]) * u[0]) / cr;
    if (s > 0 && s < 1 && t > -0.2 && t < 1.2) out.push({ at: [a[0] + u[0] * s, a[1] + u[1] * s], d: [u[0] / L, u[1] / L], c: w.c, side: pavement(w.c), gap: v.c });
  }
  return out;
})();
const basins = drawBasins(M, { crossings, walk: walks.then, taken: [] });
console.log(`rooms ${rooms.known.length}, basins ${basins.length}, goods on the quay ${quay.goods.length}`);
console.log(`plots ${lay200.plots.length}`, filled.count);
// The modern houses near the ruins, plain blocks: where one is, and how big the ruins are.
let modern = 0;
for (const b of O.modern.buildings) {
  const ring = shut(b.pts), [x, y] = mid(ring);
  if (b.roof || Math.abs(ringArea(ring)) < 25 || ring.some((p) => inMP(p, dug)) || inMP([x, y], dug) || Math.hypot(x, y) > 1500) continue;
  const g = inRing([x, y], RING) ? 0 : ground('now', x, y), h = b.castle ? 11 : 3.1 * (b.floors ?? 2) + 0.6;
  M.group(`m${Math.floor(x / TILE)},${Math.floor(y / TILE)}`, (Math.floor(x / TILE) + 0.5) * TILE, (Math.floor(y / TILE) + 0.5) * TILE, 0);
  rim(M, [[ring]], g - 1.5, g + h, b.castle ? 'brick' : 'ashlar', 'now', e(x, y, KNOWN, 1)); floor(M, [[ring]], g + h, b.castle ? 'brick' : 'ruinfloor', 'now', e(x, y, KNOWN, 2));
  modern++;
}

// ================================================================== the places
function kindOf(name, building = '', site = '') {
  const n = `${name} ${building} ${site}`;
  // (The bar opened between 210 and 235, the fountain with the cupids in the 4th century.)
  if ((/Basilica/.test(n) && !/Terme/.test(n)) || /Alexander e Helix|Ninfeo degli Eroti/.test(n)) return 'later';
  for (const [k, re] of [['mithraeum', /Mitreo|Mithraeum/], ['baths', /Term[ae]|Balneum|\bbaths\b/], ['horrea', /Horrea|Magaz|Mercato|dei doli/i], ['guild', /Schola|Collegi|Aula dei Mensores|hastiferi/], ['temple', /Tempi|Temple|Serap|Sacello|Shrine|shrine|Santuario|temple/], ['shops', /Fullonica|Molino|Caupona|Thermopol|taberna|Botteghe|Fornace|industrial/], ['tomb', /Tomb|Funerario|Necropoli/], ['fountain', /Ninf|Nymph/], ['domus', /Domus|House of|Casa dell/], ['insula', /Casegg|Insula|Casette|Garden|Case |Edificio|Casa/]]) if (re.test(n)) return k;
  return 'lot';
}
const places = [], five = (s) => NAMES[s] ?? Object.fromEntries(['en', 'es', 'pt', 'fr', 'de'].map((l) => [l, s.replace(/ and /g, ' e ').replace('Magazziono', 'Magazzino').replaceAll("'", '’')]));
// (The Temple of Serapis is one of PLACES, with the yard round it.)
const told = new Set([...PLACES.map((p) => p.of).filter(Boolean), 'w1069719889']);
const round = (r) => r.map((p) => p.map(r1));
for (const o of outlines) {
  if (told.has(o.id) || (!o.name && !o.site) || o.area < 12) continue;
  const m = /^(.*?)\s*\(([^)]*[IVX]+[^)]*)\)\s*$/.exec(o.name ?? ''), kind = kindOf(o.name ?? '', o.building, o.site);
  // Its name as the archaeologists have it, in Italian; the address (region, block, door) apart.
  const name = (m ? m[1] : o.name ?? '').replace(/^Regio [IVX]+ - Insula [IVX]+ - /, '').replace(/^Edificio [IVX,0-9 -]+$|^shrine$/, '').trim();
  places.push({ id: `o${o.id}`, kind, name: name ? five(name) : KINDS[kind].name, ...(m ? { addr: m[2].replace(/Ostia Antica\s*/, '').replace(/Reg\.\s*|Ins\.\s*|Is\.\s*/g, '') } : {}), at: mid(o.mp[0][0]).map(r2), poly: [round(o.mp[0][0])] });
}
const labels = [], spots = [], parts = [...M.parts.values()].flat().filter((p) => p.n), map = heights(parts);
const strip = (line, half) => bufferLine(up(line), half).map((p) => round(p[0]));
const shoreNear = SHORE_OSTIA.slice(SHORE_OSTIA.findIndex(([x, z]) => x === -1097 && z === 332), -4);
const WATER = {
  tiber: strip(TIBER.slice(TIBER.findIndex(([x]) => x === -447)), 50), basin: [round(shut(up(RIVER_BASIN)))], hexagon: [round(shut(up(HEXAGON)))], lagoon: [round(shut(up(LAGOON_OSTIA)))],
  claudius: [round(shut(up([...MOLES[0].line, [-4500, -2565], [-4500, -2463], ...MOLES[1].line.toReversed(), [-2789, -2605], [-2571, -2901], [-2456, -3300], [-2651, -3600]])))],
  island: [round(shut(up([[-2849, -2030], [-2251, -1625], [-1868, -1100], [-1512, -600], [-1293, -260], [-1240, 150], [-960, 50], [-740, -140], [-390, -230], [-190, -400], [-690, -1030], [-880, -1900], [-900, -2290], [-1700, -2300], [-2560, -2230]])))],
  beach: [round(shut([...up(shoreNear), ...up(shoreNear.toReversed().map(([x, z], i, l) => { const [a, b] = [l[Math.max(0, i - 1)], l[Math.min(l.length - 1, i + 1)]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x + ((b[1] - a[1]) / L) * -60, z + ((b[0] - a[0]) / L) * 60]; }))]))],
  river: strip(TIBER, 50), rivernow: strip(TIBER_NOW, 60), sea: [round(shut(up([...SHORE_OSTIA, [SHORE_OSTIA.at(-1)[0], 9000], [-14000, 9000], [-14000, -14000], [SHORE_OSTIA[0][0], -14000]])))],
  north: [round(shut(up([...NORTH_WALL, [-420, -225], [-600, -165]])))],
};
for (const p of PLACES) {
  const o = p.of && outlines.find((q) => q.id === p.of);
  if (p.of && !o) throw new Error(`${p.id}: no outline ${p.of}`);
  const poly = p.hand ? [round(footprint(p.hand))] : o ? [round(o.mp[0][0])].map((r) => (p.id === 'capitolium' ? ((c) => r.map((q) => [r1(c[0] + (q[0] - c[0]) * 1.14), r1(c[1] + (q[1] - c[1]) * 1.14)]))(mid(r)) : r)) : p.water ? WATER[p.water] : [disc(p.at)], at = (p.hand ? mid(footprint(p.hand)) : o ? mid(o.mp[0][0]) : p.label ?? (p.water ? mid(poly[0]) : p.at.slice(0, 2))).map(r2);
  places.push({ id: p.id, kind: p.kind, name: p.name, text: p.text, today: p.today, at, poly, ...(p.water ? { note: WATER_NOTE } : p.note ? { note: p.note } : {}) });
  // (The river runs elsewhere today.)
  if (p.id === 'river') { places.at(-1).epoch = 'then'; places.push({ ...places.at(-1), id: 'river-now', epoch: 'now', poly: WATER.rivernow }); }
  if (p.go) spots.push({ id: p.id, name: p.name, at, dist: p.go });
  if (p.top) spots.push({ id: `${p.id}-top`, name: p.top, at, dist: p.go });
  // (Before it, on another ground, there was perhaps a square.)
  if (p.id === 'round') { places.at(-1).epoch = 'now'; places.push({ ...places.at(-1), id: 'round-then', epoch: 'then', poly: [round(footprint('west'))], at: mid(footprint('west')).map(r2) }); }
  if (!p.far) continue;
  if (p.water) { labels.push({ text: p.name, at, h: 6, far: p.far, ...(p.id !== 'trajan' ? { epoch: 'then' } : {}) }); continue; }
  // A building's name floats over its roof about AD 200, over the ruins today; of one built later, today only.
  const over = p.kind === 'later' ? 0 : 3 + highest(map, poly[0]), low = p.id === 'capitolium' ? 20 : 9;
  if (over > low + 3) labels.push({ text: p.name, at, h: Math.round(over), far: p.far, epoch: 'then' }, { text: p.name, at, h: low, far: p.far, epoch: 'now' }); else labels.push({ text: p.name, at, h: low, far: p.far, ...(over ? {} : { epoch: 'now' }) });
}
// The bank of the river, and the basins in the streets: ours, each with a card of its own.
places.push({ id: 'bank', kind: 'quay', name: KINDS.quay.name, at: mid(quay.deck[0][0]).map(r2), poly: [...quay.deck, ...quay.low, ...diff(lay200.quay, road)].map((p) => round(p[0])), epoch: 'then' });
/** The ships at the landing, each under its own outline. */
quay.ships.forEach((s, i) => { const u = [Math.cos(s.ang), Math.sin(s.ang)], v = [-u[1], u[0]], a = s.L * 0.54, b = s.B / 2 + 0.3; places.push({ id: `ship${i}`, kind: s.kind, name: KINDS[s.kind].name, at: s.at.map(r2), poly: [round([[-a, -b * 0.5], [-a * 0.7, -b], [a * 0.7, -b], [a, -b * 0.4], [a, b * 0.4], [a * 0.7, b], [-a * 0.7, b], [-a, b * 0.5], [-a, -b * 0.5]].map(([x, y]) => [s.at[0] + u[0] * x + v[0] * y, s.at[1] + u[1] * x + v[1] * y]))], epoch: 'then' }); });
basins.forEach(({ at: c, box }, i) => places.push({ id: `basin${i}`, kind: 'basin', name: BASIN.name, at: c.map(r2), poly: [disc([...c, 1.3])], box: box.map((p) => p.map(r2)), epoch: 'then' }));
for (const [name, text] of Object.entries(STREETS)) {
  const s = streets.find((q) => q.name === name), l = s.lines.reduce((a, b) => (len(b) > len(a) ? b : a)), at = l[Math.floor(l.length / 2)];
  labels.push({ text, at: at.map(r2), h: 3, far: 620 });
}

// ================================================================== out
const NO_UV = new Set(['floor', 'garden', 'meadow', 'slabs', 'ruinfloor', 'sidewalk']);
const { buf, index } = pack(M, NO_UV);
/** The sky's light on the vertices. About AD 200 reckoned from the heights of all that stands (skylight.mjs); today by rule: the
 * open ground has nearly all of it, a wall half, less at its foot between other walls. As the viewer reads it: the square root of the share in 127ths, each as the difference from the one four before. */
const sky = Buffer.concat(parts.flatMap((p) => (p.layer === 'both' ? [[p, 'then'], [p, 'now']] : [[p, p.layer]])).map(([p, time]) => {
  const own = time === 'then' ? lightOf(map, p) : null;
  const v = Uint8Array.from({ length: p.n }, (_, i) => (own ? Math.round(127 * Math.sqrt(Math.min(1, Math.max(0, own[i])))) : p.nrm[i * 3 + 1] > 0.5 ? (p.pos[i * 3 + 1] > 0.5 ? 126 : 118) : 74 + 22 * Math.max(0, Math.min(1, p.pos[i * 3 + 1] / 2.5))));
  return Buffer.from(v.map((b, i) => (b - (i > 3 ? v[i - 4] : 0)) & 255));
}));
mkdirSync(OUT, { recursive: true });
/** Writes a file under a name with a mark of what is in it; the older one goes. */
const save = (name, ...data) => {
  const all = Buffer.concat(data), gz = gzipSync(all, { level: 9 }), file = `${name}-${createHash('sha256').update(all).digest('hex').slice(0, 8)}.bin`;
  gz[9] = 3; // the same on every system
  for (const f of readdirSync(OUT)) if (new RegExp(`^${name}(-[0-9a-f]{8})?\\.bin$`).test(f) && f !== file) unlinkSync(`${OUT}/${f}`);
  writeFileSync(`${OUT}/${file}`, gz);
  return { file, kB: Math.round(gz.length / 1e3) };
};
const { file: bin, kB } = save('city', buf, sky);
// The rooms, with their own light.
const inParts = [...I.parts.values()].flat().filter((p) => p.n), t0 = performance.now(), inLight = indoors(inParts, parts), inside = pack(I, NO_UV);
const insideSky = Buffer.concat(inLight.map((own) => { const v = Uint8Array.from(own, (s) => Math.round(127 * Math.sqrt(Math.min(1, s)))); return Buffer.from(v.map((b, i) => (b - (i > 3 ? v[i - 4] : 0)) & 255)); }));
const inFile = save('rooms', inside.buf, insideSky);
console.log(`rooms: ${inFile.kB} kB, ${inside.index.length} meshes, vertices ${inside.index.reduce((s, m) => s + m.n, 0)}, triangles ${inside.index.reduce((s, m) => s + m.ni / 3, 0)}; light in ${((performance.now() - t0) / 1e3).toFixed(0)} s`);
// Where people walk: along the pavements, or in the narrow streets a little to one side; from which edge to which.
// (Our own lanes only as far as their ground was laid: what stands in their way cuts them.)
const laid = (l) => {
  const runs = [[]];
  for (let i = 1; i < l.line.length; i++) { const [a, b] = [l.line[i - 1], l.line[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]))); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]; if (inMP(p, l.mp) || inMP(p, road) || inMP(p, squares)) runs.at(-1).push({ p, end: k === n || !k }); else if (runs.at(-1).length) runs.push([]); } }
  return runs.filter((r) => r.length > 6).map((r) => r.filter((q, i) => q.end || !i || i === r.length - 1).map((q) => q.p));
};
const tracks = [...streets.flatMap((s) => s.lines.map((line) => ({ c: s.c, line }))), ...lanes.flatMap((l) => laid(l).map((line) => ({ c: l.c, line })))].map(({ c, line }) => ({ w: r2(pavement(c) ? c - pavement(c) + 0.3 : c * 0.55), line: line.map((p) => p.map(r1)) }));
// The light near the ground: the sky's, and the lamps'.
const t1 = performance.now(), BOX = [-660, -550, 760, 500], glow = groundLight(BOX, map, hAt, [...parts, ...inParts], life.lamps), glowFile = save('ground', glow.bytes);
console.log(`life: ${life.shops.length} shops (${['bar', 'bakery', 'workshop', 'shop'].map((k) => `${life.shops.filter((s) => s.kind === k).length} ${k}`).join(', ')}), ${life.boards.length} more with boards, ${life.doors.length} doors, ${life.great.length} great houses, ${life.mills.length} mills, ${life.lamps.length} lamps, ${quay.ships.length} ships (${quay.ships.map((s) => s.kind).join(' ')}); light on the ground ${glowFile.kB} kB in ${((performance.now() - t1) / 1e3).toFixed(0)} s`);
// What grows, in and round the town.
const plants = plantsFile(O, { trees: M.trees, open: (x, y) => inMP([x, y], bare), town: shut(up(GROUND)) }), plantFile = save('plants', plants.file);
console.log(`plants: ${plants.then} about AD 200, ${plants.now} today; ${plantFile.kB} kB`);
// What a tap in one of them says: as Pompeii's houses have it, each a frame with its rooms.
const roomKinds = [...new Set([...rooms.known, ...rooms.above].map((r) => r.kind))].sort(), c2 = (v) => Math.round(v * 100) / 100;
const asHouse = (k) => ({ ...(k.host ? { h: k.host } : {}), o: k.o.map(c2), f: k.f.map((v) => Math.round(v * 1e4) / 1e4), l: k.l.map((v) => Math.round(v * 1e4) / 1e4), r: [[roomKinds.indexOf(k.kind), ...k.box.map(c2)]] }), houses = rooms.known.map(asHouse);
/** Upstairs (upstairs.mjs): the rooms there, each with how high its floor and its ceiling are; the houses' floors, for the walkers:
 * under which stairs the ground goes how high, and where one steps from one floor's map (walk.mjs) to the next one's. */
const upper = rooms.above.map(asHouse), floors = rooms.wells.map((w) => ({ host: w.host, ring: round(shut(w.ring)), floors: w.floors.map((f) => ({ h: c2(f.h), ...(f.up ? { stairs: f.stairs.map(([r, h]) => [r.map((p) => p.map(c2)), c2(h)]), up: f.up.map((p) => p.map(c2)) } : {}) })) }));
/** French has a space that never breaks before : ; ? ! and inside « ». */
const french = (k, v) => (k === 'fr' && typeof v === 'string' ? v.replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0') : v);
writeFileSync(`${OUT}/city.json`, JSON.stringify({
  about: 'Ostia, about AD 200 and today; made by scripts/data/city3d/ostia/build-plan.mjs. The walls, streets, outlines and names © OpenStreetMap contributors, ODbL 1.0; the coast, river and harbours traced from Salomon and others, PLoS ONE 2016, 11(9), e0162587 (CC BY 4.0).',
  origin: O.origin, floor: 0, bounds: [-640, -545, 735, 482], ring: round(RING), walls: [round(up(WALLS))], note: NOTE,
  streets: streets.map((s) => ({ name: s.name, cls: s.c >= 3 || ['Via dei Molini', 'Semita dei Cippi'].includes(s.name) ? 'main' : 'street', c: s.c, lines: s.lines.map((l) => l.map((p) => p.map(r1))) })),
  walks: tracks, doors: life.doors, great: life.great, shops: life.shops, boards: life.boards, mills: life.mills,
  ground: { file: glowFile.file, at: glow.at, size: glow.size, cell: glow.cell }, lamps: lampList(life.lamps),
  ships: quay.ships.map((s) => ({ kind: s.kind, load: s.load, at: s.at.map(r2), ang: Math.round(s.ang * 1e4) / 1e4, L: r2(s.L), B: r2(s.B), n: s.n.map((v) => Math.round(v * 1e4) / 1e4), d: s.d.map((v) => Math.round(v * 1e4) / 1e4), edge: r2(s.edge), deck: r2(s.deck), rail: r2(s.rail), plank: r2(s.plank) })), landing: quay.level, bank: quay.bank.map((l) => l.map((p) => p.map(r1))), ferries: quay.ferries.map(([x, y, a]) => [r1(x), r1(y), r2(a)]), cranes: quay.cranes.map((c) => c.map(r1)),
  places, kinds: { ...KINDS, basin: BASIN, ...Object.fromEntries(roomKinds.map((k) => [`room-${k}`, ROOMS[k]])) }, labels, spots, dug: dug.map((p) => round(p[0])), meshes: index, bin, light: buf.byteLength, inside: { meshes: inside.index, bin: inFile.file, light: inside.buf.byteLength }, rooms: roomKinds, houses, upper, floors, climb: climb.map(round), plants: plantFile.file, format: 4,
}, french) + '\n');
const by = {};
for (const m of index) by[m.mat] = (by[m.mat] ?? 0) + m.ni / 3;
console.log(`dug ${Math.round(mpArea(dug))} m2 of ${Math.round(mpArea(SITE))}, named buildings ${Math.round(mpArea(named))}, streets ${Math.round(mpArea(road))}; ${streets.length} streets, ${places.length} places, ${modern} modern houses`);
console.log(`meshes ${index.length}, vertices ${index.reduce((s, m) => s + m.n, 0)}, triangles ${index.reduce((s, m) => s + m.ni / 3, 0)}; ${kB} kB`, by);
const kinds = {}; for (const p of places) kinds[p.kind] = (kinds[p.kind] ?? 0) + 1; console.log(kinds);
