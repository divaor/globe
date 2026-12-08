#!/usr/bin/env node
// Pompeii in 3D, the whole town (v0.83.0): every block inside the walls as it was in AD 79 and as it is today, from the
// air, built from OpenStreetMap's map of the ruins (osm-city.json, by extract-city.mjs) and rules for what the map leaves
// out. The crossroads of Via dell'Abbondanza and Via Stabiana is left out (build.mjs makes it in detail, and the viewer
// shows both). Writes public/data/city3d/pompeii/city.json (the plan: streets, places, landmarks) and city.bin (the
// meshes, gzipped, in tiles; see ../mesh.mjs).
//
// What comes from where:
// - The walls of the town, their towers and gates, the streets, the outlines of the houses, shops, temples, baths,
//   theatres and the amphitheatre, and the walls of the ruins: OpenStreetMap's.
// - Which blocks are excavated: those where OpenStreetMap maps the walls of the ruins. About a third of the town is
//   still buried (most of Regiones III, IV and V and the north of IX); there the street grid is carried on as it runs
//   in the excavated parts, and the houses are imagined.
// - The houses: OpenStreetMap's outlines where it has them, else plots cut by rule (two rows back to back, 10 to 18
//   metres wide); in each an atrium open to the sky and, in the deeper ones, a garden; one or two storeys, tiled roofs.
// - The landmarks: simple forms by kind (a temple on its podium with columns, a forum and its colonnades, the bowl of
//   the amphitheatre, the half-circle of the theatre), placed on OpenStreetMap's outlines.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { union, diff, inter, square, bufferLine, grow, mpArea, ringArea, inMP, inPoly, inRing, segDist, edges, SegIndex, clipLine, len, rng, hash, noise1 } from '../geom.mjs';
import { Meshes, wall, roof, roofField, floor, rim, box, lathe, quad, tri, pack } from '../mesh.mjs';

const SRC = 'scripts/data/city3d/pompeii';
const OUT = 'public/data/city3d/pompeii';
const D = JSON.parse(readFileSync(`${SRC}/osm-city.json`, 'utf8'));
const XR = JSON.parse(readFileSync(`${SRC}/osm-crossroads.json`, 'utf8'));
const SVG = process.argv.includes('--svg') ? process.argv[process.argv.indexOf('--svg') + 1] : null;
const rand = rng(1079);
const SURE = { survives: 0, recorded: 1, similar: 2, imagined: 3 };

// ---- The town and the crossroads left out -----------------------------------------------------------------------------
const close = (r) => (r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1] ? r : [...r, r[0]]);
const RING = close(D.ring);
const TOWN = [[RING]];
const WALL_W = 5.5; // the town wall: stone faces with an earth bank between
// Inside the wall (the bands along its edges joined first: the town's long ring trips the clipping otherwise), its one
// big piece.
const shrink = (mp, d) => { const bands = []; for (const poly of mp) for (const r of poly) for (let i = 1; i < r.length; i++) { const b = bufferLine([r[i - 1], r[i]], d); if (b.length) bands.push(b); } return diff(mp, union(...bands)); };
const INSIDE = [shrink(TOWN, WALL_W + 3).sort((a, b) => mpArea([b]) - mpArea([a]))[0]];
const CROSS = [[square(0, 0, XR.half, (XR.angle * Math.PI) / 180)]];
const AREA = diff(INSIDE, CROSS);

// ---- Streets ---------------------------------------------------------------------------------------------------------
// c: half the carriageway, f: half the width from front to front (as in build.mjs for the crossroads).
const MAIN = /Abbondanza|Stabiana|Nola|Vesuvio|Mercurio|Fortuna|Terme|Foro|Consolare|Marina|Nocera|Augustali|Teatri/;
const widths = (name = '') => /Abbondanza/.test(name) ? { cls: 'main', c: 2.1, f: 4.6 } : /Stabiana/.test(name) ? { cls: 'main', c: 2.3, f: 4.2 }
  : /^Via /.test(name) && MAIN.test(name) ? { cls: 'main', c: 2.0, f: 4.0 } : /^Via /.test(name) ? { cls: 'street', c: 1.8, f: 3.3 } : { cls: 'lane', c: 1.3, f: 2.5 };
const streets = [];
for (const s of D.streets) for (const pts of clipLine(s.pts, TOWN)) if (len(pts) > 4) streets.push({ name: s.name ?? '', pts, ...widths(s.name), src: 'osm' });

// ---- Excavated or still buried: where OpenStreetMap maps the walls of the ruins ----------------------------------------
const wallSegs = [];
for (const w of D.walls) for (let i = 1; i < w.pts.length; i++) wallSegs.push([w.pts[i - 1], w.pts[i]]);
const wallIdx = new SegIndex(wallSegs, 8);
// On a 5 m grid: a cell is dug out when walls of the ruins run within 12 m of it (or a known building covers it).
const known = D.places.filter((p) => p.poly).map((p) => (Array.isArray(p.poly[0][0]) ? [close(p.poly[0])] : [close(p.poly)]));
const knownMP = union(...known.map((p) => [p]));
// OpenStreetMap's lawns and gardens inside the walls are in the excavations too (the Large Palaestra's lawn, gardens).
// (Not the lawns: grass also covers the buried parts.)
const opensMP = union(...D.opens.filter((o) => o.kind === 'garden').map((o) => [[close(o.poly)]]));
const G = 5;
const gx0 = -600, gy0 = -240, GW = 258, GH = 146;
const dug = new Uint8Array(GW * GH);
for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
  const p = [gx0 + (i + 0.5) * G, gy0 + (j + 0.5) * G];
  if (wallIdx.near(p, 12) || inMP(p, knownMP) || inMP(p, opensMP)) dug[j * GW + i] = 1;
}
const isDug = (p) => { const i = Math.floor((p[0] - gx0) / G), j = Math.floor((p[1] - gy0) / G); return i >= 0 && j >= 0 && i < GW && j < GH && dug[j * GW + i] === 1; };

// ---- The street grid carried on under the buried parts ------------------------------------------------------------------
// A street that ends where the digging stops goes on, straight, to the next street or the town wall.
{
  const segs = [];
  for (const s of streets) for (let i = 1; i < s.pts.length; i++) segs.push([s.pts[i - 1], s.pts[i]]);
  const ringSegs = edges(TOWN);
  const hitAlong = (p, d, maxL) => {
    let best = maxL;
    for (const [a, b] of [...segs, ...ringSegs]) {
      const ex = b[0] - a[0], ey = b[1] - a[1], den = d[0] * ey - d[1] * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den, u = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / den;
      if (t > 1 && t < best && u >= 0 && u <= 1) best = t;
    }
    return best;
  };
  const add = [];
  for (const s of streets) for (const [end, prev] of [[s.pts.at(-1), s.pts.at(-2)], [s.pts[0], s.pts[1]]]) {
    // Not where it meets another street or the wall.
    const others = segs.filter(([a, b]) => !s.pts.includes(a) || !s.pts.includes(b));
    if (others.some(([a, b]) => segDist(end, a, b).d < 3)) continue;
    if (ringSegs.some(([a, b]) => segDist(end, a, b).d < WALL_W + 8)) continue;
    // Its direction over the last 25 m.
    let k = s.pts.indexOf(end) === 0 ? 1 : s.pts.length - 2, far = prev;
    for (let acc = 0; acc < 25 && k >= 0 && k < s.pts.length; k += s.pts.indexOf(end) === 0 ? 1 : -1) { far = s.pts[k]; acc = Math.hypot(end[0] - far[0], end[1] - far[1]); }
    const L = Math.hypot(end[0] - far[0], end[1] - far[1]);
    if (L < 3) continue;
    const d = [(end[0] - far[0]) / L, (end[1] - far[1]) / L];
    // Only into the buried parts: 15 m ahead is not dug out.
    if (isDug([end[0] + d[0] * 15, end[1] + d[1] * 15])) continue;
    const t = hitAlong(end, d, 450);
    if (t >= 450) continue;
    add.push({ name: '', pts: [end, [end[0] + d[0] * (t + 1), end[1] + d[1] * (t + 1)]], ...widths(s.name), cls: s.cls === 'main' ? 'main' : 'street', c: s.c, f: s.f, src: 'rule', from: s.name });
  }
  streets.push(...add);
}

// ---- Blocks ------------------------------------------------------------------------------------------------------------
const share = (poly) => {
  // How much of it is dug out: the share of 5 m points in it.
  let n = 0, k = 0;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of poly[0]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  for (let y = y0 + 2.5; y < y1; y += 5) for (let x = x0 + 2.5; x < x1; x += 5) if (inPoly([x, y], poly)) { n++; if (isDug([x, y])) k++; }
  return n ? k / n : 0;
};
// Big blocks in the buried parts are cut into blocks the size of the dug-out ones (about 35 by 110 metres), with lanes
// along and across the grid; a lane never runs through a building OpenStreetMap knows.
const LANE = widths('');
const keepOut = union(knownMP, opensMP.filter((p) => mpArea([p]) > 400));
function cutBlock(poly, depth = 0) {
  const ring = poly[0];
  let best = null;
  for (let i = 1; i < ring.length; i++) { const L = Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]); if (!best || L > best.L) best = { L, a: Math.atan2(ring[i][1] - ring[i - 1][1], ring[i][0] - ring[i - 1][0]) }; }
  const U = [Math.cos(best.a), Math.sin(best.a)], V = [-U[1], U[0]];
  const pu = ring.map((p) => p[0] * U[0] + p[1] * U[1]), pv = ring.map((p) => p[0] * V[0] + p[1] * V[1]);
  const u0 = Math.min(...pu), u1 = Math.max(...pu), v0 = Math.min(...pv), v1 = Math.max(...pv);
  const lu = u1 - u0, lv = v1 - v0;
  const long = Math.max(lu, lv), short = Math.min(lu, lv);
  if (depth > 6 || mpArea([poly]) < 5000 || (long <= 125 && short <= 52)) return [poly];
  // Across the long side when it is long, else along it.
  const alongU = lu >= lv ? long > 125 : !(long > 125);
  const [A, B, a0, a1, b0, b1] = alongU ? [U, V, u0, u1, v0, v1] : [V, U, v0, v1, u0, u1];
  const P = (a, b) => [A[0] * a + B[0] * b, A[1] * a + B[1] * b];
  for (const t of [0.5, 0.4, 0.6, 0.3, 0.7]) {
    const c = a0 + (a1 - a0) * t;
    const line = [P(c, b0 - 10), P(c, b1 + 10)];
    const lane = bufferLine(line, LANE.f);
    if (mpArea(inter(lane, keepOut)) > 25) continue;
    const half = (s0, s1) => [[[P(s0, b0 - 20), P(s1, b0 - 20), P(s1, b1 + 20), P(s0, b1 + 20), P(s0, b0 - 20)]]];
    const parts = [...diff(inter([poly], half(a0 - 20, c)), lane), ...diff(inter([poly], half(c, a1 + 20)), lane)].filter((q) => mpArea([q]) > 40);
    if (parts.length < 2) continue;
    for (const l of clipLine(line, grow([poly], 0.5))) if (len(l) > 4) streets.push({ name: '', pts: l, ...LANE, src: 'rule' });
    return parts.flatMap((q) => cutBlock(q, depth + 1));
  }
  return [poly];
}
let blocksAll = [];
for (const poly of diff(INSIDE, union(...streets.map((s) => bufferLine(s.pts, s.f))))) {
  if (mpArea([poly]) <= 40) continue;
  if (share(poly) < 0.6) blocksAll.push(...cutBlock(poly)); else blocksAll.push(poly);
}
const facadeBuf = union(...streets.map((s) => bufferLine(s.pts, s.f)));
const carriage = inter(union(...streets.map((s) => bufferLine(s.pts, s.c))), INSIDE);
blocksAll = blocksAll.flatMap((p) => diff([p], facadeBuf)).filter((p) => mpArea([p]) > 40);
const blockInfo = blocksAll.map((poly) => ({ poly, area: mpArea([poly]), dug: share(poly) }));

