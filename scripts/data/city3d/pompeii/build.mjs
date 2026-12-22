#!/usr/bin/env node
// Pompeii in 3D (v0.82.0): the crossroads of Via dell'Abbondanza and Via Stabiana as it was in AD 79 and as it is
// today, built from OpenStreetMap's map of the ruins (osm-crossroads.json, by extract.mjs) and rules for what the map
// leaves out. Writes public/data/city3d/pompeii/crossroads.json (the plan: streets, places, shops, gardens) and
// crossroads.bin (the meshes, gzipped; see ../mesh.mjs).
//
// What comes from where:
// - Walls: OpenStreetMap's (barrier=wall), the same walls in both views; today at the height they survive to (an
//   estimate), in AD 79 up to the roofs. The street fronts between them, with their shop openings and doors, the party
//   walls of long fronts and the walls under the roofs are made by rule, and shown as imagined.
// - Streets: OpenStreetMap's centre lines, with carriageways, raised pavements and kerbs of the widths measured from
//   its kerbs and walls; the stepping stones of the crossroads.
// - Houses, shops, bakeries, food bars, the baths: OpenStreetMap's names and outlines (with their archaeological
//   addresses); an atrium and a garden placed by rule in each house large enough.
// - Roofs: tiled roofs over everything but the courtyards and gardens, two storeys along the main streets.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { union, diff, inter, square, bufferLine, grow, mpArea, inMP, inPoly, segDist, edges, SegIndex, clipLine, len, rng, hash, noise1, natatio } from '../geom.mjs';
import { Meshes, wall, halfTurn, roof, roofField, floor, rim, box, lathe, quad, stone, beam, drum, pack } from '../mesh.mjs';
import { frontFrame, fillOpenings, eaves, balcony as drawBalcony, notice } from '../facade.mjs';
import { hoursOf } from '../hours.mjs';

const SRC = 'scripts/data/city3d/pompeii';
const OUT = 'public/data/city3d/pompeii';
const D = JSON.parse(readFileSync(`${SRC}/osm-crossroads.json`, 'utf8'));
const TXT = JSON.parse(readFileSync(`${SRC}/places.json`, 'utf8'));
const ANG = (D.angle * Math.PI) / 180, HALF = D.half;
const AREA = [[square(0, 0, HALF, ANG)]];
const rand = rng(79);

// ---- Heights (metres above the carriageway) --------------------------------------------------------------------
const FLOOR = 0.3; // pavements, thresholds and floors: a step above the carriageway
const EAVE = { A: FLOOR + 6.9, B: FLOOR + 4.5, C: FLOOR + 7.0 }; // two storeys on the main streets, one behind, the baths
const SLOPE = 0.3, CAP = { A: 3.6, B: 3.6, C: 5 };
const SHOP_HEAD = FLOOR + 2.9, DOOR_HEAD = FLOOR + 2.7, GARDEN_WALL = FLOOR + 2.2;

// ---- Streets -----------------------------------------------------------------------------------------------------
// c: half the carriageway, f: half the width from front to front (measured from OpenStreetMap's kerbs and wall ends).
const widths = (name) => /Abbondanza/.test(name) ? { cls: 'main', c: 2.1, f: 4.6 } : /Stabiana/.test(name) ? { cls: 'main', c: 2.3, f: 4.2 }
  : /^Via /.test(name) ? { cls: 'street', c: 1.8, f: 3.3 } : { cls: 'lane', c: 1.3, f: 2.5 };
const streets = D.streets.map((s) => ({ ...s, ...widths(s.name) }));
const facadeBuf = union(...streets.map((s) => bufferLine(s.pts, s.f)));
const carriage = inter(union(...streets.map((s) => bufferLine(s.pts, s.c))), AREA);
const blocks = diff(AREA, facadeBuf).filter((p) => mpArea([p]) > 25);
const sidewalks = diff(inter(facadeBuf, AREA), carriage);
const SS = [];
for (const s of streets) for (let i = 1; i < s.pts.length; i++) SS.push({ a: s.pts[i - 1], b: s.pts[i], s });
const sIdx = new SegIndex(SS.map((x) => [x.a, x.b]), 6);
const nearStreet = (p, r = 9) => { const n = sIdx.near(p, r); return n ? { ...n, st: SS[n.i].s, seg: SS[n.i] } : null; };

// ---- Places: OpenStreetMap's named houses, shops and public buildings ---------------------------------------------
const KIND = [
  [/Terme|Baths/i, 'baths'], [/Thermopolium|Caupona|Popina/i, 'bar'], [/Hospitium/i, 'inn'], [/Panificio|Pistrinum|Bakery/i, 'bakery'],
  [/Fullonica/i, 'fullery'], [/Lares|Compital/i, 'shrine'], [/Tempio|Temple/i, 'temple'], [/Stable|Stabulum/i, 'stable'],
  [/Officina|Workshop/i, 'workshop'], [/Bottega|Shop|Taberna/i, 'shop'], [/Casa|House|Domus/i, 'house'],
];
const kindOf = (name) => (KIND.find(([re]) => re.test(name)) ?? [null, null])[1];
const addrOf = (name) => (name.match(/\(([IVX]+[.\s]+\d+\.\d+)/) ?? [])[1]?.replace(/\s+/, '.') ?? null;
const centroid = (r) => { let x = 0, y = 0; const n = r.length - (r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1] ? 1 : 0); for (let i = 0; i < n; i++) { x += r[i][0]; y += r[i][1]; } return [x / n, y / n]; };
const places = [];
for (const p of D.places) {
  const kind = kindOf(p.name);
  if (!kind) continue;
  const ring = p.poly[0][0] === p.poly.at(-1)[0] && p.poly[0][1] === p.poly.at(-1)[1] ? p.poly : [...p.poly, p.poly[0]];
  const inArea = inter([[ring]], AREA);
  if (!inArea.length) continue;
  places.push({ id: p.id, name: p.name, en: p.en, q: p.q, kind, addr: addrOf(p.name), poly: ring, mp: inArea, at: centroid(inArea[0][0]), area: mpArea([[ring]]) });
}
for (const p of D.points) {
  if (!p.name) continue;
  const kind = kindOf(p.name);
  if (!kind) continue;
  if (places.some((q) => q.addr && q.addr === addrOf(p.name))) continue;
  places.push({ id: p.id, name: p.name, en: p.en, q: p.q, kind, addr: addrOf(p.name), point: p.at, at: p.at });
}
const bathsPlace = places.find((p) => p.kind === 'baths');
const placeAt = (pt) => places.find((p) => p.poly && inPoly(pt, [p.poly])) ?? places.filter((p) => p.point && Math.hypot(p.point[0] - pt[0], p.point[1] - pt[1]) < 4.5).sort((a, b) => Math.hypot(a.point[0] - pt[0], a.point[1] - pt[1]) - Math.hypot(b.point[0] - pt[0], b.point[1] - pt[1]))[0] ?? null;

// ---- OpenStreetMap's walls, inside the blocks ----------------------------------------------------------------------
const osmWalls = [];
D.walls.forEach((w, k) => { for (const l of clipLine(w.pts, blocks)) osmWalls.push({ pts: l, seed: Math.floor(hash(k, 7) * 255) }); });
const osmSegs = [];
for (const w of osmWalls) for (let i = 1; i < w.pts.length; i++) osmSegs.push([w.pts[i - 1], w.pts[i]]);
const osmIdx = new SegIndex(osmSegs, 4);

// ---- Street fronts: the block edges along the streets, cut into units between the walls that meet them -------------
const runs = [];
for (const poly of blocks) {
  const ring = poly[0];
  const E = [];
  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1], b = ring[i], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const n = nearStreet(m, 9);
    const onCut = segDist(m, ...AREA[0][0].slice(0, 2)).d < 0.05 || edges(AREA).some(([p, q]) => segDist(m, p, q).d < 0.05);
    let k = 'cut', st = null;
    if (!onCut && n && Math.abs(n.d - n.st.f) < 1.2) { k = 'front'; st = n.st; }
    else if (!onCut && n && n.d < n.st.f + 1.6) { k = 'front'; st = n.st; }
    E.push({ a, b, k, st });
  }
  // Start at a change, then gather runs of the same kind and street.
  let s0 = E.findIndex((e, i) => { const p = E[(i - 1 + E.length) % E.length]; return p.k !== e.k || p.st !== e.st; });
  if (s0 < 0) s0 = 0;
  let cur = null;
  for (let j = 0; j < E.length; j++) {
    const e = E[(s0 + j) % E.length];
    if (!cur || cur.k !== e.k || cur.st !== e.st) runs.push((cur = { k: e.k, st: e.st, pts: [e.a, e.b], poly }));
    else cur.pts.push(e.b);
  }
}
// Arc length along a run, and the nearest point of it.
// The front walls' line (v0.87.1, as in build-city.mjs): the run without its steps of a few centimetres, each of which
// was a sliver of wall turned to the light, a bright line up the front. Its ends and its true corners stay, and so do
// the distances along it that place the shops and doors: only the walls are straight.
function straightRun(pts, tol = 0.2) {
  const keep = pts.map((_, i) => i === 0 || i === pts.length - 1);
  const far = (i0, i1) => { let best = tol, bi = -1; for (let i = i0 + 1; i < i1; i++) { const d = segDist(pts[i], pts[i0], pts[i1]).d; if (d > best) { best = d; bi = i; } } if (bi > 0) { keep[bi] = true; far(i0, bi); far(bi, i1); } };
  far(0, pts.length - 1);
  return pts.map((_, i) => i).filter((i) => keep[i]);
}
function runGeom(r) { const S = [0]; for (let i = 1; i < r.pts.length; i++) S.push(S[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1])); r.S = S; r.L = S.at(-1); r.K = straightRun(r.pts); }
function project(r, p) { let best = null; for (let i = 1; i < r.pts.length; i++) { const sd = segDist(p, r.pts[i - 1], r.pts[i]); if (!best || sd.d < best.d) best = { d: sd.d, s: r.S[i - 1] + sd.t * (r.S[i] - r.S[i - 1]), i }; } return best; }
function pointAt(r, s) { for (let i = 1; i < r.pts.length; i++) if (s <= r.S[i] + 1e-9 || i === r.pts.length - 1) { const t = (s - r.S[i - 1]) / ((r.S[i] - r.S[i - 1]) || 1); const a = r.pts[i - 1], b = r.pts[i]; const d = [(b[0] - a[0]) / ((r.S[i] - r.S[i - 1]) || 1), (b[1] - a[1]) / ((r.S[i] - r.S[i - 1]) || 1)]; return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d, i }; } }
function inwardAt(r, s) { const { p, d } = pointAt(r, s); const n = [-d[1], d[0]]; const probe = [p[0] + n[0] * 0.8, p[1] + n[1] * 0.8]; return inMP(probe, [r.poly]) ? n : [-n[0], -n[1]]; }
for (const r of runs) runGeom(r);