console.log(`streets ${streets.length} (${streets.filter((s) => s.src === 'rule').length} carried on under the buried parts), blocks ${blocksAll.length}, dug ${blockInfo.filter((b) => b.dug > 0.5).length}, buried ${blockInfo.filter((b) => b.dug <= 0.5).length}`);

if (SVG) {
  const X = (x) => ((x + 610) * 1.3).toFixed(1), Y = (y) => ((490 - y) * 1.3).toFixed(1);
  const path = (r) => r.map((p, i) => `${i ? 'L' : 'M'}${X(p[0])},${Y(p[1])}`).join('') + 'Z';
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${1300 * 1.3}" height="${740 * 1.3}" style="background:#f4f1ea">`];
  out.push(`<path d="${path(RING)}" fill="none" stroke="#a00" stroke-width="2"/>`);
  for (const b of blockInfo) out.push(`<path d="${b.poly.map(path).join('')}" fill="${b.dug > 0.5 ? '#e8b48a' : '#9fcf8f'}" fill-opacity="${0.35 + 0.5 * b.dug}" stroke="#555" stroke-width="0.5" fill-rule="evenodd"/>`);
  for (const s of streets) out.push(`<path d="${s.pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0])},${Y(p[1])}`).join('')}" fill="none" stroke="${s.src === 'rule' ? '#c0c' : '#36c'}" stroke-width="${s.cls === 'main' ? 2 : 1}"/>`);
  out.push(`<path d="${CROSS[0].map(path).join('')}" fill="none" stroke="#f0f" stroke-width="1.5"/>`);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) if (dug[j * GW + i]) out.push(`<rect x="${X(gx0 + i * G)}" y="${Y(gy0 + (j + 1) * G)}" width="${(G * 1.3).toFixed(1)}" height="${(G * 1.3).toFixed(1)}" fill="#a52" fill-opacity="0.18"/>`);
  for (const o of D.opens) out.push(`<path d="${path(close(o.poly))}" fill="${o.kind === 'garden' ? '#2a2' : '#9c3'}" fill-opacity="0.5"/>`);
  out.push('</svg>');
  writeFileSync(SVG, out.join('\n'));
}
// ---- The dug-out part as a shape (today's ruins), the rest buried under the ash and pumice ------------------------------
const simplify = (r, tol) => {
  // Douglas-Peucker on a closed ring.
  const keep = new Uint8Array(r.length); keep[0] = keep[r.length - 1] = 1;
  const far = (i0, i1) => {
    let best = -1, bi = -1;
    for (let i = i0 + 1; i < i1; i++) { const d = segDist(r[i], r[i0], r[i1]).d; if (d > best) { best = d; bi = i; } }
    if (best > tol) { keep[bi] = 1; far(i0, bi); far(bi, i1); }
  };
  const mid = Math.floor(r.length / 2); keep[mid] = 1;
  far(0, mid); far(mid, r.length - 1);
  return r.filter((_, i) => keep[i]);
};
const simplifyLine = (l, tol) => {
  const keep = new Uint8Array(l.length); keep[0] = keep[l.length - 1] = 1;
  const far = (i0, i1) => { let best = -1, bi = -1; for (let i = i0 + 1; i < i1; i++) { const d = segDist(l[i], l[i0], l[i1]).d; if (d > best) { best = d; bi = i; } } if (best > tol) { keep[bi] = 1; far(i0, bi); far(bi, i1); } };
  far(0, l.length - 1);
  return l.filter((_, i) => keep[i]);
};
let DUG;
{
  const rects = [];
  for (let j = 0; j < GH; j++) {
    let i = 0;
    while (i < GW) {
      if (!dug[j * GW + i]) { i++; continue; }
      const i0 = i; while (i < GW && dug[j * GW + i]) i++;
      const x0 = gx0 + i0 * G, x1 = gx0 + i * G, y0 = gy0 + j * G, y1 = y0 + G;
      rects.push([[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]);
    }
  }
  const u = union(...rects);
  DUG = inter(union(...u.map((poly) => [poly.map((r) => { const q = simplify(r, 3.5); return q.length >= 4 ? q : r; })]).filter((p) => mpArea(p) > 200)), INSIDE);
  DUG = union(DUG, CROSS);
}
const BURIED = diff(INSIDE, DUG);
const dugAt = (p) => inMP(p, DUG);

// ---- Tiles -------------------------------------------------------------------------------------------------------------
const GRID = { x0: -600, y0: -240, w: 320, h: 240 };
const M = new Meshes(GRID);
const TILES = [];
for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { const x0 = GRID.x0 + i * GRID.w, y0 = GRID.y0 + j * GRID.h; TILES.push({ c: [x0 + GRID.w / 2, y0 + GRID.h / 2], box: [[[x0, y0], [x0 + GRID.w, y0], [x0 + GRID.w, y0 + GRID.h], [x0, y0 + GRID.h], [x0, y0]]] }); }
/** A big shape cut by the tiles, each piece made in its own tile. */
const perTile = (mp, fn) => { for (const t of TILES) { const part = inter(mp, t.box); if (part.length) { M.at(...t.c); fn(part); } } };
const centroid = (r) => { let x = 0, y = 0, a = 0; for (let i = 1; i < r.length; i++) { const c = r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1]; a += c; x += (r[i - 1][0] + r[i][0]) * c; y += (r[i - 1][1] + r[i][1]) * c; } return Math.abs(a) < 1e-9 ? r[0] : [x / (3 * a), y / (3 * a)]; };

// ---- Heights ------------------------------------------------------------------------------------------------------------
const FLOOR = 0.3;
const EAVE1 = FLOOR + 4.5, EAVE2 = FLOOR + 6.9; // one storey, two storeys (as at the crossroads)
const SLOPE = 0.3;

// ---- Places: OpenStreetMap's outlines --------------------------------------------------------------------------------
const LANDMARK = new Set(['amphitheatre', 'theatre', 'quadriporticus', 'temple', 'basilica', 'forum', 'baths', 'palaestra', 'public', 'water']);
const places = D.places.map((p) => {
  const rings = (Array.isArray(p.poly[0][0]) ? p.poly : [p.poly]).map(close);
  const mp = [[rings[0], ...(p.holes ?? []).map(close)]];
  return { ...p, rings, mp, area: mpArea(mp), at: centroid(rings[0]) };
});
// The Forum Baths are named after the forum; OpenStreetMap's "Natatio" is the Large Palaestra's pool; the House of the
// Arches is a house.
for (const p of places) { if (/^Terme/.test(p.name)) p.kind = 'baths'; if (p.name === 'Natatio') p.kind = 'pool'; if (/^Casa/.test(p.name)) p.kind = 'house'; }
// The landmarks: OpenStreetMap's temples, forums, baths, theatres..., and two open courts it maps only as their lawns:
// the Large Palaestra (with its pool) and the Quadriporticus behind the Large Theatre, with their colonnades round them.
const landmarks = places.filter((p) => LANDMARK.has(p.kind) || p.kind === 'arch');
// The amphitheatre's arena is a hole in its outline: the building takes the whole of it.
for (const l of landmarks) if (l.kind === 'amphitheatre') l.mp = [[l.mp[0][0]]];
{
  const pool = places.find((p) => p.kind === 'pool');
  const lawn = (pt, kind, name, depth) => {
    const o = D.opens.find((q) => inRing(pt, close(q.poly)));
    if (!o) return;
    const court = [[close(o.poly)]];
    const mp = union(court, ...edges(court).map(([a, b]) => bufferLine([a, b], depth)));
    landmarks.push({ id: `l${o.id}`, name, kind, rings: [mp[0][0]], mp: [mp[0].slice(0, 1)], court, area: mpArea(mp), at: centroid(mp[0][0]) });
  };
  if (pool) lawn(pool.at, 'palaestra-large', 'Palestra Grande (II.7)', 7.5);
  const qp = D.points.find((q) => q.kind === 'quadriporticus');
  if (qp) lawn(qp.at, 'quadriporticus', qp.name, 6.5);
  if (pool) landmarks.find((l) => l.kind === 'palaestra-large').pool = pool;
}
const landmarkMP = union(...landmarks.map((p) => p.mp));