const M = new Meshes();
const shops = [];   // where people stop: in front of an opening
const genWalls = []; // rule-made walls, for both views
const units = [];

for (const r of runs.filter((x) => x.k === 'front' && x.L > 0.6)) {
  // Where OpenStreetMap's walls meet the front (party walls), and where its walls run along it (fronts it maps).
  const anchors = [0, r.L], covered = [];
  for (const w of osmWalls) for (const [end, nxt] of [[w.pts[0], w.pts[1]], [w.pts.at(-1), w.pts.at(-2)]]) {
    const pr = project(r, end);
    if (!pr || pr.d > 1.3) continue;
    const { d } = pointAt(r, pr.s);
    const wl = Math.hypot(nxt[0] - end[0], nxt[1] - end[1]) || 1;
    const cosA = Math.abs(((nxt[0] - end[0]) * d[0] + (nxt[1] - end[1]) * d[1]) / wl);
    if (cosA < 0.7) anchors.push(pr.s);
  }
  for (const [a, b] of osmSegs) {
    const pa = project(r, a), pb = project(r, b);
    if (pa.d < 1.3 && pb.d < 1.3 && Math.abs(pa.s - pb.s) > 0.5) covered.push([Math.min(pa.s, pb.s), Math.max(pa.s, pb.s)]);
  }
  anchors.sort((x, y) => x - y);
  const A = [];
  for (const s of anchors) if (!A.length || s - A.at(-1) > 0.9) A.push(s); else A[A.length - 1] = (A.at(-1) + s) / 2;
  A[0] = 0; A[A.length - 1] = r.L;
  // Long stretches with no wall meeting them: shop-sized units, with party walls made by rule.
  const cuts = [];
  for (let i = 1; i < A.length; i++) {
    const w = A[i] - A[i - 1];
    const n = w > 6.6 ? Math.round(w / 5.0) : 1;
    for (let k = 0; k < n; k++) cuts.push({ s0: A[i - 1] + (w * k) / n, s1: A[i - 1] + (w * (k + 1)) / n, genL: k > 0, genR: k < n - 1 });
  }
  for (const u of cuts) {
    const w = u.s1 - u.s0;
    const cov = covered.reduce((s, [a, b]) => s + Math.max(0, Math.min(b, u.s1) - Math.max(a, u.s0)), 0);
    const mid = (u.s0 + u.s1) / 2;
    const { p: mp } = pointAt(r, mid);
    const nin = inwardAt(r, mid);
    const probe = [mp[0] + nin[0] * 2.5, mp[1] + nin[1] * 2.5];
    const place = placeAt(probe);
    units.push({ r, ...u, w, mid, mp, nin, place, osmFront: cov > 0.7 * w });
  }
}
// One door per house, the unit nearest the middle of its front; the baths' door on Via dell'Abbondanza.
for (const pl of places.filter((p) => p.kind === 'house' || p.kind === 'baths')) {
  const us = units.filter((u) => u.place === pl && (pl.kind !== 'baths' || /Abbondanza/.test(u.r.st.name)));
  if (!us.length) continue;
  us.sort((a, b) => Math.hypot(a.mp[0] - pl.at[0], a.mp[1] - pl.at[1]) - Math.hypot(b.mp[0] - pl.at[0], b.mp[1] - pl.at[1]));
  us[0].door = true;
}
for (const u of units) {
  const k = u.place?.kind;
  if (u.door) u.use = u.place.kind === 'baths' ? 'bathsdoor' : 'door';
  else if (k === 'house') u.use = u.w > 3.2 && rand() < 0.5 ? 'shop' : 'blank';
  else if (k === 'baths') u.use = 'shop';
  else if (k && k !== 'temple') u.use = k;
  else {
    const x = rand();
    u.use = u.r.st.cls === 'main' ? (x < 0.72 ? 'shop' : x < 0.9 ? 'door' : 'blank') : (x < 0.35 ? 'shop' : x < 0.75 ? 'door' : 'blank');
  }
  if (u.w < 1.6) u.use = 'blank';
  if (u.use === 'shop' && u.r.st.cls === 'main' && !u.place && rand() < 0.12) u.use = 'bar';
  if (u.use === 'shop' && rand() < 0.08 && !u.place) u.use = 'workshop';
}