// ---- Plots: OpenStreetMap's houses and shops, then plots cut by rule along the streets -------------------------------
const lots = []; // {mp, place?, o, f (inward), l (along), dug, eave, courts}
const cores = []; // the middles of big blocks: gardens, orchards, vineyards
const blocks = blockInfo.map((b) => ({ ...b, mp: inter([b.poly], AREA) })).filter((b) => b.mp.length && mpArea(b.mp) > 30);
const bboxOf = (mp) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const poly of mp) for (const [x, y] of poly[0]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
for (const p of places) p.bb = bboxOf(p.mp);
for (const b of blocks) {
  const bb = bboxOf(b.mp);
  b.fronts = [];
  // The block's edges, straightened, longest first: the plots along the long sides take the corners.
  const ring = simplify(b.poly[0], 1.0);
  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1], c = ring[i], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (L < 4) continue;
    const d = [(c[0] - a[0]) / L, (c[1] - a[1]) / L];
    let n = [-d[1], d[0]];
    const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
    if (!inPoly([m[0] + n[0] * 0.8, m[1] + n[1] * 0.8], b.poly)) n = [-n[0], -n[1]];
    // How deep the block is behind this edge.
    const depth = Math.max(...b.poly[0].map((q) => (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]));
    b.fronts.push({ a, c, L, d, n, depth });
  }
  b.fronts.sort((x, y) => y.L - x.L);
  let taken = [];
  const take = (mp, extra) => {
    const part = taken.length ? diff(mp, taken) : mp;
    for (const poly of part) {
      if (mpArea([poly]) < 12) continue;
      lots.push({ mp: [poly], block: b, ...extra });
    }
    taken = taken.length ? union(taken, mp) : mp;
  };
  // Landmarks are made apart; they take their ground first.
  const lm = inter(b.mp, landmarkMP);
  if (lm.length) taken = lm;
  // OpenStreetMap's houses, shops and bars, the smallest first (a shop inside a house's outline stays a shop).
  for (const p of places.filter((q) => !LANDMARK.has(q.kind) && !['arch', 'pool', 'gate'].includes(q.kind) && overlaps(q.bb, bb)).sort((x, y) => x.area - y.area)) {
    const mp = inter(p.mp, b.mp);
    if (mp.length && mpArea(mp) > 12) take(mp, { place: p });
  }
  // Plots by rule: 10 to 18 metres wide, as deep as half the block (at most 24 metres).
  for (const fr of b.fronts) {
    const D_ = Math.max(6, Math.min(24, fr.depth / 2 + 0.5));
    const n = Math.max(1, Math.round(fr.L / (11 + rand() * 6)));
    for (let k = 0; k < n; k++) {
      const s0 = (fr.L * k) / n, s1 = (fr.L * (k + 1)) / n;
      const P = (s, t) => [fr.a[0] + fr.d[0] * s + fr.n[0] * t, fr.a[1] + fr.d[1] * s + fr.n[1] * t];
      const q = [[P(s0, -1), P(s1, -1), P(s1, D_), P(s0, D_), P(s0, -1)]];
      const mp = inter([q], b.mp);
      if (mp.length) take(mp, { fr, s: (s0 + s1) / 2 });
    }
  }
  // What is left in the middle: gardens.
  for (const poly of diff(b.mp, taken)) if (mpArea([poly]) > 30) cores.push({ mp: [poly], block: b });
}
// Each plot's front: the street side it opens on (for a known house, the block edge nearest to its middle).
for (const lot of lots) {
  lot.at = centroid(lot.mp[0][0]);
  lot.area = mpArea(lot.mp);
  let fr = lot.fr;
  if (!fr) { let best = Infinity; for (const f of lot.block.fronts) { const d = segDist(lot.at, f.a, f.c).d; if (d < best) { best = d; fr = f; } } }
  lot.fr = fr;
  const t = (lot.at[0] - fr.a[0]) * fr.d[0] + (lot.at[1] - fr.a[1]) * fr.d[1];
  lot.o = [fr.a[0] + fr.d[0] * t, fr.a[1] + fr.d[1] * t];
  lot.f = fr.n; lot.l = fr.d;
  lot.dug = dugAt(lot.at);
  const main = streets.some((st) => st.cls === 'main' && st.pts.some((p, i) => i && segDist(lot.o, st.pts[i - 1], p).d < st.f + 2));
  const kind = lot.place?.kind;
  lot.eave = kind === 'shop' || kind === 'bar' ? (main && rand() < 0.6 ? EAVE2 : EAVE1) : rand() < (main ? 0.55 : 0.25) ? EAVE2 : EAVE1;
  lot.seed = Math.floor(rand() * 255);
  lot.cert = lot.place ? SURE.recorded : lot.dug ? SURE.similar : SURE.imagined;
}

// ---- Courtyards: an atrium open to the sky, a garden behind in the deeper plots ------------------------------------------
const rect = (o, f, l, d0, d1, l0, l1) => [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]].map(([a, b]) => { const d = d0 + (d1 - d0) * b, q = l0 + (l1 - l0) * a; return [o[0] + f[0] * d + l[0] * q, o[1] + f[1] * d + l[1] * q]; })];
const gardenOpens = union(...D.opens.filter((o) => o.kind === 'garden' || o.kind === 'grass').map((o) => [[close(o.poly)]]));
for (const lot of lots) {
  lot.courts = [];
  const kind = lot.place?.kind;
  if (kind && kind !== 'house' && kind !== 'other') continue;
  // OpenStreetMap's gardens in it.
  const og = inter(lot.mp, gardenOpens);
  for (const poly of og) if (mpArea([poly]) > 25) lot.courts.push({ mp: [poly], kind: 'garden', src: 'osm', cols: [] });
  const { o, f, l } = lot;
  const pr = lot.mp[0][0].map((p) => [(p[0] - o[0]) * f[0] + (p[1] - o[1]) * f[1], (p[0] - o[0]) * l[0] + (p[1] - o[1]) * l[1]]);
  const Dm = Math.max(...pr.map((p) => p[0])), l0 = Math.min(...pr.map((p) => p[1])), l1 = Math.max(...pr.map((p) => p[1]));
  const W = l1 - l0;
  if (lot.area < 110 || Dm < 10 || W < 7) continue;
  const inner = grow(lot.mp, -1.6);
  const dc = Math.max(5, Math.min(10, 0.3 * Dm)), od = Math.max(2.2, Math.min(4, 0.14 * Dm)), ow = Math.max(2.2, Math.min(4.5, 0.2 * W));
  const lc = (l0 + l1) / 2;
  const comp = [rect(o, f, l, dc - od / 2, dc + od / 2, lc - ow / 2, lc + ow / 2)];
  if (mpArea(inter(comp, inner)) > 0.95 * mpArea(comp) && !inter(comp, union(...lot.courts.map((c) => c.mp).concat([[]]))).length) lot.courts.push({ mp: comp, kind: 'compluvium', src: 'rule', cols: [], basin: { o, f, l, d0: dc - od / 2, d1: dc + od / 2, l0: lc - ow / 2, l1: lc + ow / 2 } });
  if (Dm > 21 && W > 10 && !lot.courts.some((c) => c.src === 'osm')) {
    const g0 = Math.max(dc + od / 2 + 5, 0.55 * Dm), g1 = Math.min(Dm - 1.5, g0 + Math.min(18, 0.4 * Dm));
    const gl0 = l0 + 0.14 * W + 1.6, gl1 = l1 - 0.14 * W - 1.6;
    if (g1 - g0 > 5.5 && gl1 - gl0 > 8.4) {
      const open = [rect(o, f, l, g0 + 2.2, g1, gl0 + 2.2, gl1 - 2.2)];
      const mp = inter(open, inner);
      if (mpArea(mp) > 0.8 * mpArea(open)) {
        const cols = [];
        const P = (d, q) => [o[0] + f[0] * d + l[0] * q, o[1] + f[1] * d + l[1] * q];
        const addLine = (pa, pb) => { const L = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]); const n = Math.max(2, Math.round(L / 2.8)); for (let k = 0; k <= n; k++) cols.push([pa[0] + ((pb[0] - pa[0]) * k) / n, pa[1] + ((pb[1] - pa[1]) * k) / n]); };
        addLine(P(g0 + 2.2, gl0 + 2.2), P(g0 + 2.2, gl1 - 2.2));
        addLine(P(g0 + 2.2 + 2.8, gl0 + 2.2), P(g1 - 1.2, gl0 + 2.2));
        addLine(P(g0 + 2.2 + 2.8, gl1 - 2.2), P(g1 - 1.2, gl1 - 2.2));
        lot.courts.push({ mp, kind: 'peristyle', src: 'rule', cols });
      }
    }
  }
}
console.log(`lots ${lots.length} (${lots.filter((l) => l.place).length} OpenStreetMap's, ${lots.filter((l) => l.dug).length} dug out), cores ${cores.length}, courts ${lots.reduce((s, l) => s + l.courts.length, 0)}`);

// ---- Meshes: the streets --------------------------------------------------------------------------------------------
// Today only the dug-out streets show; the rest are under the ash (in AD 79 they are all there).
const SS = [];
for (const st of streets) for (let i = 1; i < st.pts.length; i++) SS.push({ a: st.pts[i - 1], b: st.pts[i], st });
const sIdx = new SegIndex(SS.map((x) => [x.a, x.b]), 8);
const streetUV = (x, y) => { const n = sIdx.near([x, y], 14); if (!n) return [0, 0]; const { a, b } = SS[n.i]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const side = Math.sign((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])); return [side * n.d, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / L]; };
const road = inter(carriage, AREA);
const sidewalks = diff(inter(facadeBuf, AREA), road);
for (const [mp, layer] of [[inter(road, DUG), 'both'], [diff(road, DUG), 'then']]) perTile(mp, (part) => floor(M, part, 0, 'paving', layer, [0, 2, layer === 'both' ? SURE.survives : SURE.imagined, 0], streetUV));
for (const [mp, layer] of [[inter(sidewalks, DUG), 'both'], [diff(sidewalks, DUG), 'then']]) perTile(mp, (part) => floor(M, part, FLOOR, 'sidewalk', layer, [0, 2, layer === 'both' ? SURE.survives : SURE.imagined, 0]));
// Kerbs, where a pavement is beside the carriageway.
for (const [a, b] of edges(road)) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 0.05) continue;
  const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const out = inMP([m[0] + n[0] * 0.1, m[1] + n[1] * 0.1], road) ? [-n[0], -n[1]] : n;
  if (!inMP([m[0] + out[0] * 0.3, m[1] + out[1] * 0.3], sidewalks)) continue;
  M.at(...m);
  const layer = dugAt(m) ? 'both' : 'then';
  quad(M, 'kerb', layer, [[...a, 0], [...b, 0], [...b, FLOOR], [...a, FLOOR]], [out[0], out[1], 0], [[0, 0], [L, 0], [L, FLOOR], [0, FLOOR]], [0, 2, layer === 'both' ? SURE.survives : SURE.imagined, 0]);
}
// The strip inside the town wall.
perTile(diff(diff(INSIDE, facadeBuf), union(...blocks.map((b) => b.mp))).filter((p) => mpArea([p]) > 1), (part) => floor(M, inter(part, AREA), FLOOR, 'sidewalk', 'then', [0, 2, SURE.similar, 0]));

// ---- Meshes: the houses and shops in AD 79 ------------------------------------------------------------------------------
const lotIdx = new Map(); // a 20 m grid of plots, to find the neighbour across an edge
for (const [k, lot] of lots.entries()) { const [x0, y0, x1, y1] = bboxOf(lot.mp); for (let gy = Math.floor(y0 / 20); gy <= Math.floor(y1 / 20); gy++) for (let gx = Math.floor(x0 / 20); gx <= Math.floor(x1 / 20); gx++) { const key = `${gx},${gy}`; if (!lotIdx.has(key)) lotIdx.set(key, []); lotIdx.get(key).push(k); } }
const lotAt = (p) => { for (const k of lotIdx.get(`${Math.floor(p[0] / 20)},${Math.floor(p[1] / 20)}`) ?? []) if (inMP(p, lots[k].mp)) return lots[k]; return null; };
const blockEdgeIdx = new SegIndex(edges(blocks.flatMap((b) => b.mp)), 8);
const onBlockEdge = (p) => { const n = blockEdgeIdx.near(p, 0.3); return !!n; };
const colProfile = (h) => [[0.24, 0], [0.24, h - 0.3], [0.34, h - 0.05], [0.34, h]];
const tri3 = { walls: 0, openings: 0, steps: 0 };
for (const lot of lots) {
  M.at(...lot.at);
  const e = [lot.seed, 2, lot.cert, lot.eave > 6 ? 1 : 0];
  const courtsMP = lot.courts.length ? union(...lot.courts.map((c) => c.mp)) : [];
  const zone = courtsMP.length ? diff(lot.mp, courtsMP) : lot.mp;
  // The roof's cells along the plot's front, an even number across each way so the ridge falls on a row of corners.
  const pl = lot.mp[0][0].map((p) => [(p[0] - lot.o[0]) * lot.l[0] + (p[1] - lot.o[1]) * lot.l[1], (p[0] - lot.o[0]) * lot.f[0] + (p[1] - lot.o[1]) * lot.f[1]]);
  const W = Math.max(...pl.map((q) => q[0])) - Math.min(...pl.map((q) => q[0])), Dp = Math.max(...pl.map((q) => q[1])) - Math.min(...pl.map((q) => q[1]));
  const frame = { o: lot.o, u: lot.l, cu: W / (2 * Math.max(1, Math.round(W / 5))), cv: Dp / (2 * Math.max(1, Math.round(Dp / 5))) };
  if (zone.length) roof(M, zone, { frame, eave: lot.eave, slope: SLOPE, cap: 6, over: 0.35, mat: 'roof', layer: 'then', seed: lot.seed, cert: lot.cert === SURE.recorded ? SURE.similar : lot.cert });
  floor(M, zone, FLOOR, 'floor', 'then', [lot.seed, 2, lot.cert, 0]);
  // The walls round the plot: the street front with its door or shop, a bare wall to a garden or a square, the step
  // up to a taller neighbour's roof.
  const kind = lot.place?.kind ?? (lot.area < 70 ? 'shop' : 'house');
  const open = kind === 'shop' || kind === 'bar' || kind === 'bakery' || kind === 'fullery';
  let doorDone = false;
  for (const ring of lot.mp[0]) {
    const ccw = ringArea(ring) > 0;
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1], b = ring[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.3) continue;
      const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      let n = [d[1], -d[0]]; // to the right of a→b: outside for a counter-clockwise outer ring
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (inMP([m[0] + n[0] * 0.3, m[1] + n[1] * 0.3], lot.mp)) n = [-n[0], -n[1]];
      const leftIn = !(n[0] === d[1] && n[1] === -d[0]) ? false : true; // left of a→b is inside the plot
      const mats = leftIn ? ['plaster-in', 'plaster-out'] : ['plaster-out', 'plaster-in'], faces = leftIn ? [1, 0] : [0, 1];
      const probe = [m[0] + n[0] * 0.45, m[1] + n[1] * 0.45];
      if (onBlockEdge(m)) {
        const openings = [];
        if (L > 2.2 && (open || (!doorDone && L > 3))) {
          const w = open ? Math.min(L - 0.8, 2.9) : 1.4, c = L / 2;
          openings.push({ t0: c - w / 2, t1: c + w / 2, sill: FLOOR, head: FLOOR + (open ? 2.9 : 2.7) });
          if (!open) doorDone = true;
        }
        wall(M, a, b, { t: 0.45, base: FLOOR, top: () => lot.eave, mats, faces, one: leftIn ? 1 : 0, seed: lot.seed, cert: lot.cert, layer: 'then', aux: e[3], openings, step: 4, caps: false, noTop: true, reveal: 'plaster-out' });
        // Wooden boards closing the opening, set back in it.
        for (const q of openings) {
          const P = (s, t) => [a[0] + d[0] * s + n[0] * t, a[1] + d[1] * s + n[1] * t];
          quad(M, 'wood', 'then', [[...P(q.t0, 0.05), q.sill], [...P(q.t1, 0.05), q.sill], [...P(q.t1, 0.05), q.head], [...P(q.t0, 0.05), q.head]], [n[0], n[1], 0], [[0, 0], [q.t1 - q.t0, 0], [q.t1 - q.t0, q.head - q.sill], [0, q.head - q.sill]], [lot.seed, 0, lot.cert, 0]);
          tri3.openings++;
        }
        tri3.walls++;
        continue;
      }
      const nb = lotAt(probe);
      if (nb === lot) continue;
      if (nb) {
        if (nb.eave < lot.eave - 0.1) {
          quad(M, 'plaster-out', 'then', [[...a, nb.eave - 0.3], [...b, nb.eave - 0.3], [...b, lot.eave], [...a, lot.eave]], [n[0], n[1], 0], [[0, nb.eave], [L, nb.eave], [L, lot.eave], [0, lot.eave]], [lot.seed, 0, lot.cert, e[3]]);
          tri3.steps++;
        }
        continue;
      }
      // Nothing there: a garden, a square, a temple's court. A plain outside wall.
      quad(M, 'plaster-out', 'then', [[...a, FLOOR], [...b, FLOOR], [...b, lot.eave], [...a, lot.eave]], [n[0], n[1], 0], [[0, FLOOR], [L, FLOOR], [L, lot.eave], [0, lot.eave]], [lot.seed, 0, lot.cert, e[3]]);
    }
  }
  // The courtyards: the walls round them, the basin under the atrium's opening, the garden and its columns.
  for (const c of lot.courts) {
    const ce = [lot.seed, 0, c.src === 'osm' ? SURE.recorded : lot.cert, e[3]];
    rim(M, c.mp, FLOOR, lot.eave, 'plaster-out', 'then', ce, false);
    if (c.kind === 'compluvium') {
      floor(M, c.mp, FLOOR, 'marble', 'then', [lot.seed, 2, lot.cert, 0]);
      const g = grow(c.mp, -0.35);
      if (g.length) floor(M, g, FLOOR + 0.04, 'water', 'then', [0, 2, lot.cert, 0]);
    } else floor(M, c.mp, FLOOR, 'garden', 'then', [lot.seed, 2, c.src === 'osm' ? SURE.recorded : lot.cert, 0]);
    for (const p of c.cols) lathe(M, 'column', 'then', p, FLOOR, colProfile(lot.eave - FLOOR - 0.05), 6, [lot.seed, 2, lot.cert, 0]);
  }
}
console.log('fronts', tri3);

// ---- Trees -----------------------------------------------------------------------------------------------------------
function tree(p, h0, layer, cert, kind = rand() < 0.3 ? 'cypress' : 'round') {
  M.at(...p);
  const s = 0.75 + rand() * 0.5, seed = Math.floor(rand() * 255);
  lathe(M, 'wood', layer, p, h0, [[0.18 * s, 0], [0.14 * s, 1.6 * s]], 4, [seed, 2, cert, 0]);
  const crown = kind === 'cypress' ? [[0.01, 1.2], [0.9, 2.4], [0.01, 8.5]].map(([r, h]) => [r * s, h * s])
    : [[0.01, 1.4], [2, 2.4], [1.8, 4.2], [0.01, 5.2]].map(([r, h]) => [r * s, h * s]);
  lathe(M, 'tree', layer, p, h0, crown, 5, [seed, 2, cert, kind === 'cypress' ? 1 : 0]);
}

// ---- The gardens in the middle of the big blocks -----------------------------------------------------------------------
for (const c of cores) {
  const dugC = dugAt(centroid(c.mp[0][0]));
  perTile(c.mp, (part) => floor(M, part, FLOOR, 'garden', dugC ? 'both' : 'then', [0, 2, dugC ? SURE.similar : SURE.imagined, 0]));
  const [x0, y0, x1, y1] = bboxOf(c.mp);
  for (let y = y0 + 4; y < y1; y += 9) for (let x = x0 + 4; x < x1; x += 9) {
    const p = [x + (rand() - 0.5) * 5, y + (rand() - 0.5) * 5];
    if (!inMP(p, grow(c.mp, -2.5)) || rand() < 0.55) continue;
    tree(p, FLOOR, dugAt(p) ? 'both' : 'then', dugAt(p) ? SURE.similar : SURE.imagined);
  }
}

// ---- Landmarks, in simple forms ---------------------------------------------------------------------------------------
// The smallest rectangle round a ring: its middle, its long axis u, the axis across v, its length and width.
function mbr(ring) {
  let best = null;
  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1], b = ring[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.5) continue;
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], v = [-u[1], u[0]];
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of ring) { const pu = p[0] * u[0] + p[1] * u[1], pv = p[0] * v[0] + p[1] * v[1]; u0 = Math.min(u0, pu); u1 = Math.max(u1, pu); v0 = Math.min(v0, pv); v1 = Math.max(v1, pv); }
    if (!best || (u1 - u0) * (v1 - v0) < best.area) best = { area: (u1 - u0) * (v1 - v0), u, v, u0, u1, v0, v1 };
  }
  let { u, v, u0, u1, v0, v1 } = best;
  if (v1 - v0 > u1 - u0) { const nu = v, nv = [-u[0], -u[1]]; [u0, u1, v0, v1] = [v0, v1, -u1, -u0]; u = nu; v = nv; }
  return { c: [u[0] * (u0 + u1) / 2 + v[0] * (v0 + v1) / 2, u[1] * (u0 + u1) / 2 + v[1] * (v0 + v1) / 2], u, v, L: u1 - u0, W: v1 - v0 };
}
// A frame on a rectangle: a along U (towards the front), b across.
const frameOf = (R, front = 1) => { const U = [R.u[0] * front, R.u[1] * front], V = [-U[1], U[0]]; return { U, V, P: (a, b) => [R.c[0] + U[0] * a + V[0] * b, R.c[1] + U[1] * a + V[1] * b] }; };
const rectMP = (P, a0, a1, b0, b1) => [[[P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1), P(a0, b0)]]];
const nrmOf = (A, B, C) => { const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]]; const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; return n[2] < 0 ? n.map((x) => -x / l) : n.map((x) => x / l); };
/** A gabled roof along a (the ridge at b = 0), from a0 to a1, b from -hw to hw, with its two pediments. */
function gable(P, a0, a1, hw, eave, rise, layer, e, over = 0.6) {
  const drop = (rise * over) / hw;
  const r0 = [...P(a0 - over, 0), eave + rise + drop * 0], r1 = [...P(a1 + over, 0), eave + rise];
  for (const sgn of [-1, 1]) {
    const e0 = [...P(a0 - over, sgn * (hw + over)), eave - drop], e1 = [...P(a1 + over, sgn * (hw + over)), eave - drop];
    const n = nrmOf(e0, e1, r1);
    quad(M, 'roof', layer, [e0, e1, r1, r0], n, [[0, 0], [1, 0], [1, 1], [0, 1]], e);
  }
  for (const [a, sgn] of [[a0, -1], [a1, 1]]) {
    const A = P(a, -hw), B = P(a, hw), C = P(a, 0), o = P(a + sgn, 0), c = P(a, 0);
    tri(M, 'marble', layer, [[...A, eave], [...B, eave], [...C, eave + rise]], [o[0] - c[0], o[1] - c[1], 0], [[0, 0], [1, 0], [0.5, 1]], e);
  }
}
const colLathe = (h, r = 0.42) => [[r * 1.15, 0], [r, 0.35], [r * 0.86, h - 0.55], [r * 1.25, h - 0.18], [r * 1.25, h]];
function column(p, h0, h, layer, cert, r = 0.42, seed = 0) { lathe(M, 'column', layer, p, h0, colLathe(h, r), 8, [seed, 2, cert, 0]); }
function stump(p, h0, r = 0.42, seed = 0) { const h = 0.6 + rand() * 3.4; lathe(M, 'column', 'now', p, h0, [[r * 1.15, 0], [r, 0.35], [r * 0.9, h]], 7, [seed, 2, SURE.survives, 0]); }
const along = (a, b, step, inset = 0) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.max(1, Math.round((L - 2 * inset) / step)); const out = []; for (let k = 0; k <= n; k++) { const t = (inset + ((L - 2 * inset) * k) / n) / L; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } return out; };
/** A building round an open court: a roofed colonnade, its columns at the court's edge; the court paved or planted. */
function porticus(lm, court, { eave = FLOOR + 6.5, courtMat = 'slabs', step = 3.2, cert = SURE.recorded, nowCourt = null, stumps = 0.5, colR = 0.38, outerH = null } = {}) {
  const e = [Math.floor(rand() * 255), 2, cert, 0];
  M.at(...lm.at);
  const band = diff(lm.mp, court);
  if (band.length) {
    roof(M, band, { eave, slope: 0.32, cap: 5, cell: 2, over: 0.4, mat: 'roof', layer: 'then', seed: e[0], cert: SURE.similar });
    floor(M, band, FLOOR, 'floor', 'then', e);
    rim(M, lm.mp, FLOOR, outerH ?? eave, 'plaster-out', 'then', [e[0], 0, cert, 0], true);
    rim(M, lm.mp, FLOOR, eave, 'plaster-in', 'then', [e[0], 1, cert, 0], false);
  }
  floor(M, court, FLOOR + 0.01, courtMat, 'then', e);
  if (nowCourt) { floor(M, court, FLOOR + 0.01, nowCourt, 'now', [e[0], 2, SURE.survives, 0]); nowOwn.push(court); }
  for (const [a, b] of edges(court)) for (const p of along(a, b, step).slice(0, -1)) {
    column(p, FLOOR, eave - FLOOR - 0.1, 'then', cert, colR, e[0]);
    if (rand() < stumps) stump(p, FLOOR, colR, e[0]);
  }
}
/** A temple on its podium: steps up to a porch of columns, the cella behind, a gabled roof. front: +1 or -1 along the
 * long axis. */