// ---- Courtyards and gardens: open to the sky ------------------------------------------------------------------------
const courts = []; // {mp, kind: 'compluvium' | 'peristyle' | 'garden' | 'pool', cols: [[x, y]], basin?, palaestra?, nat?}
const rect = (o, f, l, d0, d1, l0, l1) => [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]].map(([a, b]) => { const d = d0 + (d1 - d0) * b, q = l0 + (l1 - l0) * a; return [o[0] + f[0] * d + l[0] * q, o[1] + f[1] * d + l[1] * q]; })];
// OpenStreetMap's grass and gardens inside the ruins: the baths' exercise court, gardens.
for (const o of D.opens) {
  const mp = inter([[o.poly]], blocks);
  if (!mp.length || mpArea(mp) < 20) continue;
  const inBaths = bathsPlace && inPoly(centroid(o.poly), [bathsPlace.poly]);
  courts.push({ mp, kind: inBaths ? 'peristyle' : 'garden', src: 'osm', cols: [], palaestra: inBaths });
}
// An atrium (its opening in the roof) and, in large houses, a garden with columns, placed by rule.
for (const pl of places.filter((p) => p.kind === 'house' && p.poly && p.area > 140)) {
  const door = units.find((u) => u.place === pl && u.door);
  let o, f;
  if (door) { o = door.mp; f = door.nin; }
  else {
    let best = null;
    for (const r of runs.filter((x) => x.k === 'front')) { const pr = project(r, pl.at); if (!best || pr.d < best.pr.d) best = { r, pr }; }
    if (!best) continue;
    o = pointAt(best.r, best.pr.s).p; f = inwardAt(best.r, best.pr.s);
  }
  const l = [-f[1], f[0]];
  const pr = pl.poly.map((p) => [(p[0] - o[0]) * f[0] + (p[1] - o[1]) * f[1], (p[0] - o[0]) * l[0] + (p[1] - o[1]) * l[1]]);
  const Dm = Math.max(...pr.map((p) => p[0])), l0 = Math.min(...pr.map((p) => p[1])), l1 = Math.max(...pr.map((p) => p[1]));
  const W = l1 - l0;
  if (Dm < 9 || W < 6) continue;
  // Inside the house, and inside the part of the town that is modelled (a house can run past its edge).
  const inner = inter(grow([[pl.poly]], -1.6), blocks);
  const dc = Math.max(5.5, Math.min(10, 0.3 * Dm)), od = Math.max(2.2, Math.min(4, 0.14 * Dm)), ow = Math.max(2.2, Math.min(4.5, 0.2 * W));
  const lc = Math.max(l0 + ow / 2 + 2, Math.min(l1 - ow / 2 - 2, 0));
  const comp = [rect(o, f, l, dc - od / 2, dc + od / 2, lc - ow / 2, lc + ow / 2)];
  if (mpArea(inter(comp, inner)) > 0.95 * mpArea(comp)) courts.push({ mp: inter(comp, blocks), kind: 'compluvium', src: 'rule', cols: [], basin: { o, f, l, d0: dc - od / 2, d1: dc + od / 2, l0: lc - ow / 2, l1: lc + ow / 2 } });
  if (Dm > 22 && W > 10) {
    const g0 = Math.max(dc + od / 2 + 6, 0.58 * Dm), g1 = Math.min(Dm - 1.5, g0 + Math.min(18, 0.4 * Dm));
    const gl0 = l0 + 0.14 * W + 1.6, gl1 = l1 - 0.14 * W - 1.6;
    if (g1 - g0 > 6 && gl1 - gl0 > 5) {
      const open = [rect(o, f, l, g0 + 2.2, g1, gl0 + 2.2, gl1 - 2.2)];
      const mp = inter(open, inner);
      if (mpArea(mp) > 0.8 * mpArea(open)) {
        const cols = [];
        const addLine = (pa, pb) => { const L = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]); const n = Math.max(2, Math.round(L / 2.6)); for (let k = 0; k <= n; k++) cols.push([pa[0] + ((pb[0] - pa[0]) * k) / n, pa[1] + ((pb[1] - pa[1]) * k) / n]); };
        const P = (d, q) => [o[0] + f[0] * d + l[0] * q, o[1] + f[1] * d + l[1] * q];
        addLine(P(g0 + 2.2, gl0 + 2.2), P(g0 + 2.2, gl1 - 2.2));
        addLine(P(g0 + 2.2 + 2.6, gl0 + 2.2), P(g1 - 1.2, gl0 + 2.2));
        addLine(P(g0 + 2.2 + 2.6, gl1 - 2.2), P(g1 - 1.2, gl1 - 2.2));
        courts.push({ mp, kind: 'peristyle', src: 'rule', cols });
      }
    }
  }
}
// The palaestra's colonnade: columns along its edges. v0.85.0: the baths' exercise court is sanded, and along its west
// side, where the building goes on beyond it, the swimming pool (natatio) lies open to the sky, with no columns.
let natatioOf = null;
for (const c of courts.filter((x) => x.kind === 'peristyle' && x.src === 'osm')) {
  const pool = c.palaestra ? natatio(c.mp, inter(grow([[bathsPlace.poly]], -0.6), blocks)) : null;
  if (pool) { natatioOf = pool; courts.push({ mp: pool.zone, kind: 'pool', src: 'rule', cols: [], nat: pool.nat }); }
  for (const [a, b] of edges(c.mp)) { if (pool && a === pool.side[0] && b === pool.side[1]) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.max(1, Math.round(L / 3)); for (let k = 0; k < n; k++) c.cols.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
}
// Deep inside the blocks, far from any street and outside the houses we know: gardens (about a tenth of the town was
// gardens and small vineyards).
{
  const fronts = runs.filter((x) => x.k === 'front');
  const band = union(...fronts.map((r) => bufferLine(r.pts, 15)));
  const known = union(...places.filter((p) => p.poly && (p.kind === 'house' || p.kind === 'baths')).map((p) => [[p.poly]]), ...courts.map((c) => c.mp));
  const deep = diff(diff(blocks, band), known);
  for (const poly of deep) { const g = grow([poly], -0.6); if (mpArea(g) > 30) courts.push({ mp: g, kind: 'garden', src: 'rule', cols: [] }); }
}
// Nothing outside the modelled part of the town (a house running past its edge once left a colonnade in the fields).
{
  const near = grow(blocks, 0.5);
  for (const c of courts) for (const p of [...c.cols, ...(c.basin ? [c.basin.o] : [])]) if (!inMP(p, near)) throw new Error(`a ${c.kind} outside the model at ${p.map((v) => v.toFixed(1))}`);
}
const open = union(...courts.map((c) => c.mp));
const covered = diff(blocks, open);
const mainFronts = runs.filter((x) => x.k === 'front' && x.st.cls === 'main');
const zoneA = inter(covered, union(...mainFronts.map((r) => bufferLine(r.pts, 6.6))));
const zoneC = bathsPlace ? diff(inter(covered, [[bathsPlace.poly]]), zoneA) : [];
const zoneB = diff(diff(covered, zoneA), zoneC);
const fields = [];
const roofs = { A: zoneA, B: zoneB, C: zoneC };
for (const [k, z] of Object.entries(roofs)) if (z.length) fields.push({ k, z, f: roofField(z, { eave: EAVE[k], slope: SLOPE, cap: CAP[k] }) });
const roofAt = (p) => { for (const F of fields) if (inMP(p, F.z)) return F.f.at(p).h; return null; };
const courtAt = (p) => courts.find((c) => inMP(p, c.mp)) ?? null;

// ---- How sure, and today's heights -----------------------------------------------------------------------------------
const SURE = { survives: 0, recorded: 1, similar: 2, imagined: 3 };
// Today's height of a wall: what survives, an estimate (higher along the main streets, where the fronts were
// excavated with care and partly restored).
const survives = (seed, front) => (s) => FLOOR + (front ? 2.4 : 0.9) + noise1(s / 2.7, seed) * (front ? 2.2 : 2.3) + (noise1(s * 1.7, seed + 9) - 0.5) * 0.35;

// ---- Walls -----------------------------------------------------------------------------------------------------------
const wallTop = (a, b) => (s) => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]];
  const p = [a[0] + d[0] * s, a[1] + d[1] * s];
  const h1 = roofAt([p[0] + n[0] * 0.35, p[1] + n[1] * 0.35]), h2 = roofAt([p[0] - n[0] * 0.35, p[1] - n[1] * 0.35]);
  const h = Math.max(h1 ?? 0, h2 ?? 0);
  return h > 0 ? h : GARDEN_WALL;
};
// OpenStreetMap's walls.
for (const w of osmWalls) {
  let u0 = hash(w.seed, 3) * 30;
  // The bends (v0.87.1): the next piece each way long enough to be drawn.
  const P = w.pts, dirs = P.slice(1).map((q, i) => { const l = Math.hypot(q[0] - P[i][0], q[1] - P[i][1]); return l < 0.05 ? null : [(q[0] - P[i][0]) / l, (q[1] - P[i][1]) / l]; });
  const round = Math.hypot(P[0][0] - P.at(-1)[0], P[0][1] - P.at(-1)[1]) < 0.01 ? dirs.filter(Boolean) : [];
  for (let i = 1; i < w.pts.length; i++) {
    const a = w.pts[i - 1], b = w.pts[i];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // A wall along a street front: its street side is an outside wall.
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const ns = nearStreet(m, 9);
    const front = !!ns && Math.abs(ns.d - ns.st.f) < 1.4;
    let mats = ['plaster-in', 'plaster-in'], faces = [1, 1];
    if (front) {
      const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]];
      const leftOut = !inMP([m[0] + n[0] * 0.6, m[1] + n[1] * 0.6], blocks);
      mats = leftOut ? ['plaster-out', 'plaster-in'] : ['plaster-in', 'plaster-out']; faces = leftOut ? [0, 1] : [1, 0];
    }
    const D0 = dirs[i - 1], before = dirs.slice(0, i - 1).filter(Boolean).at(-1) ?? round.at(-1), after = dirs.slice(i).find(Boolean) ?? round[0];
    const mitre = D0 ? [before ? halfTurn(before, D0) : 0, after ? halfTurn(D0, after) : 0, 0] : undefined;
    const surv = survives(w.seed + i, front);
    const sv = (s) => surv(u0 + s);
    wall(M, a, b, { t: 0.45, base: FLOOR, top: wallTop(a, b), survive: sv, certLow: SURE.survives, certHigh: SURE.similar, mats, faces, seed: w.seed, layer: 'then', u0, tuck: 0.03, mitre });
    wall(M, a, b, { t: 0.45, base: FLOOR, top: sv, cert: SURE.survives, mats: ['ruin', 'ruin'], faces: [1, 1], seed: w.seed, layer: 'now', u0, aux: front ? 1 : 0, mitre });
    u0 += L;
  }
}
// The fronts, unit by unit: walls with shop openings, doors and upper windows.
const FRONTS = { rafters: 0, antefixes: 0, balconies: 0, notices: 0 };
function frontWall(u) {
  const r = u.r;
  const st = r.st;
  const two = st.cls === 'main';
  const ops = [];
  const w = u.w;
  // (v0.87.0) The pavement's width in front; choices made from a hash of the place, not the build's random sequence.
  const walk = st.f - st.c - 0.25;
  const hr = (k) => hash(u.mp[0], u.mp[1], k);
  // A wooden balcony over the pavement on some two-storey fronts; its windows are doors onto it.
  u.balcony = two && w > 4.2 && walk > 1.2 && hr(5) < 0.25;
  if (['shop', 'bar', 'bakery', 'fullery', 'workshop', 'inn', 'stable', 'shrine'].includes(u.use) && w >= 1.9) {
    // Some shops closed, their boards up (none of OpenStreetMap's named ones: they are shown with what they held).
    u.shut = (u.use === 'shop' || u.use === 'workshop') && !u.place && hr(6) < 0.12;
    ops.push({ t0: 0.45, t1: w - 0.45, sill: FLOOR, head: SHOP_HEAD, kind: 'shop', shut: u.shut });
  } else if (u.use === 'door' || u.use === 'bathsdoor') {
    const dw = Math.min(u.use === 'bathsdoor' ? 2.2 : 1.5, w - 0.7);
    // A house's own door between pilasters of tufa, now and then a bench beside it for those waiting.
    ops.push({ t0: (w - dw) / 2, t1: (w + dw) / 2, sill: FLOOR, head: DOOR_HEAD, kind: 'door', frame: !!u.door && hr(7) < 0.6, bench: !!u.door && walk > 1.05 && hr(8) < 0.4 });
  }
  if (two && w > 2.2) { // the upper floor's small windows
    const nW = Math.max(1, Math.floor(w / 3.2));
    for (let k = 0; k < nW; k++) {
      const c = (w * (k + 0.5)) / nW;
      if (u.balcony && c > 0.9 && c < w - 0.9) ops.push({ t0: c - 0.45, t1: c + 0.45, sill: FLOOR + 4.05, head: FLOOR + 6.0, kind: 'updoor' });
      else ops.push({ t0: c - 0.35, t1: c + 0.35, sill: FLOOR + 4.1, head: FLOOR + 5.0, kind: 'window' });
    }
  }
  u.ops = ops;
  let longest = null;
  // Along the run's segments between s0 and s1.
  const seed = Math.floor(hash(u.mp[0], u.mp[1]) * 255);
  for (let i = 1; i < r.K.length; i++) {
    const k0 = r.K[i - 1], k1 = r.K[i];
    const a0 = Math.max(u.s0, r.S[k0]), a1 = Math.min(u.s1, r.S[k1]);
    if (a1 - a0 < 0.05) continue;
    const on = (s) => { const t = (s - r.S[k0]) / (r.S[k1] - r.S[k0]); return [0, 1].map((c) => r.pts[k0][c] + (r.pts[k1][c] - r.pts[k0][c]) * t); };
    const A = on(a0), B = on(a1);
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]), sc = L / (a1 - a0); // a little shorter than along the steps
    const d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], n = [-d[1], d[0]];
    const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    const leftIn = inMP([m[0] + n[0] * 0.6, m[1] + n[1] * 0.6], blocks);
    // The wall stands just inside the block: its outer face on the front line.
    const off = leftIn ? 0.25 : -0.25;
    const a = [A[0] + n[0] * off, A[1] + n[1] * off], b = [B[0] + n[0] * off, B[1] + n[1] * off];
    const local = ops.map((q) => ({ ...q, t0: (q.t0 + u.s0 - a0) * sc, t1: (q.t1 + u.s0 - a0) * sc })).filter((q) => q.t1 > 0 && q.t0 < L).map((q) => ({ ...q, t0: Math.max(0, q.t0), t1: Math.min(L, q.t1) }));
    const mats = leftIn ? ['plaster-in', 'plaster-out'] : ['plaster-out', 'plaster-in'], faces = leftIn ? [1, 0] : [0, 1];
    const top = wallTop(a, b);
    const surv = survives(seed, true);
    wall(M, a, b, { t: 0.5, base: FLOOR, top, openings: local, mats, faces, seed, layer: 'then', cert: SURE.imagined, u0: a0, lintel: 'wood', aux: two ? 1 : 0, tuck: 0.03, trim: leftIn ? [0.03, 0] : [0, 0.03] });
    // (v0.87.0, ../facade.mjs) What fills the openings, and the eaves over the street. The thresholds survive: both views.
    const F = frontFrame(a, d, leftIn ? [-n[0], -n[1]] : n, 0.25);
    const fs = fillOpenings(M, F, local, { floor: FLOOR, seed, cert: SURE.imagined, layer: 'then', thresholdLayer: 'both', L, benchCert: SURE.similar });
    for (const k in fs) FRONTS[k] = (FRONTS[k] ?? 0) + fs[k];
    const hIn = roofAt(F.P(L / 2, 0.2));
    if (hIn !== null) {
      const ev = eaves(M, F, 0, L, { h: hIn - SLOPE * 0.05, tEdge: 0.25, over: 0.45, slope: SLOPE, seed, cert: SURE.similar });
      FRONTS.rafters += ev.rafters; FRONTS.antefixes += ev.antefixes;
    }
    if (!longest || L > longest.L) longest = { F, L, a0, h: hIn };
    // Today: fronts survive, lower; the wooden lintels of the wide shop openings burnt, and the windows above are gone
    // with the upper floor.
    wall(M, a, b, { t: 0.5, base: FLOOR, top: (s) => Math.min(surv(a0 + s), FLOOR + 3.4), openings: local.filter((q) => q.kind !== 'window').map((q) => (q.kind === 'shop' ? { ...q, head: 99 } : q)), mats: ['ruin', 'ruin'], faces: [1, 1], seed, layer: 'now', cert: SURE.imagined, u0: a0, aux: 1 });
  }
  // A balcony along the unit's front; a painted notice on a bare one (most of them along Via dell'Abbondanza).
  if (longest && longest.L > 3) {
    const { F, L, a0, h } = longest;
    if (u.balcony && h !== null && Math.abs(L - w) < 0.3) {
      drawBalcony(M, F, 0.35, L - 0.35, { hB: FLOOR + 3.9, depth: Math.min(1.15, walk - 0.1), eave: h - SLOPE * 0.05, seed, cert: SURE.similar });
      FRONTS.balconies++;
    }
    if (u.use === 'blank' && w > 2.2 && hr(9) < 0.6) {
      const W = Math.min(L - 0.7, 1.6 + hr(10) * 1.3), H = 0.9 + hr(11) * 0.45, h0 = FLOOR + 1.6 + hr(12) * 0.25;
      notice(M, F, L / 2, W, H, h0, { seed, cert: SURE.similar });
      FRONTS.notices++;
    }
    void a0;
  }
  // Party walls made by rule on long fronts, and the back wall of a rule-made shop.
  for (const [side, s] of [[u.genL, u.s0], [u.genR, u.s1]]) {
    if (!side || (side === u.genR && s === u.s1 && false)) continue;
    const { p } = pointAt(r, s);
    const nin = inwardAt(r, s);
    const a = [p[0] + nin[0] * 0.5, p[1] + nin[1] * 0.5], b = [p[0] + nin[0] * 5.6, p[1] + nin[1] * 5.6];
    if (osmIdx.near([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 0.8)) continue;
    if (!inMP(b, blocks)) continue;
    genWalls.push({ a, b, seed });
  }
}
const doneParty = new Set();
for (const u of units) if (!u.osmFront) frontWall(u);
console.log('fronts', FRONTS);
for (const g of genWalls) {
  const k = `${g.a[0].toFixed(1)},${g.a[1].toFixed(1)}`;
  if (doneParty.has(k)) continue;
  doneParty.add(k);
  wall(M, g.a, g.b, { t: 0.4, base: FLOOR, top: wallTop(g.a, g.b), mats: ['plaster-in', 'plaster-in'], faces: [1, 1], seed: g.seed, layer: 'then', cert: SURE.imagined, tuck: 0.03 });
  wall(M, g.a, g.b, { t: 0.4, base: FLOOR, top: () => FLOOR + 0.5, mats: ['ruin', 'ruin'], faces: [1, 1], seed: g.seed, layer: 'now', cert: SURE.imagined });
}
// Walls under the roofs' edges inside the blocks: where the two-storey fronts meet lower roofs, around gardens, and
// along the edge of the model.
const roofEdgeWalls = (z, eaveKey) => {
  const drawn = []; // first which of them stand, then each with its bends to the next (v0.87.1)
  for (const [a, b] of edges(z)) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.3) continue;
    const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]];
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const pIn = [m[0] + n[0] * 0.4, m[1] + n[1] * 0.4], pOut = [m[0] - n[0] * 0.4, m[1] - n[1] * 0.4];
    const zin = inMP(pIn, z) ? pIn : pOut, zout = zin === pIn ? pOut : pIn;
    if (!inMP(zout, blocks)) { if (inMP(zout, AREA) || !edges(AREA).some(([p, q]) => segDist(m, p, q).d < 0.3)) continue; }
    const ct = courtAt(zout);
    if (ct && (ct.kind === 'compluvium' || ct.kind === 'peristyle')) continue;
    if (osmIdx.near(m, 0.7)) continue;
    // Facing a lower roof or a garden: a wall up to this roof. Facing a higher roof: that one's wall does it.
    const hOut = roofAt(zout);
    if (hOut !== null && hOut >= EAVE[eaveKey] - 0.01) continue;
    const off = zin === pIn ? 0.2 : -0.2;
    const aa = [a[0] + n[0] * off, a[1] + n[1] * off], bb = [b[0] + n[0] * off, b[1] + n[1] * off];
    drawn.push({ a, b, d, aa, bb, off, seed: Math.floor(hash(m[0], m[1]) * 255) });
  }
  const at = (p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`, from = new Map(drawn.map((w) => [at(w.a), w])), to = new Map(drawn.map((w) => [at(w.b), w]));
  for (const w of drawn) {
    const p = to.get(at(w.a)), q = from.get(at(w.b));
    const mitre = [p && p.off === w.off ? halfTurn(p.d, w.d) : 0, q && q.off === w.off ? halfTurn(w.d, q.d) : 0, w.off];
    wall(M, w.aa, w.bb, { t: 0.4, base: FLOOR, top: wallTop(w.aa, w.bb), mats: ['plaster-in', 'plaster-in'], faces: [1, 1], seed: w.seed, layer: 'then', cert: SURE.imagined, caps: false, mitre });
  }
};
for (const F of fields) roofEdgeWalls(F.z, F.k);

// ---- Roofs -------------------------------------------------------------------------------------------------------------
for (const F of fields) roof(M, F.z, { field: F.f, eave: EAVE[F.k], slope: SLOPE, cap: CAP[F.k], mat: 'roof', layer: 'then', cert: SURE.similar, seed: F.k.charCodeAt(0) });
// The baths' round cold room (v0.85.0): where their halls are widest, its drum up through the roof, a cone of tiles
// with an opening at the top.
let roundRoom = 0;
if (zoneC.length) {
  const zE = edges(zoneC), xs = zoneC.flatMap((p) => p[0].map((v) => v[0])), ys = zoneC.flatMap((p) => p[0].map((v) => v[1]));
  let rc = null, rd = 0;
  for (let x = Math.min(...xs) + 2; x < Math.max(...xs); x += 1.5) for (let y = Math.min(...ys) + 2; y < Math.max(...ys); y += 1.5) {
    if (!inMP([x, y], zoneC)) continue;
    const dd = Math.min(...zE.map(([a, b]) => segDist([x, y], a, b).d));
    if (dd > rd) { rd = dd; rc = [x, y]; }
  }
  if (rc && rd > 4) {
    const r = Math.min(5.5, rd - 1.5), seed = Math.floor(rand() * 255);
    // (Over the roof round it, wherever that is highest.)
    let hr = EAVE.C;
    for (let k = 0; k < 16; k++) { const th = (Math.PI * k) / 8; hr = Math.max(hr, roofAt([rc[0] + Math.cos(th) * (r + 0.4), rc[1] + Math.sin(th) * (r + 0.4)]) ?? EAVE.C); }
    const top = hr + 1.6, rise = (r - 0.4) * 0.42;
    lathe(M, 'plaster-out', 'then', rc, EAVE.C - 1, [[r, 0], [r, top - EAVE.C + 1]], 16, [seed, 0, SURE.similar, 0]);
    lathe(M, 'roof', 'then', rc, top, [[r + 0.35, 0], [0.75, rise]], 16, [seed, 2, SURE.similar, 0]);
    lathe(M, 'plaster-out', 'then', rc, top + rise, [[0.75, 0], [0.75, 0.25]], 10, [seed, 2, SURE.similar, 0]);
    roundRoom = r;
  }
}

// ---- Ground ------------------------------------------------------------------------------------------------------------
// The carriageway: its texture coordinates are the distance from the street's middle (for the ruts) and along it.
const streetUV = (x, y) => { const n = nearStreet([x, y], 12); if (!n) return [0, 0]; const { a, b } = n.seg; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const side = Math.sign((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])); return [side * n.d, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / L]; };
floor(M, carriage, 0, 'paving', 'both', [0, 2, SURE.survives, 0], streetUV);
// (v0.87.0) The paving itself, stone by stone: polygonal blocks of lava 40 cm to a metre across, each the part of the
// street nearer its own middle than any other's (points spread evenly at random, Bridson's way), less a joint of grit, cut off
// at the kerbs; each block a little domed and its own height. The paving survives: both views.
{
  // Each block its own size (r: 45 to 85 cm apart), its cell weighted by it (a power diagram), so big and small lie
  // side by side as in the streets today, not a honeycomb.
  const R0 = 0.4, R1 = 0.9, JOINT = 0.008, pr = rng(1979);
  const reach = grow(carriage, 0.3), near = grow(carriage, 0.2), inside = grow(carriage, -JOINT);
  const xs = carriage.flatMap((p) => p[0].map((v) => v[0])), ys = carriage.flatMap((p) => p[0].map((v) => v[1]));
  const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
  const cs = R0 / Math.SQRT2, gw = Math.ceil((x1 - x0) / cs) + 1, gh = Math.ceil((y1 - y0) / cs) + 1, SR = Math.ceil(R1 / cs);
  const grid = new Int32Array(gw * gh).fill(-1), pts = [], rad = [], active = [];
  const cellOf = (p) => [Math.floor((p[0] - x0) / cs), Math.floor((p[1] - y0) / cs)];
  const ok = (p, r) => {
    if (p[0] < x0 || p[1] < y0 || p[0] > x1 || p[1] > y1) return false;
    const [gx, gy] = cellOf(p);
    for (let j = Math.max(0, gy - SR); j <= Math.min(gh - 1, gy + SR); j++) for (let i = Math.max(0, gx - SR); i <= Math.min(gw - 1, gx + SR); i++) {
      const k = grid[i + j * gw];
      if (k >= 0 && Math.hypot(pts[k][0] - p[0], pts[k][1] - p[1]) < (r + rad[k]) / 2) return false;
    }
    return true;
  };
  const add = (p, r) => { const [gx, gy] = cellOf(p); grid[gx + gy * gw] = pts.length; active.push(pts.length); pts.push(p); rad.push(r); };
  const newR = () => R0 + (R1 - R0) * pr() ** 1.3;
  // Seeds along each street, so every part of the carriageway is reached.
  for (const poly of carriage) for (const [x, y] of poly[0]) { const p = [x + (pr() - 0.5) * 0.2, y + (pr() - 0.5) * 0.2], r = newR(); if (ok(p, r)) add(p, r); }
  while (active.length) {
    const ai = Math.floor(pr() * active.length), k0 = active[ai], p = pts[k0];
    let found = false;
    for (let t = 0; t < 24; t++) {
      const r = newR(), a = pr() * Math.PI * 2, dd = ((r + rad[k0]) / 2) * (1 + pr() * 0.6);
      const q = [p[0] + Math.cos(a) * dd, p[1] + Math.sin(a) * dd];
      if (ok(q, r) && inMP(q, reach)) { add(q, r); found = true; break; }
    }
    if (!found) active.splice(ai, 1);
  }
  const wt = rad.map((r) => (0.5 * r) ** 2);
  // Each point's cell: a square cut down by the half-planes nearer each neighbour (by power), less half a joint.
  const clip = (poly, o, dir, off) => {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const da = (a[0] - o[0]) * dir[0] + (a[1] - o[1]) * dir[1] - off, db = (b[0] - o[0]) * dir[0] + (b[1] - o[1]) * dir[1] - off;
      if (da <= 0) out.push(a);
      if ((da <= 0) !== (db <= 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return out;
  };
  // About a third of the blocks are two cells in one (v0.87.0): longer stones with more sides among the rest, as
  // the old paviors fitted whatever the quarry gave them; without them the cells read as a honeycomb.
  const partner = new Int32Array(pts.length).fill(-1);
  const order = pts.map((_, k) => k);
  for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(pr() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  for (const k of order) {
    if (partner[k] >= 0 || pr() > 0.32) continue;
    const p = pts[k], [gx, gy] = cellOf(p), cand = [];
    for (let j = Math.max(0, gy - 2 * SR - 1); j <= Math.min(gh - 1, gy + 2 * SR + 1); j++) for (let i = Math.max(0, gx - 2 * SR - 1); i <= Math.min(gw - 1, gx + 2 * SR + 1); i++) {
      const m = grid[i + j * gw];
      if (m >= 0 && m !== k && partner[m] < 0 && Math.hypot(pts[m][0] - p[0], pts[m][1] - p[1]) < (rad[k] + rad[m]) * 0.75) cand.push(m);
    }
    if (!cand.length) continue;
    const m = cand[Math.floor(pr() * cand.length)];
    partner[k] = m; partner[m] = k;
  }
  // Each cell; against its partner it is cut on the exact line between them (no joint), so the two share an edge.
  const cellAt = (k) => {
    const p = pts[k], S = R1 * 1.6;
    let cell = [[p[0] - S, p[1] - S], [p[0] + S, p[1] - S], [p[0] + S, p[1] + S], [p[0] - S, p[1] + S]];
    const [gx, gy] = cellOf(p);
    for (let j = Math.max(0, gy - 2 * SR - 1); j <= Math.min(gh - 1, gy + 2 * SR + 1); j++) for (let i = Math.max(0, gx - 2 * SR - 1); i <= Math.min(gw - 1, gx + 2 * SR + 1); i++) {
      const m = grid[i + j * gw];
      if (m < 0 || m === k) continue;
      const q = pts[m], dd = Math.hypot(q[0] - p[0], q[1] - p[1]);
      cell = clip(cell, p, [(q[0] - p[0]) / dd, (q[1] - p[1]) / dd], (dd * dd + wt[k] - wt[m]) / (2 * dd) - (m === partner[k] ? 0 : JOINT));
      if (cell.length < 3) return null;
    }
    return cell;
  };
  // The edge of a cell on the line between k and its partner m: the index i of its first vertex, or -1.
  const sharedEdge = (cell, k, m) => {
    const p = pts[k], q = pts[m], dd = Math.hypot(q[0] - p[0], q[1] - p[1]), dir = [(q[0] - p[0]) / dd, (q[1] - p[1]) / dd];
    const off = (dd * dd + wt[k] - wt[m]) / (2 * dd), on = (v) => Math.abs((v[0] - p[0]) * dir[0] + (v[1] - p[1]) * dir[1] - off) < 1e-6;
    for (let i = 0; i < cell.length; i++) if (on(cell[i]) && on(cell[(i + 1) % cell.length])) return i;
    return -1;
  };
  // Whether every triangle from the vertices' middle to an edge turns the same way (the stone is drawn as that fan).
  // Whether every triangle from a point (by default the vertices' middle) to an edge turns the same way, so the
  // stone can be drawn as that fan. Edges in line with it (where two merged cells meet) are allowed.
  const fans = (ring, at) => {
    let cx = 0, cy = 0;
    for (const v of ring) { cx += v[0]; cy += v[1]; }
    [cx, cy] = at || [cx / ring.length, cy / ring.length];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      if ((a[0] - cx) * (b[1] - cy) - (b[0] - cx) * (a[1] - cy) < -1e-9) return false;
    }
    return true;
  };
  let nStones = 0, nMerged = 0;
  for (let k = 0; k < pts.length; k++) {
    const p = pts[k], m = partner[k];
    if (m >= 0 && m < k) continue; // drawn with its partner
    if (!inMP(p, near) && !(m >= 0 && inMP(pts[m], near))) continue;
    let cell = cellAt(k);
    if (!cell) continue;
    const rings = [];
    if (m >= 0) {
      const cm = cellAt(m), ik = sharedEdge(cell, k, m), im = cm ? sharedEdge(cm, m, k) : -1;
      let joined = null, mid = null;
      const whole = (c) => c && c.every((v) => inMP(v, carriage));
      // Only where neither is cut by a kerb: one stone of two cells, seen whole from the middle of their shared edge.
      if (whole(cell) && whole(cm) && ik >= 0 && im >= 0) {
        // Both counter-clockwise: k round from its edge's far end to its near end, then m likewise.
        const chain = (c, i) => c.slice(i + 1).concat(c.slice(0, i + 1));
        const a = cell[ik], b2 = cell[(ik + 1) % cell.length];
        mid = [(a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2];
        joined = chain(cell, ik).concat(chain(cm, im)).filter((v, i, ar) => Math.hypot(v[0] - ar[(i + 1) % ar.length][0], v[1] - ar[(i + 1) % ar.length][1]) > 1e-4);
        if (!fans(joined, mid)) joined = null;
      }
      if (joined) { stoneIn(joined, mid); nMerged++; }
      else {
        // Not to be one stone after all: each its own, with the joint between them put back.
        const back = (c, a, b) => { const q = pts[b], pa = pts[a], dd = Math.hypot(q[0] - pa[0], q[1] - pa[1]); return clip(c, pa, [(q[0] - pa[0]) / dd, (q[1] - pa[1]) / dd], (dd * dd + wt[a] - wt[b]) / (2 * dd) - JOINT); };
        if (inMP(p, near)) rings.push(back(cell, k, m));
        if (cm && inMP(pts[m], near)) rings.push(back(cm, m, k));
      }
    } else rings.push(cell);
    for (const r of rings) if (r.length >= 3) { stoneIn(r); }
  }
  console.log('paving stones', nStones, 'of', pts.length, 'points;', nMerged, 'of them two cells in one');
  function stoneIn(cell, at) {
    // At the kerbs and the model's edge: cut off.
    let ring = cell;
    if (!cell.every((v) => inMP(v, carriage))) {
      const part = inter([[[...cell, cell[0]]]], inside);
      if (!part.length) return;
      const big = part.reduce((m, q) => (mpArea([q]) > mpArea([m]) ? q : m));
      if (mpArea([big]) < 0.03) return;
      ring = big[0].slice(0, -1);
      // A merged stone cut at the kerb may no longer fan from its middle: then leave it whole as the kerb allows.
      if (!fans(ring)) return;
    }
    stone(M, 'basalt', 'both', ring, -0.02, 0.008 + pr() * 0.01, 0.006 + pr() * 0.01, streetUV, [Math.floor(pr() * 255), 2, SURE.survives, 0], at);
    nStones++;
  }
}
floor(M, sidewalks, FLOOR, 'sidewalk', 'both', [0, 2, SURE.survives, 0]);
// Kerbs: the carriageway's edges where a pavement is beside it.
for (const [a, b] of edges(carriage)) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 0.02) continue;
  const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const left = [m[0] + n[0] * 0.05, m[1] + n[1] * 0.05], right = [m[0] - n[0] * 0.05, m[1] - n[1] * 0.05];
  const outside = inMP(left, carriage) ? right : left;
  if (!inMP(outside, sidewalks)) continue;
  const face = outside === left ? [-n[0], -n[1]] : n;
  quad(M, 'kerb', 'both', [[...a, 0], [...b, 0], [...b, FLOOR], [...a, FLOOR]], [face[0], face[1], 0], [[0, 0], [L, 0], [L, FLOOR], [0, FLOOR]], [0, 2, SURE.survives, 0]);
}
// Floors: in AD 79 beaten floors under the roofs, earth and plants in the gardens, a basin under each atrium's opening;
// today gravel and grass.
floor(M, covered, FLOOR, 'floor', 'then', [0, 2, SURE.similar, 0]);
for (const c of courts) floor(M, c.nat ? diff(c.mp, c.nat) : c.mp, FLOOR, c.kind === 'compluvium' || c.kind === 'pool' ? 'marble' : c.palaestra ? 'sand' : 'garden', 'then', [0, 2, c.src === 'osm' ? SURE.recorded : SURE.imagined, 0]);
floor(M, natatioOf ? diff(blocks, natatioOf.nat) : blocks, FLOOR, 'ruinfloor', 'now', [0, 2, SURE.survives, 0]);
// The baths' pool (v0.85.0): marble sides 1.4 m deep and, in AD 79, the water; today its empty floor.
if (natatioOf) {
  rim(M, natatioOf.nat, FLOOR - 1.4, FLOOR, 'marble', 'both', [0, 1, SURE.recorded, 0], false);
  floor(M, natatioOf.nat, FLOOR - 0.35, 'water', 'then', [0, 2, SURE.recorded, 0]);
  floor(M, natatioOf.nat, FLOOR - 1.4, 'ruinfloor', 'now', [0, 2, SURE.survives, 0]);
}
// The edge of the model: its sides, down into the ground.
rim(M, AREA, -3, 0, 'plinth', 'both', [0, 2, SURE.survives, 0]);
for (const [a, b] of edges(AREA)) for (const l of clipLine([a, b], union(sidewalks, blocks))) {
  const [p, q] = [l[0], l.at(-1)];
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const n = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L];
  const out = inMP([p[0] / 2 + q[0] / 2 + n[0] * 0.1, p[1] / 2 + q[1] / 2 + n[1] * 0.1], AREA) ? [-n[0], -n[1]] : n;
  quad(M, 'plinth', 'both', [[...p, 0], [...q, 0], [...q, FLOOR], [...p, FLOOR]], [out[0], out[1], 0], [[0, 0], [L, 0], [L, FLOOR], [0, FLOOR]], [0, 2, SURE.survives, 0]);
}

// ---- Things in and around the buildings ----------------------------------------------------------------------------------
const crossings = [];
// Stepping stones across the two main streets, on each side of the crossroads: carts passed between them.
{
  const main = streets.filter((s) => s.cls === 'main');
  for (const s of main) {
    const other = main.find((x) => x !== s);
    // The street's direction near the crossing (the origin).
    let best = null;
    for (let i = 1; i < s.pts.length; i++) { const sd = segDist([0, 0], s.pts[i - 1], s.pts[i]); if (!best || sd.d < best.d) best = { ...sd, i }; }
    if (!best || best.d > 2) continue;
    const a = s.pts[best.i - 1], b = s.pts[best.i];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]];
    for (const dir of [1, -1]) {
      const c = [d[0] * dir * (other.f + 1.0), d[1] * dir * (other.f + 1.0)];
      const nS = s.c > 2 ? 3 : 2;
      for (let k = 0; k < nS; k++) {
        const q = (k - (nS - 1) / 2) * (s.c * 2 / nS);
        const p = [c[0] + n[0] * q, c[1] + n[1] * q];
        lathe(M, 'stone', 'both', p, 0, [[0.001, 0], [1, 0], [1, FLOOR], [0.85, FLOOR + 0.02], [0.001, FLOOR + 0.03]], 14, [Math.floor(rand() * 255), 2, SURE.survives, 0], 0.48, 0.3, Math.atan2(d[1], d[0]));
      }
      crossings.push({ a: [c[0] + n[0] * (s.c + 0.9), c[1] + n[1] * (s.c + 0.9)], b: [c[0] - n[0] * (s.c + 0.9), c[1] - n[1] * (s.c + 0.9)] });
    }
  }
}
// What the shops held: counters, jars, mills and ovens, tubs, goods for sale; the crossroads altar.
const props = { counters: 0, mills: 0, ovens: 0, amphorae: 0 };
for (const u of units) {
  if (!u.ops?.length || !['shop', 'bar', 'bakery', 'fullery', 'workshop', 'shrine'].includes(u.use)) continue;
  // A closed shop (v0.87.0): its boards are up, nothing to see.
  if (u.shut) continue;
  const r = u.r;
  const { d } = pointAt(r, u.mid);
  const n = u.nin;
  const ang = Math.atan2(d[1], d[0]);
  const at = (along, depth) => { const { p } = pointAt(r, Math.max(0, Math.min(r.L, u.mid + along))); return [p[0] + n[0] * depth, p[1] + n[1] * depth]; };
  // Only on the model's own ground: a shallow shop at the edge of the modelled part has nothing behind it.
  const inside = (p) => inMP(p, blocks);
  const known = !!u.place && u.place.kind === u.use;
  const cert = known ? SURE.survives : SURE.imagined;
  const seed = Math.floor(rand() * 255);
  const op = u.ops.find((q) => q.kind === 'shop');
  const ow = op ? op.t1 - op.t0 : 0;
  // In front of the opening: where people stop.
  const front = at(0, -1.1).map((v) => Math.round(v * 100) / 100), hours = hoursOf(u.use, front);
  // (With how high the opening is, how far in from there its boards stood, and when it opens and closes.)
  shops.push({ at: front, face: Math.round(Math.atan2(n[1], n[0]) * 100) / 100, kind: u.use, w: Math.round(ow * 10) / 10, ...(hours && ow ? { h: Math.round((op.head - op.sill) * 100) / 100, in: 0.97, hours } : {}) });
  if (u.use === 'bar' && ow > 1.8) {
    const cl = ow - 1.2;
    if (!inside(at(-0.3, 1.75))) continue;
    box(M, 'counter', 'both', at(-0.3, 0.85), FLOOR, cl, 0.6, 0.95, ang, [seed, 2, cert, 0]);
    box(M, 'counter', 'both', at(-0.3 + cl / 2 - 0.3, 1.75), FLOOR, 0.6, 1.2, 0.95, ang, [seed, 2, cert, 0]);
    const nj = Math.max(2, Math.floor(cl / 0.9));
    for (let k = 0; k < nj; k++) lathe(M, 'jar', 'both', at(-0.3 - cl / 2 + (cl * (k + 0.5)) / nj, 0.85), FLOOR + 0.951, [[0.24, 0], [0.24, 0.01]], 12, [seed, 2, cert, 0]);
    props.counters++;
  } else if (u.use === 'bakery') {
    const ov = at(Math.min(1, ow / 4), 4.0);
    if (!inside(at(Math.min(1, ow / 4), 5.2))) continue;
    box(M, 'oven', 'both', ov, FLOOR, 2.4, 2.2, 1.0, ang, [seed, 2, cert, 0]);
    lathe(M, 'oven', 'both', ov, FLOOR + 1.0, [[1.05, 0], [1.0, 0.35], [0.85, 0.7], [0.55, 1.0], [0.001, 1.15]], 16, [seed, 2, cert, 0]);
    props.ovens++;
    const nm = ow > 3.2 ? 2 : 1;
    for (let k = 0; k < nm; k++) {
      const mp = at(nm === 2 ? (k ? 1 : -1) * 1.1 : 0, 2.2);
      lathe(M, 'mill', 'both', mp, FLOOR, [[0.55, 0], [0.55, 0.35], [0.42, 0.45], [0.2, 1.05], [0.001, 1.15]], 14, [seed, 2, cert, 0]);
      lathe(M, 'mill', 'both', mp, FLOOR + 0.7, [[0.5, 0], [0.28, 0.45], [0.5, 0.95], [0.46, 1.0], [0.26, 0.5], [0.0, 0.5]], 14, [seed, 2, cert, 0]);
      props.mills++;
    }
  } else if (u.use === 'fullery') {
    for (let k = 0; k < 3; k++) if (inside(at((k - 1) * 1.1, 3.1))) box(M, 'counter', 'both', at((k - 1) * 1.1, 2.6), FLOOR, 0.95, 0.95, 0.75, ang, [seed, 2, cert, 1]);
  } else if (u.use === 'shrine') {
    // The altar on the pavement against the front, the gods painted above it.
    box(M, 'counter', 'both', at(0, -0.55), FLOOR, 1.1, 0.6, 1.0, ang, [seed, 2, SURE.survives, 0]);
    const p0 = at(-0.9, -0.27), p1 = at(0.9, -0.27);
    quad(M, 'fresco', 'then', [[...p0, FLOOR + 1.2], [...p1, FLOOR + 1.2], [...p1, FLOOR + 2.8], [...p0, FLOOR + 2.8]], [-n[0], -n[1], 0], [[0, 0], [1, 0], [1, 1], [0, 1]], [seed, 0, SURE.similar, 0]);
    quad(M, 'fresco', 'now', [[...p0, FLOOR + 1.2], [...p1, FLOOR + 1.2], [...p1, FLOOR + 2.8], [...p0, FLOOR + 2.8]], [-n[0], -n[1], 0], [[0, 0], [1, 0], [1, 1], [0, 1]], [seed, 0, SURE.survives, 1]);
  } else if (u.use === 'shop' || u.use === 'workshop') {
    if (rand() < 0.4 && ow > 1.8 && inside(at(-ow / 2 + 0.6, 1.9))) { box(M, 'counter', 'both', at(-ow / 2 + 0.6, 1.0), FLOOR, 0.6, 1.6, 0.9, ang, [seed, 2, SURE.imagined, 0]); props.counters++; }
    // Goods: amphorae standing at the back (AD 79 only: nothing portable survived in place).
    const na = Math.floor(rand() * 5);
    // As far back as the shop goes, up to 4.6 m in.
    const back = [4.6, 3.6, 2.6].find((dd) => inside(at(-ow / 2 + 0.5, dd + 0.8)) && inside(at(-ow / 2 + 0.5 + (na - 1) * 0.42, dd + 0.8)));
    if (back == null) continue;
    for (let k = 0; k < na; k++) { lathe(M, 'amphora', 'then', at(-ow / 2 + 0.5 + k * 0.42, back + (k % 2) * 0.3), FLOOR, [[0.001, 0], [0.06, 0.05], [0.17, 0.35], [0.2, 0.6], [0.16, 0.8], [0.06, 0.95], [0.05, 1.08], [0.001, 1.1]], 7, [seed, 2, SURE.imagined, 0]); props.amphorae++; }
  }
}
// The atrium's basin: a stone rim and, in AD 79, rainwater.
for (const c of courts.filter((x) => x.basin)) {
  const { o, f, l, d0, d1, l0, l1 } = c.basin;
  const P = (dd, qq) => [o[0] + f[0] * dd + l[0] * qq, o[1] + f[1] * dd + l[1] * qq];
  const fa = Math.atan2(f[1], f[0]), la = Math.atan2(l[1], l[0]);
  for (const layer of ['then', 'now']) {
    box(M, 'marble', layer, P(d0 + 0.15, (l0 + l1) / 2), FLOOR, l1 - l0, 0.3, 0.22, la, [0, 2, layer === 'now' ? SURE.survives : SURE.imagined, 0]);
    box(M, 'marble', layer, P(d1 - 0.15, (l0 + l1) / 2), FLOOR, l1 - l0, 0.3, 0.22, la, [0, 2, layer === 'now' ? SURE.survives : SURE.imagined, 0]);
    box(M, 'marble', layer, P((d0 + d1) / 2, l0 + 0.15), FLOOR, d1 - d0 - 0.6, 0.3, 0.22, fa, [0, 2, layer === 'now' ? SURE.survives : SURE.imagined, 0]);
    box(M, 'marble', layer, P((d0 + d1) / 2, l1 - 0.15), FLOOR, d1 - d0 - 0.6, 0.3, 0.22, fa, [0, 2, layer === 'now' ? SURE.survives : SURE.imagined, 0]);
  }
  floor(M, [rect(o, f, l, d0 + 0.3, d1 - 0.3, l0 + 0.3, l1 - 0.3)], FLOOR + 0.12, 'water', 'then', [0, 2, SURE.imagined, 0]);
}
// Columns of the colonnades: plastered brick, red below and white above.
for (const c of courts) for (const p of c.cols) {
  const h = (roofAt([p[0] + 0.6, p[1]]) ?? roofAt([p[0] - 0.6, p[1]]) ?? roofAt([p[0], p[1] + 0.6]) ?? roofAt([p[0], p[1] - 0.6]) ?? EAVE.B) - FLOOR - 0.05;
  const seed = Math.floor(rand() * 255);
  const prof = (hh) => [[0.001, 0], [0.3, 0], [0.3, 0.12], [0.22, 0.2], [0.22, hh - 0.25], [0.3, hh - 0.1], [0.3, hh], [0.001, hh]];
  lathe(M, 'column', 'then', p, FLOOR, prof(h), 8, [seed, 2, c.src === 'osm' ? SURE.recorded : SURE.imagined, 0]);
  lathe(M, 'column', 'now', p, FLOOR, prof(Math.min(h, 1.2 + rand() * 3)), 8, [seed, 2, SURE.survives, 0]);
}

// ---- Street life (v0.87.0) ----------------------------------------------------------------------------------------------
// What stood out on the pavements on a working day, none of it found where it stood (nothing portable was): linen
// awnings over some shop fronts on poles at the kerb (holes for such poles survive in some kerbs), baskets of fruit and
// vegetables, loaves outside the bakeries, amphorae of wine and oil by the doors, sacks of grain at the workshops, jugs
// on the bars' counters; carts left in the side streets. Chosen by a hash of the place, so nothing else moves.
const LIFE = { awnings: 0, baskets: 0, loaves: 0, amphorae: 0, sacks: 0, jugs: 0, carts: 0 };
const AMPH = [[0.001, 0], [0.06, 0.05], [0.17, 0.35], [0.2, 0.6], [0.16, 0.8], [0.06, 0.95], [0.05, 1.08], [0.001, 1.1]];
const SACK = [[0.001, 0], [0.2, 0], [0.25, 0.12], [0.24, 0.4], [0.17, 0.56], [0.07, 0.63], [0.001, 0.64]];
const JUG = [[0.001, 0], [0.05, 0], [0.075, 0.07], [0.07, 0.15], [0.035, 0.21], [0.04, 0.26], [0.001, 0.26]];
for (const u of units) {
  if (!u.ops?.length || u.shut || u.osmFront) continue;
  const op = u.ops.find((q) => q.kind === 'shop');
  if (!op) continue;
  const r = u.r, st = r.st, n = u.nin;
  const { d } = pointAt(r, u.mid);
  const ang = Math.atan2(d[1], d[0]);
  const at = (along, depth) => { const { p } = pointAt(r, Math.max(0, Math.min(r.L, u.mid + along))); return [p[0] + n[0] * depth, p[1] + n[1] * depth]; };
  const hu = (k) => hash(u.mp[0], u.mp[1], 40 + k);
  const E = (k, aux = 0) => [Math.floor(hu(k) * 255), 2, SURE.imagined, aux];
  const ow = op.t1 - op.t0, pw = st.f - st.c; // the opening's width; the pavement's, from the front to the kerb
  if (!inMP(at(0, -pw / 2), sidewalks)) continue;
  // An awning: linen on a frame from the wall over the shop's lintel out to two poles at the kerb, sagging between.
  if (['shop', 'bar', 'workshop', 'fullery', 'bakery'].includes(u.use) && pw > 1.4 && ow > 1.5 && hu(0) < (st.cls === 'main' ? 0.5 : 0.25)) {
    const a0 = -ow / 2 - 0.25, a1 = ow / 2 + 0.25, out = -(pw - 0.3), hW = FLOOR + 3.15, hE = FLOOR + 2.45, NA = 4, ND = 3;
    // Mostly plain linen; some dyed ochre; a few striped, red or brown.
    const ka = hu(2), e = E(1, ka < 0.5 ? 0 : ka < 0.72 ? 2 : ka < 0.86 ? 1 : 3);
    const P = (ta, td) => {
      const q = at(a0 + (a1 - a0) * ta, -0.04 + (out + 0.04) * td);
      return [q[0], q[1], hW + (hE - hW) * td - 0.14 * Math.sin(Math.PI * ta) * Math.sin(Math.PI * Math.min(1, td * 0.9 + 0.1))];
    };
    const uv = (ta, td) => [(a1 - a0) * ta, -out * td];
    for (let i = 0; i < NA; i++) for (let j = 0; j < ND; j++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([x, y]) => [x / NA, y / ND]);
      quad(M, 'cloth', 'then', c.map(([x, y]) => P(x, y)), [0, 0, 1], c.map(([x, y]) => uv(x, y)), e);
    }
    // Its edge hanging down along the front.
    for (let i = 0; i < NA; i++) {
      const p0 = P(i / NA, 1), p1 = P((i + 1) / NA, 1);
      quad(M, 'cloth', 'then', [p0, p1, [p1[0], p1[1], p1[2] - 0.24], [p0[0], p0[1], p0[2] - 0.24]], [-n[0], -n[1], 0], [uv(i / NA, 1), uv((i + 1) / NA, 1), [uv((i + 1) / NA, 1)[0], -out + 0.24], [uv(i / NA, 1)[0], -out + 0.24]], e);
    }
    for (const a of [a0 + 0.04, a1 - 0.04]) { const q = at(a, out - 0.03); beam(M, 'wood', 'then', [q[0], q[1], FLOOR], [q[0], q[1], hE + 0.04], 0.07, 0.07, E(3)); }
    LIFE.awnings++;
  }
  // Goods set out in front of a shop: baskets on the pavement or on a trestle, each shop selling one or two things.
  if (u.use === 'shop' && hu(4) < 0.75 && pw > 1.2) {
    const nb = Math.max(1, Math.min(Math.floor(ow / 0.5), 2 + Math.floor(hu(5) * 3)));
    const trestle = hu(6) < 0.4 && ow > 1.8;
    const h0 = trestle ? FLOOR + 0.72 : FLOOR;
    const kind = Math.floor(hu(7) * 6);
    if (trestle) {
      const tw = nb * 0.52 + 0.1;
      box(M, 'wood', 'then', at(0, -0.42), h0 - 0.05, tw, 0.62, 0.05, ang, E(8));
      for (const [a, dd] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(M, 'wood', 'then', at(a * (tw / 2 - 0.06), -0.42 + dd * 0.24), FLOOR, 0.05, 0.05, 0.67, ang, E(8));
    }
    for (let k = 0; k < nb; k++) {
      const c = at((k - (nb - 1) / 2) * 0.52, -0.42);
      lathe(M, 'basket', 'then', c, h0, [[0.001, 0], [0.16, 0], [0.21, 0.19], [0.23, 0.22], [0.2, 0.22], [0.18, 0.13]], 10, E(10 + k));
      const what = hu(30 + k) < 0.3 ? Math.floor(hu(31 + k) * 6) : kind;
      lathe(M, 'produce', 'then', c, h0 + 0.12, [[0.19, 0], [0.17, 0.07], [0.12, 0.13], [0.05, 0.16], [0.001, 0.17]], 10, E(20 + k, what));
      LIFE.baskets++;
    }
  }
  // Loaves outside a bakery, on a board on trestles: round, scored into eight, as found in its ovens.
  if (u.use === 'bakery' && pw > 1.2) {
    const tw = Math.min(ow - 0.3, 1.6);
    box(M, 'wood', 'then', at(0, -0.42), FLOOR + 0.67, tw, 0.62, 0.05, ang, E(8));
    for (const [a, dd] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(M, 'wood', 'then', at(a * (tw / 2 - 0.06), -0.42 + dd * 0.24), FLOOR, 0.05, 0.05, 0.67, ang, E(8));
    const nl = Math.floor(tw / 0.26);
    for (let k = 0; k < nl; k++) for (const dd of [-0.55, -0.29]) {
      lathe(M, 'produce', 'then', at((k - (nl - 1) / 2) * 0.26, dd), FLOOR + 0.72, [[0.11, 0], [0.11, 0.025], [0.09, 0.055], [0.05, 0.07], [0.001, 0.075]], 10, E(40 + k, 6));
      LIFE.loaves++;
    }
  }
  // Amphorae against the front beside the opening.
  if ((u.use === 'shop' || u.use === 'bar') && hu(9) < 0.3) {
    const side = hu(10) < 0.5 ? -1 : 1, na = 2 + Math.floor(hu(11) * 2);
    for (let k = 0; k < na; k++) { lathe(M, 'amphora', 'then', at(side * (ow / 2 + 0.25 + k * 0.42), -0.24 - (k % 2) * 0.12), FLOOR, AMPH, 7, E(12 + k)); LIFE.amphorae++; }
  }
  // Sacks of grain or wool at the workshops and the fullers'.
  if ((u.use === 'workshop' || u.use === 'fullery') && hu(13) < 0.5) {
    const ns = 2 + Math.floor(hu(14) * 3);
    for (let k = 0; k < ns; k++) { lathe(M, 'cloth', 'then', at(-ow / 2 + 0.3 + k * 0.5, -0.3), FLOOR, SACK, 9, E(15 + k, 0), 1, 0.85, ang); LIFE.sacks++; }
  }
  // Jugs and cups on a bar's counter, between the jars set into it.
  if (u.use === 'bar' && ow > 1.8) {
    const cl = ow - 1.2, nj = Math.max(2, Math.floor(cl / 0.9));
    for (let k = 0; k < nj - 1; k++) { lathe(M, 'amphora', 'then', at(-0.3 - cl / 2 + (cl * (k + 1)) / nj, 0.72), FLOOR + 0.95, JUG, 8, E(25 + k)); LIFE.jugs++; }
  }
}
// Carts left by the kerb, one in each main street (the lanes here are too narrow to leave one in): a box on two solid
// wheels, its shafts down on the paving.
for (const s of streets.filter((x) => x.cls === 'main')) {
  const line = clipLine(s.pts, grow(AREA, -6))[0];
  if (!line || line.length < 2) continue;
  // About 30 metres from the crossing, by the street's left kerb.
  let at = null;
  for (let i = 1; i < line.length && !at; i++) {
    const a = line[i - 1], b = line[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]];
    for (let t = 0; t <= L && !at; t += 0.5) {
      const p = [a[0] + d[0] * t, a[1] + d[1] * t];
      const c = [p[0] + n[0] * (s.c - 0.72), p[1] + n[1] * (s.c - 0.72)];
      if (Math.hypot(...p) > 28 && Math.hypot(...p) < 45 && inMP(c, carriage) && inMP([c[0] + d[0] * 2.8, c[1] + d[1] * 2.8], carriage) && inMP([c[0] - d[0] * 1.2, c[1] - d[1] * 1.2], carriage)) at = { c, d, n };
    }
  }
  if (!at) continue;
  const { c, d, n } = at;
  const e = [Math.floor(hash(c[0], c[1], 1) * 255), 2, SURE.imagined, 0], ang = Math.atan2(d[1], d[0]);
  const P = (al, ac, z) => [c[0] + d[0] * al + n[0] * ac, c[1] + d[1] * al + n[1] * ac, z];
  box(M, 'wood', 'then', c, 0.74, 2.1, 1.1, 0.07, ang, e);
  for (const [al, ac, w, dd] of [[0, 0.52, 2.1, 0.06], [0, -0.52, 2.1, 0.06], [1.02, 0, 0.06, 1.1], [-1.02, 0, 0.06, 1.1]]) {
    const q = P(al, ac, 0);
    box(M, 'wood', 'then', [q[0], q[1]], 0.81, w, dd, 0.34, ang, e);
  }
  drum(M, 'wood', 'then', P(0, 0, 0.58), n, 0.045, 1.5, 8, e);
  for (const s2 of [-1, 1]) drum(M, 'wood', 'then', P(0, s2 * 0.68, 0.58), n, 0.58, 0.11, 18, e);
  // The shafts, from under the box to the ground two metres ahead.
  for (const s2 of [-0.36, 0.36]) beam(M, 'wood', 'then', P(-0.9, s2, 0.76), P(2.6, s2 * 0.75, 0.04), 0.08, 0.09, e);
  // A load: sacks and two amphorae lying down.
  for (let k = 0; k < 3; k++) { const q = P(-0.55 + k * 0.42, -0.2, 0); lathe(M, 'cloth', 'then', [q[0], q[1]], 0.81, SACK, 9, [e[0], 2, SURE.imagined, 0], 1, 0.8, ang); }
  LIFE.carts++;
}
console.log('street life', LIFE);
// ---- The plan and the meshes ------------------------------------------------------------------------------------------
const r2 = (v) => Math.round(v * 100) / 100;
const ring2 = (r) => r.map(([x, y]) => [r2(x), r2(y)]);
const loc = (o) => ['en', 'es', 'pt', 'fr', 'de'].reduce((a, k) => ((a[k] = o[k]), a), {});
const planPlaces = places.map((p) => {
  const t = TXT.places[p.addr];
  const kind = t?.kind ?? p.kind;
  const K = TXT.kinds[kind] ?? TXT.kinds.shop;
  const name = t ? loc(t.name) : (() => { const o = loc(K.name); if (p.addr) for (const k in o) o[k] = `${o[k]} (${p.addr})`; return o; })();
  // OpenStreetMap's own name, for a known house ("Casa di Aniceto"): kept as it is, in Italian, beside ours.
  const own = !t && /^(Casa|Bottega|Taberna|Caupona|Officina|Fullonica|Panificio) d/.test(p.name) ? p.name.replace(/\s*\([^)]*\)\s*$/, '') : null;
  return {
    id: p.id, kind, name, ...(own ? { own } : {}), ...(p.addr ? { addr: p.addr } : {}), ...(p.q ? { q: p.q } : {}),
    text: loc(t?.text ?? K.text), today: loc(t?.today ?? K.today), at: p.at.map(r2),
    ...(p.mp ? { poly: p.mp.map((poly) => ring2(poly[0])) } : {}),
  };
});
const plan = {
  about: "Pompeii's crossroads of Via dell'Abbondanza and Via Stabiana in AD 79 and today, made by scripts/data/city3d/pompeii/build.mjs from OpenStreetMap (© OpenStreetMap contributors, ODbL) and rules. Metres east (x) and north (y) of the crossing.",
  licence: 'ODbL 1.0 (derived from OpenStreetMap)',
  origin: D.origin, angle: D.angle, half: HALF, floor: FLOOR,
  sure: ['survives', 'recorded', 'similar', 'imagined'],
  streets: streets.map((s) => ({ name: s.name, cls: s.cls, c: s.c, f: s.f, lines: clipLine(s.pts, grow(AREA, -0.5)).map(ring2) })).filter((s) => s.lines.length),
  crossings: crossings.map((c) => ({ a: c.a.map(r2), b: c.b.map(r2) })),
  places: planPlaces,
  kinds: Object.fromEntries(Object.entries(TXT.kinds).map(([k, v]) => [k, { name: loc(v.name), text: loc(v.text), today: loc(v.today) }])),
  shops,
  // The street doors, for the people who live behind them: where they step out (x, y), and which way is in.
  doors: units.filter((u) => u.use === 'door' || u.use === 'bathsdoor').map((u) => { const { p } = pointAt(u.r, u.mid), n = u.nin; return [p[0] - n[0] * 0.75, p[1] - n[1] * 0.75, Math.atan2(n[1], n[0])].map(r2); }),
  gardens: courts.filter((c) => c.kind !== 'compluvium' && c.kind !== 'pool').map((c) => ({ kind: c.kind, rings: c.mp.map((p) => ring2(p[0])) })),
  blocks: blocks.map((p) => ring2(p[0])),
  meshes: null, bin: 'crossroads.bin',
};
const { buf, index } = pack(M);
plan.meshes = index;
mkdirSync(OUT, { recursive: true });
const gz = gzipSync(buf, { level: 9 });
// The header's OS byte as on Unix, so a build on Windows writes the same file as one on Linux (v0.87.0).
gz[9] = 3;
writeFileSync(`${OUT}/crossroads.bin`, gz);
writeFileSync(`${OUT}/crossroads.json`, JSON.stringify(plan) + '\n');
const tris = index.reduce((s, m) => s + m.ni / 3, 0), verts = index.reduce((s, m) => s + m.n, 0);
const byMat = {}; for (const m of index) byMat[`${m.mat}|${m.layer}`] = (byMat[`${m.mat}|${m.layer}`] ?? 0) + m.ni / 3;
console.log(`blocks ${blocks.length}, runs ${runs.length} (${runs.filter((r) => r.k === 'front').length} fronts), units ${units.length}, OSM walls ${osmWalls.length}, rule party walls ${genWalls.length}, courts ${courts.length} (${courts.map((c) => c.kind[0]).join('')}), places ${planPlaces.length}, shops ${shops.length}`);
console.log(`props`, props);
console.log(`baths: ${natatioOf ? `pool ${mpArea(natatioOf.nat).toFixed(0)} m²` : "no pool"}, ${roundRoom ? `round room r ${roundRoom.toFixed(1)}` : "no round room"}`);
console.log(`meshes ${index.length}, vertices ${verts}, triangles ${Math.round(tris)}; bin ${(buf.byteLength / 1e6).toFixed(2)} MB, gzipped ${(gz.byteLength / 1e6).toFixed(2)} MB; plan ${(JSON.stringify(plan).length / 1e3).toFixed(0)} kB`);
console.log(Object.entries(byMat).map(([k, v]) => `${k} ${Math.round(v)}`).join('  '));