function temple(R, front, { podium = 2.6, colH = 8.5, cert = SURE.recorded, nFront = 6, peripteral = false, now = 'stumps' } = {}) {
  const { P } = frameOf(R, front);
  const hl = R.L / 2, hw = R.W / 2, top = FLOOR + podium;
  const e = [Math.floor(rand() * 255), 2, cert, 0];
  M.at(...R.c);
  const pod = rectMP(P, -hl, hl - 2.4, -hw, hw);
  rim(M, pod, 0, top, 'ashlar', 'both', [e[0], 0, SURE.survives, 0], true);
  floor(M, pod, top, 'ashlar', 'both', [e[0], 2, SURE.survives, 0]);
  // The steps up to the porch, as a slope.
  const s0 = P(hl - 2.4, -hw * 0.75), s1 = P(hl - 2.4, hw * 0.75), s2 = P(hl, hw * 0.75), s3 = P(hl, -hw * 0.75);
  quad(M, 'ashlar', 'both', [[...s0, top], [...s1, top], [...s2, FLOOR], [...s3, FLOOR]], nrmOf([...s0, top], [...s1, top], [...s2, FLOOR]), [[0, 0], [1, 0], [1, 1], [0, 1]], [e[0], 2, SURE.survives, 0]);
  // The cella: the back of the podium, behind the porch.
  const ca = -hl + 1.1, cb = peripteral ? hl - 0.45 * R.L : hl - 2.4 - 0.42 * R.L, cw = peripteral ? hw - 2.4 : hw - 1.1;
  const cella = rectMP(P, ca, cb, -cw, cw);
  rim(M, cella, top, top + colH, 'plaster-out', 'then', [e[0], 0, SURE.similar, 0], true);
  rim(M, cella, top, top + 1.2 + rand() * 1.5, 'ruin', 'now', [e[0], 0, SURE.survives, 0], true);
  // The columns: across the front, down the sides of the porch (or all round).
  const cols = [];
  const fa = hl - 2.4 - 0.6, bw = hw - 0.7;
  for (const b of along([0, -bw], [0, bw], (2 * bw) / (nFront - 1)).map((q) => q[1])) cols.push(P(fa, b));
  const sideTo = peripteral ? -hl + 0.7 : cb + 0.5;
  for (const sgn of [-1, 1]) for (const q of along(P(fa, sgn * bw), P(sideTo, sgn * bw), (2 * bw) / (nFront - 1)).slice(1)) cols.push(q);
  if (peripteral) for (const b of along([0, -bw], [0, bw], (2 * bw) / (nFront - 1)).map((q) => q[1]).slice(1, -1)) cols.push(P(-hl + 0.7, b));
  for (const c of cols) { column(c, top, colH, 'then', SURE.similar, 0.45, e[0]); if (now === 'stumps' && rand() < 0.7) stump(c, top, 0.45, e[0]); }
  gable(P, -hl + 0.2, hl - 2.6, hw - 0.2, top + colH, Math.min(3.6, hw * 0.42), 'then', [e[0], 2, SURE.similar, 0]);
}
/** A roofed hall over an outline (the basilica, the market, the granaries): walls, a hipped roof. */
function hall(lm, { eave = FLOOR + 9, cert = SURE.recorded, slope = 0.32, courts = [] } = {}) {
  const e = [Math.floor(rand() * 255), 2, cert, 0];
  M.at(...lm.at);
  const cmp = courts.length ? union(...courts) : [];
  const zone = cmp.length ? diff(lm.mp, cmp) : lm.mp;
  roof(M, zone, { eave, slope, cap: 9, cell: 2, over: 0.5, mat: 'roof', layer: 'then', seed: e[0], cert: SURE.similar });
  rim(M, lm.mp, FLOOR, eave, 'plaster-out', 'then', [e[0], 0, cert, 0], true);
  floor(M, lm.mp, FLOOR, 'floor', 'then', e);
  for (const c of courts) { rim(M, c, FLOOR, eave, 'plaster-out', 'then', [e[0], 0, cert, 0], false); floor(M, c, FLOOR + 0.01, 'garden', 'then', e); }
}
/** Rows of seats rising round a middle: a theatre's half circle or an amphitheatre's ellipse. */
function seats({ c, U, V, a0, b0, a1, b1, from, to, steps, h0, h1, layer, cert, m = 40, outer = 'ashlar' }) {
  const e = [Math.floor(rand() * 255), 2, cert, 0];
  M.at(...c);
  const pt = (k, j) => { const t = k / steps, th = from + ((to - from) * j) / m; const A = a0 + (a1 - a0) * t, B = b0 + (b1 - b0) * t; return [c[0] + U[0] * Math.cos(th) * A + V[0] * Math.sin(th) * B, c[1] + U[1] * Math.cos(th) * A + V[1] * Math.sin(th) * B]; };
  const hk = (k) => h0 + ((h1 - h0) * k) / steps;
  for (let k = 0; k < steps; k++) for (let j = 0; j < m; j++) {
    const p00 = pt(k, j), p01 = pt(k, j + 1), p10 = pt(k + 1, j), p11 = pt(k + 1, j + 1);
    const hr = hk(k + 1), hb = k === 0 ? FLOOR : hk(k);
    // The riser, facing the middle, and the tread above it.
    quad(M, 'ashlar', layer, [[...p00, hb], [...p01, hb], [...p01, hr], [...p00, hr]], nrmOf([...p00, hb], [...p01, hb], [...p01, hr]).map((x, i) => (i === 2 ? 0 : x)), [[0, 0], [1, 0], [1, 1], [0, 1]], e);
    quad(M, 'ashlar', layer, [[...p00, hr], [...p01, hr], [...p11, hr], [...p10, hr]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], e);
  }
  // The outer wall.
  for (let j = 0; j < m; j++) {
    const p0 = pt(steps, j), p1 = pt(steps, j + 1), mid = pt(steps, j + 0.5), q = pt(steps - 1, j + 0.5);
    const o = [mid[0] - q[0], mid[1] - q[1]];
    const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    quad(M, outer, layer, [[...p0, FLOOR - 0.3], [...p1, FLOOR - 0.3], [...p1, h1], [...p0, h1]], [o[0], o[1], 0], [[j * L, FLOOR - 0.3], [(j + 1) * L, FLOOR - 0.3], [(j + 1) * L, h1], [j * L, h1]], [e[0], 0, cert, 0]);
  }
  // The ends of a half circle: the stepped side walls.
  if (Math.abs(to - from - Math.PI * 2) > 1e-6) for (const j of [0, m]) for (let k = 0; k < steps; k++) {
    const pa = pt(k, j), pb = pt(k + 1, j), pm = pt(k + 0.5, j), pin = pt(k + 0.5, j === 0 ? 1 : m - 1);
    quad(M, outer, layer, [[...pa, FLOOR - 0.3], [...pb, FLOOR - 0.3], [...pb, hk(k + 1)], [...pa, hk(k + 1)]], [pm[0] - pin[0], pm[1] - pin[1], 0], [[0, 0], [1, 0], [1, 1], [0, 1]], [e[0], 0, cert, 0]);
  }
  return pt;
}
// The landmarks' own floors today: the ruins' bare ground is left out under them.
const nowOwn = [];
const lmBy = (re) => landmarks.find((l) => re.test(l.name));
const lmDone = new Set();
const lmLog = [];
// The forum: travertine paving, a two-storey colonnade on three sides; the Temple of Jupiter closes the north end.
for (const lm of landmarks.filter((l) => l.kind === 'forum')) {
  lmDone.add(lm);
  const R = mbr(lm.rings[0]);
  const tri3 = /Triangolare/.test(lm.name);
  const court = grow(lm.mp, tri3 ? -6 : -5.5);
  if (!court.length) continue;
  porticus(lm, court, { eave: FLOOR + (tri3 ? 5.5 : 8.5), courtMat: tri3 ? 'garden' : 'slabs', nowCourt: tri3 ? 'garden' : 'slabs', step: tri3 ? 3 : 3.4, stumps: tri3 ? 0.35 : 0.6, colR: tri3 ? 0.34 : 0.4 });
  lmLog.push(`${lm.name} ${R.L.toFixed(0)}×${R.W.toFixed(0)}`);
}
// Temples: on the outline (a small temple), or in the middle of its walled court (a sanctuary). Fronts: south for
// Jupiter and Apollo, west to the forum for Vespasian's, east for Isis; else the end towards the nearest street.
const FRONT = { Giove: [0, -1], Apollo: [0, -1], Vespasiano: [-1, 0], Iside: [1, 0], Dorico: [0, -1], Fortuna: [-1, -0.4] };
const frontOf = (R, name) => { const k = Object.keys(FRONT).find((x) => name.includes(x)); const want = k ? FRONT[k] : [0, -1]; return R.u[0] * want[0] + R.u[1] * want[1] >= 0 ? 1 : -1; };
for (const lm of landmarks.filter((l) => l.kind === 'temple')) {
  lmDone.add(lm);
  if (/Lari/.test(lm.name)) { // the Sanctuary of the Public Lares: an open court with a great niche, no temple
    const court = grow(lm.mp, -2.5);
    M.at(...lm.at);
    rim(M, lm.mp, FLOOR, FLOOR + 7, 'plaster-out', 'then', [9, 0, SURE.recorded, 0], true);
    rim(M, court, FLOOR, FLOOR + 7, 'plaster-in', 'then', [9, 1, SURE.recorded, 0], false);
    floor(M, diff(lm.mp, court), FLOOR + 7, 'ashlar', 'then', [9, 2, SURE.similar, 0]);
    floor(M, court, FLOOR + 0.01, 'marble', 'then', [9, 2, SURE.similar, 0]);
    continue;
  }
  const R = mbr(lm.rings[0]);
  const f = frontOf(R, lm.name);
  if (lm.area > 420) {
    // A sanctuary: a walled court with a colonnade; the temple in it, towards the back.
    const court = grow(lm.mp, -4.5);
    porticus(lm, court, { eave: FLOOR + 5.5, courtMat: 'slabs', nowCourt: 'ruinfloor', step: 2.9, stumps: 0.45, colR: 0.3 });
    const Rc = mbr(court[0]?.[0] ?? lm.rings[0]);
    const k = Math.min(0.55, 13 / Math.max(Rc.W, 1));
    const fr = frameOf(Rc, frontOf(Rc, lm.name));
    const Lt = Math.min(Rc.L * 0.62, 30), Wt = Math.min(Rc.W * 0.5, 17);
    const back = -Rc.L / 2 + Lt / 2 + Rc.L * 0.12;
    const cT = fr.P(back, 0);
    temple({ c: cT, u: fr.U, v: fr.V, L: Lt, W: Wt }, 1, { podium: /Apollo/.test(lm.name) ? 2.4 : 2, colH: /Apollo/.test(lm.name) ? 8 : 6.5, nFront: /Apollo/.test(lm.name) ? 6 : 4, peripteral: /Apollo/.test(lm.name) });
    void k;
  } else temple(R, f, { podium: /Giove/.test(lm.name) ? 3 : 2.2, colH: /Giove/.test(lm.name) ? 9.5 : 7, nFront: R.W > 12 ? 6 : 4, peripteral: /Dorico/.test(lm.name) });
  lmLog.push(`${lm.name} ${R.L.toFixed(0)}×${R.W.toFixed(0)} front ${f}`);
}
// The theatres: the Large Theatre's seats in a half circle open to the south, its stage building; the Small Theatre
// roofed over in AD 79, its seats open to the sky today.
const theatre = (lm, { c, R, r0, face, hTop, roofed }) => {
  lmDone.add(lm);
  const U = [Math.cos(face), Math.sin(face)], V = [-U[1], U[0]];
  const back = face + Math.PI;
  const span = 1.02 * Math.PI / 2;
  // In the seats' frame: angle 0 is the back (U turned round).
  const Ub = [-U[0], -U[1]], Vb = [-V[0], -V[1]];
  const layer = 'both';
  seats({ c, U: Ub, V: Vb, a0: r0, b0: r0, a1: R, b1: R, from: -span, to: span, steps: Math.round((R - r0) / 0.8), h0: FLOOR + 0.9, h1: FLOOR + hTop, layer, cert: SURE.recorded, m: 30 });
  void back;
  M.at(...c);
  // The orchestra and the stage.
  const orch = [[Array.from({ length: 25 }, (_, j) => { const th = -Math.PI / 2 + (Math.PI * j) / 24; return [c[0] + Ub[0] * Math.cos(th) * r0 + Vb[0] * Math.sin(th) * r0, c[1] + Ub[1] * Math.cos(th) * r0 + Vb[1] * Math.sin(th) * r0]; }).concat([c])]];
  orch[0][0].push(orch[0][0][0]);
  floor(M, orch, FLOOR + 0.02, 'marble', 'both', [3, 2, SURE.recorded, 0]);
  nowOwn.push(orch);
  const P = (a, b) => [c[0] + U[0] * a + V[0] * b, c[1] + U[1] * a + V[1] * b];
  const stage = rectMP(P, 0.5, 7, -R * 0.88, R * 0.88);
  rim(M, stage, FLOOR, FLOOR + 1.4, 'ashlar', 'both', [3, 0, SURE.survives, 0], true);
  floor(M, stage, FLOOR + 1.4, 'wood', 'then', [3, 2, SURE.similar, 0]);
  floor(M, stage, FLOOR + 1.4, 'ashlar', 'now', [3, 2, SURE.survives, 0]);
  const scaena = rectMP(P, 7, 10, -R * 0.88, R * 0.88);
  rim(M, scaena, FLOOR, FLOOR + hTop + 1.5, 'plaster-out', 'then', [3, 0, SURE.similar, 0], true);
  floor(M, scaena, FLOOR + hTop + 1.5, 'ashlar', 'then', [3, 2, SURE.similar, 0]);
  rim(M, scaena, FLOOR, FLOOR + 3.5, 'ruin', 'now', [3, 0, SURE.survives, 0], true);
  floor(M, scaena, FLOOR + 3.5, 'ruin', 'now', [3, 2, SURE.survives, 0]);
  if (roofed) {
    // The Small Theatre had a roof: walls round the half circle and the stage, a hipped roof over all.
    const box_ = rectMP(P, -R - 0.6, 10, -R - 0.6, R + 0.6);
    roof(M, box_, { eave: FLOOR + hTop + 2.5, slope: 0.3, cap: 12, cell: 2.5, over: 0.5, mat: 'roof', layer: 'then', seed: 5, cert: SURE.similar });
    rim(M, box_, FLOOR, FLOOR + hTop + 2.5, 'plaster-out', 'then', [5, 0, SURE.recorded, 0], true);
  }
  lmLog.push(`${lm.name} R ${R}`);
};
{
  const tg = lmBy(/Teatro Grande/), tp = lmBy(/Teatro Piccolo/);
  // Fitted by hand to OpenStreetMap's outlines: the centre of the orchestra, the radius of the seats, the way the
  // stage faces.
  const face = Math.atan2(-49, 7);
  if (tg) theatre(tg, { c: [26, -128], R: 29, r0: 8, face, hTop: 13, roofed: false });
  if (tp) theatre(tp, { c: [78, -125], R: 15, r0: 4.5, face, hTop: 6.5, roofed: true });
}
// The amphitheatre: an elliptical bowl, the arena in its middle (OpenStreetMap's inner ring), the seats rising to the
// outer wall.
{
  const lm = landmarks.find((l) => l.kind === 'amphitheatre');
  if (lm) {
    lmDone.add(lm);
    const R = mbr(lm.rings[0]);
    const inner = places.find((p) => p === lm)?.holes?.[0];
    const Ri = inner ? mbr(close(inner)) : { L: R.L * 0.5, W: R.W * 0.34 };
    // The arena is about 67 by 35 metres (OpenStreetMap's ring takes in the entrances).
    const a1 = R.L / 2, b1 = R.W / 2, a0 = Math.min(Ri.L / 2, 34), b0 = Math.min(Ri.W / 2, 18);
    seats({ c: R.c, U: R.u, V: R.v, a0, b0, a1, b1, from: 0, to: Math.PI * 2, steps: 26, h0: FLOOR + 2.2, h1: FLOOR + 13, layer: 'both', cert: SURE.recorded, m: 56 });
    const ell = (A, B) => [[Array.from({ length: 49 }, (_, j) => { const th = (Math.PI * 2 * j) / 48; return [R.c[0] + R.u[0] * Math.cos(th) * A + R.v[0] * Math.sin(th) * B, R.c[1] + R.u[1] * Math.cos(th) * A + R.v[1] * Math.sin(th) * B]; })]];
    M.at(...R.c);
    floor(M, ell(a0, b0), FLOOR, 'sand', 'then', [0, 2, SURE.recorded, 0]);
    floor(M, ell(a0, b0), FLOOR, 'sand', 'now', [0, 2, SURE.survives, 0]);
    nowOwn.push(ell(a1, b1));
    lmLog.push(`amphitheatre ${R.L.toFixed(0)}×${R.W.toFixed(0)}, arena ${Ri.L.toFixed(0)}×${Ri.W.toFixed(0)}`);
  }
}
// The Large Palaestra and the Quadriporticus: lawns inside colonnades; the palaestra's pool and its plane trees.
for (const lm of landmarks.filter((l) => l.court)) {
  lmDone.add(lm);
  porticus(lm, lm.court, { eave: FLOOR + 6, courtMat: 'garden', nowCourt: 'garden', step: 3.6, stumps: 0.8, colR: 0.36, outerH: lm.kind === 'palaestra-large' ? FLOOR + 6.5 : null });
  if (lm.pool) {
    M.at(...lm.pool.at);
    rim(M, lm.pool.mp, FLOOR - 1.2, FLOOR + 0.2, 'marble', 'both', [0, 1, SURE.survives, 0], false);
    floor(M, lm.pool.mp, FLOOR - 0.4, 'water', 'then', [0, 2, SURE.recorded, 0]);
    floor(M, lm.pool.mp, FLOOR - 1.2, 'ruinfloor', 'now', [0, 2, SURE.survives, 0]);
    // Two rows of plane trees round the lawn.
    for (const [a, b] of edges(grow(lm.court, -6))) for (const p of along(a, b, 9).slice(0, -1)) tree(p, FLOOR, 'both', SURE.recorded, 'round');
  }
}
// Baths, the basilica, the market, the granaries, the Eumachia building and the rest: halls, with a court where the
// building is big (the baths' exercise yard, the market's court with its round kiosk).
for (const lm of landmarks.filter((l) => !lmDone.has(l))) {
  if (lm.kind === 'arch') {
    const R = mbr(lm.rings[0]);
    M.at(...R.c);
    box(M, 'marble', 'then', R.c, FLOOR, R.L, R.W, 8.5, Math.atan2(R.u[1], R.u[0]), [0, 2, SURE.similar, 0], 'top');
    box(M, 'ruin', 'now', R.c, FLOOR, R.L, R.W, 4.5, Math.atan2(R.u[1], R.u[0]), [0, 2, SURE.survives, 0], 'top');
    continue;
  }
  const opens = D.opens.filter((o) => inPoly(centroid(close(o.poly)), lm.mp[0])).map((o) => inter([[close(o.poly)]], grow(lm.mp, -2))).filter((m) => m.length && mpArea(m) > 60);
  if (lm.kind === 'basilica') {
    const R = mbr(lm.rings[0]);
    const { P } = frameOf(R, 1);
    M.at(...R.c);
    rim(M, lm.mp, FLOOR, FLOOR + 11, 'plaster-out', 'then', [7, 0, SURE.recorded, 0], true);
    gable(P, -R.L / 2, R.L / 2, R.W / 2, FLOOR + 11, 4.2, 'then', [7, 2, SURE.similar, 0], 0.4);
    floor(M, lm.mp, FLOOR, 'marble', 'both', [7, 2, SURE.recorded, 0]);
    nowOwn.push(lm.mp);
    // Its 28 great columns, standing today as stumps.
    for (const [a, b] of edges(rectMP(P, -R.L / 2 + 6, R.L / 2 - 6, -R.W / 2 + 6, R.W / 2 - 6))) for (const q of along(a, b, 4.1).slice(0, -1)) { column(q, FLOOR, 10.5, 'then', SURE.recorded, 0.55); stump(q, FLOOR, 0.55); }
  } else if (lm.kind === 'public' && lm.area > 1400) {
    const court = grow(lm.mp, -7);
    porticus(lm, court, { eave: FLOOR + 7, courtMat: /Macellum/.test(lm.name) ? 'slabs' : 'marble', nowCourt: 'ruinfloor', step: 3, stumps: 0.3 });
    if (/Macellum/.test(lm.name)) {
      // The round kiosk in the market's middle, with its pool for the fish.
      const c = centroid(court[0][0]);
      for (let k = 0; k < 12; k++) { const th = (Math.PI * 2 * k) / 12; column([c[0] + Math.cos(th) * 4.2, c[1] + Math.sin(th) * 4.2], FLOOR + 0.6, 4.5, 'then', SURE.similar, 0.3); }
      lathe(M, 'ashlar', 'both', c, FLOOR, [[4.8, 0], [4.8, 0.6], [0.01, 0.6]], 12, [0, 2, SURE.survives, 0]);
      lathe(M, 'roof', 'then', c, FLOOR + 5.1, [[5.4, 0], [0.01, 2.6]], 12, [0, 2, SURE.similar, 0]);
    }
  } else if (lm.kind === 'baths' && lm.area > 1500) {
    const court = opens.length ? opens.flat() : grow(lm.mp, -13);
    hall(lm, { eave: FLOOR + 8.5, courts: court.length ? [court] : [] });
  } else hall(lm, { eave: FLOOR + (lm.kind === 'water' ? 5 : lm.kind === 'palaestra' ? 6 : 8), courts: opens });
  lmDone.add(lm);
}
console.log(`landmarks ${lmDone.size}: ${lmLog.join('; ')}`);
// Under the landmarks in AD 79: their floors (the forum's are made with it).
perTile(diff(landmarkMP, union(...landmarks.filter((l) => l.kind === 'forum').map((l) => l.mp))), (part) => floor(M, part, FLOOR - 0.02, 'floor', 'then', [0, 2, SURE.similar, 0]));

// ---- The town wall, its towers and gates --------------------------------------------------------------------------------
// In AD 79 an unbroken wall of big squared blocks, 8.5 metres high with a walk and battlements along the top, the gates
// vaulted passages through it; today lower and broken, in places only its base.
const WALL_TOP = 8.5;
const inner = [shrink(TOWN, WALL_W).sort((a, b) => mpArea([b]) - mpArea([a]))[0]];
let band = diff(TOWN, inner);
const gateRects = [];
for (const g of D.gates) {
  let best = null;
  for (let i = 1; i < RING.length; i++) { const d = segDist(g.at, RING[i - 1], RING[i]); if (!best || d.d < best.d) best = { ...d, i }; }
  const a = RING[best.i - 1], b = RING[best.i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  let n = [-d[1], d[0]];
  const q = [a[0] + (b[0] - a[0]) * best.t, a[1] + (b[1] - a[1]) * best.t];
  if (!inMP([q[0] + n[0] * 3, q[1] + n[1] * 3], TOWN)) n = [-n[0], -n[1]];
  const w = /Marina/.test(g.name) ? 4.2 : 5.2;
  const P = (s, t) => [q[0] + d[0] * s + n[0] * t, q[1] + d[1] * s + n[1] * t];
  gateRects.push({ g, q, d, n, w, P, mp: rectMP(P, -w / 2, w / 2, -3, WALL_W + 4) });
}
band = diff(band, union(...gateRects.map((r) => r.mp)));
perTile(band, (part) => floor(M, part, WALL_TOP, 'ashlar', 'then', [0, 2, SURE.similar, 0]));
for (const [a, b] of edges(band)) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 0.05) continue;
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
  if (inMP([m[0] + n[0] * 0.05, m[1] + n[1] * 0.05], band)) n = [-n[0], -n[1]];
  M.at(...m);
  quad(M, 'ashlar', 'then', [[...a, -0.4], [...b, -0.4], [...b, WALL_TOP], [...a, WALL_TOP]], [n[0], n[1], 0], [[0, -0.4], [L, -0.4], [L, WALL_TOP], [0, WALL_TOP]], [0, 0, SURE.similar, 0]);
}
// Battlements along the outer edge; today the wall's broken line down the middle of its old width.
{
  let acc = 0, u0 = 0;
  for (let i = 1; i < RING.length; i++) {
    const a = RING[i - 1], b = RING[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.1) continue;
    const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    let n = [-d[1], d[0]];
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (!inMP([m[0] + n[0] * 2, m[1] + n[1] * 2], TOWN)) n = [-n[0], -n[1]];
    const inGate = (p) => gateRects.some((r) => inMP(p, r.mp));
    M.at(...m);
    for (let s = (2.4 - (acc % 2.4)) % 2.4; s < L; s += 2.4) {
      const p = [a[0] + d[0] * s + n[0] * 0.35, a[1] + d[1] * s + n[1] * 0.35];
      if (inGate(p)) continue;
      box(M, 'ashlar', 'then', p, WALL_TOP, 1.3, 0.6, 1.1, Math.atan2(d[1], d[0]), [0, 2, SURE.similar, 0], 'top');
    }
    acc += L;
    // Today.
    const ca = [a[0] + n[0] * WALL_W / 2, a[1] + n[1] * WALL_W / 2], cb = [b[0] + n[0] * WALL_W / 2, b[1] + n[1] * WALL_W / 2];
    if (inGate(m)) { u0 += L; continue; }
    const seed = Math.floor(hash(i, 11) * 255);
    wall(M, ca, cb, { t: WALL_W, base: -0.4, top: (s) => 1.5 + 5.5 * noise1((u0 + s) / 14, 5) + 0.6 * noise1((u0 + s) / 2.5, 6), cert: SURE.survives, mats: ['ashlar', 'ashlar'], faces: [0, 0], seed, layer: 'now', u0, step: 3, caps: false });
    u0 += L;
  }
}
// The gates: the vault over the passage, the paving through it.
for (const r of gateRects) {
  M.at(...r.q);
  const ang = Math.atan2(r.d[1], r.d[0]);
  const c = r.P(0, WALL_W / 2);
  box(M, 'ashlar', 'then', c, 5.6, r.w + 0.2, WALL_W, WALL_TOP - 5.6, ang, [0, 2, SURE.similar, 0], 'all');
  if (/Marina|Ercolano|Nola/.test(r.g.name)) box(M, 'ashlar', 'now', c, 4.6, r.w + 0.2, WALL_W, 2.2, ang, [0, 2, SURE.survives, 0], 'all');
  floor(M, rectMP(r.P, -r.w / 2, r.w / 2, -1, WALL_W + 3), 0.02, 'paving', 'both', [0, 2, SURE.survives, 0], streetUV);
}
// The towers: three storeys on the wall, battlements round the top.
for (const t of D.towers) {
  const r = close(t.poly);
  const mp = union([[r]]);
  if (!mp.length) continue;
  const c = centroid(r);
  M.at(...c);
  rim(M, mp, -0.4, 13, 'ashlar', 'then', [0, 0, SURE.similar, 0], true);
  floor(M, mp, 13, 'ashlar', 'then', [0, 2, SURE.similar, 0]);
  for (const [a, b] of edges(mp)) for (const p of along(a, b, 2.2, 0.6)) box(M, 'ashlar', 'then', p, 13, 0.9, 0.9, 1, 0, [0, 2, SURE.similar, 0], 'top');
  const hNow = /Mercurio/.test(t.name) ? 11 : 4 + rand() * 4;
  rim(M, mp, -0.4, hNow, 'ashlar', 'now', [0, 0, SURE.survives, 0], true);
  floor(M, mp, hNow, 'ashlar', 'now', [0, 2, SURE.survives, 0]);
}

// ---- Today: the ruins (OpenStreetMap's walls at the height they survive to), the buried parts under fields and trees ----
const blocksMP = union(...blocks.map((b) => b.mp));
const ruinGround = diff(inter(blocksMP, DUG), nowOwn.length ? union(...nowOwn) : []);
const ogToday = inter(gardenOpens, ruinGround);
perTile(diff(ruinGround, ogToday), (part) => floor(M, part, FLOOR, 'ruinfloor', 'now', [0, 2, SURE.survives, 0]));
perTile(ogToday, (part) => floor(M, part, FLOOR, 'garden', 'now', [0, 2, SURE.survives, 0]));
const survives = (seed, front) => (s) => FLOOR + (front ? 2.2 : 0.8) + noise1(s / 2.7, seed) * (front ? 2.4 : 2.4) + (noise1(s * 1.7, seed + 9) - 0.5) * 0.35;
let ruinLen = 0;
D.walls.forEach((w, k) => {
  const seed = Math.floor(hash(k, 7) * 255);
  for (const l0 of clipLine(w.pts, AREA)) {
    const l = l0.length > 2 ? simplifyLine(l0, 0.25) : l0;
    let u0 = hash(k, 3) * 30;
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.2) continue;
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (inMP(m, road)) { u0 += L; continue; }
      M.at(...m);
      const front = !!sIdx.near(m, 5.2);
      const sv = survives(seed + i, front), top = (s) => sv(u0 + s);
      wall(M, a, b, { t: 0.45, base: FLOOR, top, cert: SURE.survives, mats: ['ruin', 'ruin'], faces: [1, 1], seed, layer: 'now', u0, aux: front ? 1 : 0, step: 3.5, caps: [i === 1, i === l.length - 1] });
      u0 += L; ruinLen += L;
    }
  }
});
console.log(`ruin walls ${(ruinLen / 1000).toFixed(1)} km`);
// The buried parts: a bank of ash and pumice four metres high, grown over, with trees.
const mound = inter(BURIED, AREA);
const moundField = roofField(mound, { eave: FLOOR - 0.2, slope: 0.85, cap: 4.4 });
perTile(mound, (part) => roof(M, part, { field: moundField, mat: 'meadow', layer: 'now', cell: 4, over: 0, slope: 0.85, cert: SURE.survives }));
{
  const [x0, y0, x1, y1] = bboxOf(mound);
  for (let y = y0 + 5; y < y1; y += 11) for (let x = x0 + 5; x < x1; x += 11) {
    const p = [x + (rand() - 0.5) * 8, y + (rand() - 0.5) * 8];
    if (rand() < 0.45 || !inMP(p, mound)) continue;
    const h = moundField.at(p).h;
    if (h < FLOOR + 2) continue;
    tree(p, h - 0.2, 'now', SURE.survives, rand() < 0.15 ? 'cypress' : 'round');
  }
}

// ---- Cards, names on the model and places to fly to -------------------------------------------------------------------
// town.json: what kinds of place say, and the cards of the landmarks, gates and famous houses, matched to OpenStreetMap's
// names; places.json (the crossroads') adds the kinds of house and shop, and its own famous places by address.
const r2 = (v) => Math.round(v * 100) / 100;
const ring2 = (r) => r.map(([x, y]) => [r2(x), r2(y)]);
const TT = JSON.parse(readFileSync(`${SRC}/town.json`, 'utf8'));
const P0 = JSON.parse(readFileSync(`${SRC}/places.json`, 'utf8'));
const LG = ['en', 'es', 'pt', 'fr', 'de'];
const loc = (o) => (o ? Object.fromEntries(LG.map((k) => [k, o[k]])) : undefined);
const KIND_OF = { other: 'lot', water: 'public', palaestra: 'public', forum: 'public', basilica: 'public', theatre: 'public', amphitheatre: 'public', quadriporticus: 'public', 'palaestra-large': 'public', arch: 'arch', brothel: 'brothel', baths: 'baths', public: 'public', gate: 'gate' };
const kindOf = (k) => KIND_OF[k] ?? (P0.kinds[k] ? k : 'lot');
const curatedFor = (name, kind) => TT.places.find((c) => (c.kind && c.kind === kind) || new RegExp(c.match).test(name ?? ''));
const addrOf = (name) => { const m = (name ?? '').match(/^(.*?)\s*\(([IVX]+[ .,]\s*\d+[^)]*)\)\s*$/); return m ? [m[1].trim(), m[2].trim().replace(/\.$/, '')] : [(name ?? '').trim(), '']; };
const cards = [], labels = [], spots = [];
const cardRing = (r) => ring2(simplify(close(r), 0.3));
function addCard(id, kind, name, rings, at, c) {
  const [nm, addr] = addrOf(name);
  const old = addr && P0.places[addr];
  const card = {
    id, kind: c ? kind : kindOf(kind),
    // OpenStreetMap's own name (in Italian) stands for every language.
    name: loc(c?.name) ?? loc(old?.name) ?? { en: nm || TT.kinds[kindOf(kind)]?.name.en || 'Building' },
    ...(addr ? { addr } : {}),
    ...(c?.text || old?.text ? { text: loc(c?.text ?? old.text), today: loc(c?.today ?? old.today) } : {}),
    at: [r2(at[0]), r2(at[1])],
    poly: rings.map(cardRing),
  };
  cards.push(card);
  if (c?.label) labels.push({ text: card.name, at: card.at, h: c.h ?? 12, far: c.label });
  if (c?.spot) spots.push({ id, name: card.name, at: card.at, dist: c.spot, rank: TT.places.indexOf(c) });
  return card;
}
// OpenStreetMap's outlines: the landmarks, houses, shops and bars (its pool belongs to the Large Palaestra's card).
for (const p of places) {
  if (p.kind === 'pool') continue;
  const lm = landmarks.find((l) => l === p);
  addCard(`o${p.id}`, p.kind === 'gate' ? 'gate' : p.kind, p.name, lm && lm.kind === 'amphitheatre' ? [p.rings[0]] : p.rings, p.at, p.kind === 'gate' ? TT.gates[p.name] : curatedFor(p.name, p.kind));
}
for (const l of landmarks.filter((q) => q.court)) addCard(l.id, l.kind, l.name, l.rings, l.at, curatedFor(l.name, l.kind));
// OpenStreetMap's points: the card takes the plot the point falls in (unless an outline already has it).
for (const q of D.points) {
  if (q.kind === 'quadriporticus') continue;
  const c = curatedFor(q.name, q.kind);
  if (cards.some((k) => k.poly.some((r) => inRing(q.at, r)))) continue;
  const lot = lots.find((l) => inMP(q.at, l.mp));
  const ring = lot ? lot.mp[0][0] : square(q.at[0], q.at[1], 6, 0);
  addCard(`p${cards.length}`, q.kind === 'arch' ? 'house' : q.kind, q.name, [ring], q.at, c);
}
// The gates (OpenStreetMap maps them as points on the wall) and the towers.
for (const r of gateRects) {
  if (cards.some((k) => k.kind === 'gate' && k.poly.some((ring) => inRing(r.q, ring)))) { const k = cards.find((x) => x.kind === 'gate' && x.poly.some((ring) => inRing(r.q, ring))); k.poly = [cardRing(r.mp[0][0])]; continue; }
  const g = TT.gates[r.g.name];
  addCard(`g${cards.length}`, 'gate', r.g.name, [r.mp[0][0]], r.P(0, WALL_W / 2), g ? { ...g } : null);
}
for (const c of cards.filter((k) => k.kind === 'gate')) labels.push({ text: c.name, at: c.at, h: 11, far: 1300 });
for (const t of D.towers) {
  const num = (t.name.match(/[IVX]+$/) ?? [''])[0];
  const name = /Mercurio/.test(t.name) ? TT.tower.mercury : Object.fromEntries(LG.map((k) => [k, TT.tower.name[k].replace('{0}', num)]));
  cards.push({ id: `t${t.id ?? cards.length}`, kind: 'tower', name, at: centroid(close(t.poly)).map(r2), poly: [cardRing(t.poly)] });
}
// In town.json's order (the forum first, the houses last), the crossroads' detailed model before them all.
spots.sort((a, b) => a.rank - b.rank);
for (const sp of spots) delete sp.rank;
spots.unshift({ id: 'crossroads', name: TT.crossroads, at: [0, 0], dist: 110 });
const kinds = Object.fromEntries([...Object.entries(P0.kinds), ...Object.entries(TT.kinds)].map(([k, v]) => [k, { name: loc(v.name), text: loc(v.text), today: loc(v.today) }]));
console.log(`cards ${cards.length} (${cards.filter((c) => c.text).length} with their own text), labels ${labels.length}, spots ${spots.length}`);

// ---- The plan and the meshes ------------------------------------------------------------------------------------------
const plan = {
  about: "Pompeii inside its walls in AD 79 and today, made by scripts/data/city3d/pompeii/build-city.mjs from OpenStreetMap (© OpenStreetMap contributors, ODbL) and rules. Metres east (x) and north (y) of the crossroads of Via dell'Abbondanza and Via Stabiana, which build.mjs makes apart.",
  licence: 'ODbL 1.0 (derived from OpenStreetMap)',
  origin: XR.origin, floor: FLOOR,
  bounds: bboxOf(TOWN).map(r2),
  ring: ring2(RING),
  streets: Object.values(streets.filter((s) => s.name && s.src === 'osm').reduce((a, s) => { (a[s.name] ??= { name: s.name, cls: s.cls, c: s.c, f: s.f, lines: [] }).lines.push(ring2(s.pts)); return a; }, {})),
  places: cards, kinds, labels, spots,
  dug: DUG.map((poly) => ring2(simplify(poly[0], 1))),
  meshes: null, bin: 'city.bin',
};
const { buf, index } = pack(M, new Set(['roof', 'floor', 'garden', 'marble', 'ruinfloor', 'sidewalk', 'meadow', 'water', 'tree', 'slabs', 'sand']));
plan.meshes = index;
mkdirSync(OUT, { recursive: true });
const gz = gzipSync(buf, { level: 9 });
writeFileSync(`${OUT}/city.bin`, gz);
writeFileSync(`${OUT}/city.json`, JSON.stringify(plan) + '\n');
const tris = index.reduce((s, m) => s + m.ni / 3, 0), verts = index.reduce((s, m) => s + m.n, 0);
const byMat = {}; for (const m of index) byMat[`${m.mat}|${m.layer}`] = (byMat[`${m.mat}|${m.layer}`] ?? 0) + m.ni / 3;
console.log(`meshes ${index.length}, vertices ${verts}, triangles ${Math.round(tris)}; bin ${(buf.byteLength / 1e6).toFixed(2)} MB, gzipped ${(gz.byteLength / 1e6).toFixed(2)} MB; plan ${(JSON.stringify(plan).length / 1e3).toFixed(0)} kB`);
console.log(Object.entries(byMat).map(([k, v]) => `${k} ${Math.round(v)}`).join('  '));
if (process.argv.includes('--svg2')) {
  const S = 2.2, ox = 610, oy = 490;
  const X = (x) => ((x + ox) * S).toFixed(1), Y = (y) => ((oy - y) * S).toFixed(1);
  const path = (r) => r.map((p, i) => `${i ? 'L' : 'M'}${X(p[0])},${Y(p[1])}`).join('') + 'Z';
  const mpPath = (mp) => mp.map((poly) => poly.map(path).join('')).join('');
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${1300 * S}" height="${740 * S}" style="background:#f4f1ea">`];
  out.push(`<path d="${mpPath(BURIED)}" fill="#9fcf8f" fill-opacity="0.5"/>`);
  out.push(`<path d="${mpPath(carriage)}" fill="#888"/>`);
  for (const lot of lots) out.push(`<path d="${mpPath(lot.mp)}" fill="${lot.place ? '#d9895b' : lot.eave > 6 ? '#c9a27e' : '#e3c4a3'}" stroke="#7a5a40" stroke-width="0.6" fill-rule="evenodd"/>`);
  for (const c of cores) out.push(`<path d="${mpPath(c.mp)}" fill="#7fae5a" stroke="#555" stroke-width="0.4"/>`);
  for (const lot of lots) for (const c of lot.courts) out.push(`<path d="${mpPath(c.mp)}" fill="${c.kind === 'compluvium' ? '#4a8ad0' : c.kind === 'peristyle' ? '#3a9a3a' : '#5bbf5b'}"/>`);
  out.push(`<path d="${mpPath(landmarkMP)}" fill="#b05fb0" fill-opacity="0.6"/>`);
  out.push(`<path d="${path(RING)}" fill="none" stroke="#a00" stroke-width="2"/>`);
  out.push('</svg>');
  writeFileSync(process.argv[process.argv.indexOf('--svg2') + 1], out.join('\n'));
}
