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
import { union, diff, inter, square, bufferLine, grow, mpArea, ringArea, inMP, inPoly, inRing, segDist, edges, SegIndex, clipLine, len, rng, hash, noise1, onward } from '../geom.mjs';
import { MILL, Meshes, wall, roof, roofField, floor, rim, box, lathe, quad, tri, pack } from '../mesh.mjs';
import { frontFrame, fillOpenings, eaves, balcony as drawBalcony, notice } from '../facade.mjs';
import { hoursOf } from '../hours.mjs';
import { castellum, GATE, herculaneumGate } from './gate.mjs';
import { PLOTS, coreCrop, KINDS as FARMED, CORE_NOTE, FIELD_NOTE } from './plots.mjs';

const SRC = 'scripts/data/city3d/pompeii';
const OUT = 'public/data/city3d/pompeii';
const D = JSON.parse(readFileSync(`${SRC}/osm-city.json`, 'utf8'));
const XR = JSON.parse(readFileSync(`${SRC}/osm-crossroads.json`, 'utf8'));
const SVG = process.argv.includes('--svg') ? process.argv[process.argv.indexOf('--svg') + 1] : null;
let chance = rng(1079);
const rand = () => chance();
const SURE = { survives: 0, recorded: 1, similar: 2, imagined: 3 };

// ---- The town and the crossroads left out -----------------------------------------------------------------------------
const close = (r) => (r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1] ? r : [...r, r[0]]);
const r2 = (v) => Math.round(v * 100) / 100;
const nrmOf = (A, B, C) => { const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]]; const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; return n[2] < 0 ? n.map((x) => -x / l) : n.map((x) => x / l); };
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
// (The plots replanted with vines today are dug out too, though no wall runs there: `vines`. The streets, the blocks and the
// houses are laid out without them, so that they stay as they are.)
const VINES = union(...D.green.filter((g) => g.kind === 'vineyard').map((g) => [[close(g.poly)]]));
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
// The forum's porticoes (v0.84.0): OpenStreetMap maps a way round the square under its colonnades. It parts the blocks
// as a street does, but no cart went there: no carriageway, kerbs or stepping stones; the porticoes' floor instead, and
// people walking.
const FORUM_P = D.places.find((p) => p.kind === 'forum' && /^Foro/.test(p.name ?? '') && !/Triangolare/.test(p.name));
const FORUM_MP = FORUM_P ? [[close(Array.isArray(FORUM_P.poly[0][0]) ? FORUM_P.poly[0] : FORUM_P.poly)]] : [];
const porticoWalks = [];
if (FORUM_MP.length) {
  const zone = grow(FORUM_MP, 4.5);
  const kept = [];
  for (const s of streets) {
    // Every 2 metres, then cut into runs in the forum's porticoes and runs outside them.
    const pts = [s.pts[0]];
    for (let i = 1; i < s.pts.length; i++) {
      const a = s.pts[i - 1], b = s.pts[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
      for (let k = 1; k <= n; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    const flag = (i) => inMP([(pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2], zone);
    if (!pts.some((_, i) => i && flag(i))) { kept.push(s); continue; }
    let run = [pts[0]], cur = flag(1);
    const flush = () => { if (run.length > 1 && len(run) > 3) (cur ? porticoWalks : kept).push({ ...s, pts: run, ...(cur ? { cls: 'portico', c: 0 } : {}) }); };
    for (let i = 1; i < pts.length; i++) {
      const f = flag(i);
      if (f !== cur) { flush(); run = [pts[i - 1]]; cur = f; }
      run.push(pts[i]);
    }
    flush();
  }
  streets.length = 0;
  streets.push(...kept);
  console.log(`forum porticoes: ${porticoWalks.length} runs, ${porticoWalks.reduce((s, w) => s + len(w.pts), 0).toFixed(0)} m`);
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
const dugShape = (dug) => {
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
  return union(inter(union(...u.map((poly) => [poly.map((r) => { const q = simplify(r, 3.5); return q.length >= 4 ? q : r; })]).filter((p) => mpArea(p) > 200)), INSIDE), CROSS);
};
const DUG0 = dugShape(dug), DUG = union(DUG0, inter(grow(VINES, 2.5), INSIDE));
const BURIED = diff(INSIDE, DUG);
const dugAt = (p) => inMP(p, DUG);

// ---- Tiles -------------------------------------------------------------------------------------------------------------
const GRID = { x0: -600, y0: -240, w: 320, h: 240 };
const TOWN_M = new Meshes(GRID), SCRAP = new Meshes(GRID);
let M = TOWN_M;
// The insides of the houses to walk into (v0.85.0): a file of their own, loaded after the town is on the screen.
const TOWN_IN = new Meshes(GRID);
let MI = TOWN_IN;
const TILES = [];
for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { const x0 = GRID.x0 + i * GRID.w, y0 = GRID.y0 + j * GRID.h; TILES.push({ c: [x0 + GRID.w / 2, y0 + GRID.h / 2], box: [[[x0, y0], [x0 + GRID.w, y0], [x0 + GRID.w, y0 + GRID.h], [x0, y0 + GRID.h], [x0, y0]]] }); }
/** A big shape cut by the tiles, each piece made in its own tile. */
const perTile = (mp, fn) => { for (const t of TILES) { const part = inter(mp, t.box); if (part.length) { M.at(...t.c); fn(part); } } };
const centroid = (r) => { let x = 0, y = 0, a = 0; for (let i = 1; i < r.length; i++) { const c = r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1]; a += c; x += (r[i - 1][0] + r[i][0]) * c; y += (r[i - 1][1] + r[i][1]) * c; } return Math.abs(a) < 1e-9 ? r[0] : [x / (3 * a), y / (3 * a)]; };

// ---- Heights ------------------------------------------------------------------------------------------------------------
const FLOOR = 0.3;
const EAVE1 = FLOOR + 4.5, EAVE2 = FLOOR + 6.9; // one storey, two storeys (as at the crossroads)
const SLOPE = 0.3;
// The roofs' overhang past the plots' edges (v0.87.0: 0.6, from 0.35, so the eaves over the street read as eaves; the
// fronts' outer faces stand on the edges since v0.87.1, their middle lines before),
// and whether every street's fronts get the solid boards, leaves, shutters and rafters (false: the main streets only).
const OVER = 0.6, FULL_FRONTS = false;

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
// The forum's north end (v0.84.0): open paving between the square and the Temple of Jupiter and along its sides, out
// to the streets (no houses there).
const FORUM_OPEN = (() => {
  const jup = landmarks.find((l) => /Giove/.test(l.name));
  if (!FORUM_MP.length || !jup) return [];
  const fr = FORUM_MP[0][0], jc = jup.at;
  // The forum's edge nearest the temple, and the temple's outline: the ground they span.
  let best = null;
  for (let i = 1; i < fr.length; i++) { const d = Math.hypot((fr[i - 1][0] + fr[i][0]) / 2 - jc[0], (fr[i - 1][1] + fr[i][1]) / 2 - jc[1]); if (!best || d < best.d) best = { d, a: fr[i - 1], b: fr[i] }; }
  return diff([[hull([best.a, best.b, ...jup.rings[0].slice(0, -1)])]], union(facadeBuf, FORUM_MP));
})();
// The landmarks stop at the street fronts, as the houses do: the streets are drawn to the rules' widths, not to
// OpenStreetMap's outlines, which reach into them by up to a few metres (the Central Baths 2 m into Via Stabiana: a
// wall across the pavement, the floor and the yard's sand over the carriageway). The arches stand over the street,
// and the forum's square is where the streets end. Their mapped rings (lm.rings) stay as they are: the builders that
// square a building on them keep its size; and so does the mapped outline (lm.osmMP), which the forum's porticoes
// stop at, so they keep out of the strips given up.
const keepsOutline = (l) => l.kind === 'arch' || (l.kind === 'forum' && !/Triangolare/.test(l.name));
{
  // The cut follows the streets' buffer, which bends at every point of their lines: it is made half a metre wider
  // and then straightened by as much, so the walls and the courts drawn in from them run straight (not a saw of short
  // beams) and still keep out of the street. The strip it leaves is paved, with the block's other strips.
  const cutBuf = union(...streets.map((s) => bufferLine(s.pts, s.f + 0.5)));
  for (const l of landmarks) {
    l.osmMP = l.mp;
    if (keepsOutline(l) || mpArea(inter(l.mp, facadeBuf)) <= 1) continue;
    const cut = diff(l.mp, cutBuf).filter((p) => mpArea([p]) > 10).sort((p, q) => mpArea([q]) - mpArea([p]));
    if (!cut.length) continue;
    l.mp = cut.map((poly) => poly.map((r) => { const t = simplifyLine(r, 0.5); return t.length >= 4 ? t : r; }));
    if (l.court) l.court = inter(l.court, l.mp);
  }
}
const landmarkMP = union(...landmarks.map((p) => p.mp), FORUM_OPEN);
const plotMP = union(...landmarks.map((p) => p.osmMP), FORUM_OPEN);
/** A landmark's outline drawn in by d metres, for its court: the pieces big enough to be one, the largest first. (Drawing
 * an outline in leaves slivers at its inner corners, which would each have their colonnade.) */
const inset = (mp, d) => grow(mp, -d).filter((p) => mpArea([p]) > 20).sort((p, q) => mpArea([q]) - mpArea([p]));
{
  const inStreets = landmarks.filter((l) => !keepsOutline(l) && mpArea(inter(l.mp, facadeBuf)) > 1);
  if (inStreets.length) throw new Error(`landmarks reaching into the streets: ${inStreets.map((l) => l.name).join(', ')}`);
}

// ---- Plots: OpenStreetMap's houses and shops, then plots cut by rule along the streets -------------------------------
const lots = []; // {mp, place?, o, f (inward), l (along), dug, eave, courts}
let strips = 0; // thin strips left out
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
      const A = mpArea([poly]);
      if (A < 12) continue;
      // A thin strip left between a mapped house and the street is no plot (v0.84.0): it is paved, and the house
      // behind it has the front.
      if (!extra.place) { let per = 0; for (let i = 1; i < poly[0].length; i++) per += Math.hypot(poly[0][i][0] - poly[0][i - 1][0], poly[0][i][1] - poly[0][i - 1][1]); if (A / (per / 2) < 2.2) { strips++; continue; } }
      lots.push({ mp: [poly], block: b, ...extra });
    }
    taken = taken.length ? union(taken, mp) : mp;
  };
  // Landmarks are made apart; they take their ground first: by their mapped outlines, so the plots (and all the
  // houses' chances after them) stay as they were; the strip a landmark gives up to the street is paved.
  const lm = inter(b.mp, plotMP);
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
  lot.dug = inMP(lot.at, DUG0);
  const main = streets.some((st) => st.cls === 'main' && st.pts.some((p, i) => i && segDist(lot.o, st.pts[i - 1], p).d < st.f + 2));
  const kind = lot.place?.kind;
  lot.eave = kind === 'shop' || kind === 'bar' ? (main && rand() < 0.6 ? EAVE2 : EAVE1) : rand() < (main ? 0.55 : 0.25) ? EAVE2 : EAVE1;
  lot.seed = Math.floor(rand() * 255);
  lot.cert = lot.place ? SURE.recorded : lot.dug ? SURE.similar : SURE.imagined;
}

// A few big houses open on a street that is not the nearest to their middle (v0.85.0): the House of the Faun on Via
// della Fortuna, the Vettii on their lane. town.json says which.
const DOMUS_CUR = JSON.parse(readFileSync(`${SRC}/town.json`, 'utf8')).places.filter((p) => p.domus);
for (const lot of lots) {
  const cur = lot.place && DOMUS_CUR.find((p) => new RegExp(p.match).test(lot.place.name));
  if (!cur) continue;
  lot.cur = cur.domus;
  if (!cur.domus.front) continue;
  const re = new RegExp(cur.domus.front);
  let best = null;
  for (const fr of lot.block.fronts) {
    // The street outside this edge (the fronts' n points into the block).
    const m = [(fr.a[0] + fr.c[0]) / 2 - fr.n[0] * 3, (fr.a[1] + fr.c[1]) / 2 - fr.n[1] * 3];
    let st = null, sd = 12;
    for (const s of streets) for (let i = 1; i < s.pts.length; i++) { const d = segDist(m, s.pts[i - 1], s.pts[i]).d; if (d < sd) { sd = d; st = s; } }
    if (!st || !re.test(st.name)) continue;
    const d = segDist(lot.at, fr.a, fr.c).d;
    if (!best || d < best.d) best = { d, fr };
  }
  if (!best) { console.warn(`no front on ${cur.domus.front} for ${lot.place.name}`); continue; }
  const fr = best.fr, t = (lot.at[0] - fr.a[0]) * fr.d[0] + (lot.at[1] - fr.a[1]) * fr.d[1];
  lot.fr = fr; lot.o = [fr.a[0] + fr.d[0] * t, fr.a[1] + fr.d[1] * t]; lot.f = fr.n; lot.l = fr.d;
}
// ---- The ground farmed inside the walls (Phase 4, step 2; plots.mjs) ----------------------------------------------------
// The vineyards, orchards and gardens the excavators found take the place of the houses imagined there. Those houses are
// gone, but still drawn, to nowhere (SCRAP), so that chance falls for all the others as it did before.
const plots = [];
/** A round building's outline, `d` metres further out. */
const around = (ring, d) => { const h = simplify(close(hull(ring)), 1), c = centroid(h); return h.slice(0, -1).map((p) => { const L = Math.hypot(p[0] - c[0], p[1] - c[1]); return [p[0] + ((p[0] - c[0]) / L) * d, p[1] + ((p[1] - c[1]) / L) * d]; }); };
for (const def of PLOTS) {
  const own = def.vines ? inter(grow(def.vines.map((at) => D.green.find((g) => g.kind === 'vineyard' && inRing(at, close(g.poly)))).map((g) => [close(g.poly)]), def.grow ?? 2), INSIDE)
    : def.open ? def.open.flatMap((at) => D.opens.filter((o) => inRing(at, close(o.poly)))).map((o) => [close(o.poly)])
    : inter([[close(def.round ? around(landmarks.find((l) => l.kind === def.round[0]).mp[0][0], def.round[1]) : def.ring)]], INSIDE);
  // (An OpenStreetMap garden is there already: only what grows in it is new.)
  if (def.open && !def.clear) { plots.push({ def, mp: own, gone: [], old: true }); continue; }
  let zone = diff(own, union(facadeBuf, landmarkMP, ...plots.map((p) => p.mp)));
  const gone = [];
  for (const lot of lots) {
    if (lot.gone) continue;
    const s = mpArea(inter(lot.mp, zone));
    if (s < 1) continue;
    if (!lot.place && s > (def.clear ?? def.take ?? 0.35) * lot.area) { lot.gone = true; gone.push(lot); }
  }
  const kept = lots.filter((l) => !l.gone && overlaps(bboxOf(l.mp), bboxOf([...zone, ...gone.flatMap((g) => g.mp)])));
  zone = diff(inter(union(zone, ...gone.map((l) => l.mp)), union(...blocks.map((b) => b.mp))), union(...kept.map((l) => l.mp), ...plots.map((p) => p.mp))).filter((p) => mpArea([p]) > 12);
  plots.push({ def, mp: zone, gone });
}
// ---- The Herculaneum Gate's ground (Phase 5, step 2; gate.mjs) ------------------------------------------------------------
// It is 14 metres wide and 18 deep: the houses imagined there give it up, and a way on to the pavements behind it. Each is
// drawn anew without that ground after all the others, by a chance of its own, so that those stay as they are (as above).
const ercolano = (() => {
  const g = D.gates.find((q) => /Ercolano/.test(q.name));
  let best = null;
  for (let i = 1; i < RING.length; i++) { const d = segDist(g.at, RING[i - 1], RING[i]); if (!best || d.d < best.d) best = { ...d, i }; }
  // Its outer front stands on the town wall's line: from one jog of it to the next, across the street's own way.
  const a = RING[best.i - 1], b = RING[best.i], st = streets.flatMap((s) => (/Consolare/.test(s.name) ? [s.pts] : [])).map((l) => (Math.hypot(l[0][0] - g.at[0], l[0][1] - g.at[1]) < Math.hypot(l.at(-1)[0] - g.at[0], l.at(-1)[1] - g.at[1]) ? l : [...l].reverse())).sort((p, q) => Math.hypot(p[0][0] - g.at[0], p[0][1] - g.at[1]) - Math.hypot(q[0][0] - g.at[0], q[0][1] - g.at[1]))[0];
  let far = st[1], acc = 0;
  for (let i = 1; i < st.length && acc < GATE.deep; i++) { acc += Math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1]); far = st[i]; }
  const L = Math.hypot(far[0] - st[0][0], far[1] - st[0][1]), n = [(far[0] - st[0][0]) / L, (far[1] - st[0][1]) / L], d = [-n[1], n[0]], q = [a[0] + (b[0] - a[0]) * best.t, a[1] + (b[1] - a[1]) * best.t];
  const P = (s, u) => [q[0] + d[0] * s + n[0] * u, q[1] + d[1] * s + n[1] * u], ring = (l) => [[[...l, l[0]].map(([s, u]) => P(s, u))]], H = GATE.half + 0.35, E = GATE.deep + 0.3;
  return { q, d, n, P, mp: ring([[-GATE.half, 0], [GATE.half, 0], [GATE.half, GATE.deep], [-GATE.half, GATE.deep]]), clear: ring([[-H, -4], [H, -4], [H, E], [5.7, E], [5.7, E + 1.6], [4.6, E + 3.2], [-4.6, E + 3.2], [-5.7, E + 1.6], [-5.7, E], [-H, E]]) };
})();
/** The water's house by the Vesuvius Gate, as wide as there is room for between the street and its neighbour. */
const waterHouse = (() => {
  const lm = landmarks.find((l) => l.kind === 'water'), r = lm.rings[0], [a, b] = edges([[r]]).map(([p, q]) => (p[0] < q[0] ? [p, q] : [q, p])).filter(([p, q]) => q[1] > p[1]).sort((x, y) => (x[0][1] + x[1][1]) - (y[0][1] + y[1][1]))[0];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], v = [-u[1], u[0]], w = 7.2, d = 7, mid = L / 2 - 2.05, o = [a[0] + u[0] * mid, a[1] + u[1] * mid];
  const P = (s, t) => [o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t], ring = (m) => [[[P(-w / 2 - m, -m), P(w / 2 + m, -m), P(w / 2 + m, d + m), P(-w / 2 - m, d + m), P(-w / 2 - m, -m)]]];
  lm.cardMP = ring(0.1);
  return { lm, w, d, P, mp: ring(0), clear: ring(0.15) };
})();
{
  const said = [];
  for (const zone of [ercolano.clear, union(waterHouse.clear, [[[waterHouse.P(-3.9, -9), waterHouse.P(9, -9), waterHouse.P(9, 0), waterHouse.P(-3.9, 0), waterHouse.P(-3.9, -9)]]])]) for (const lot of [...lots]) {
    if (lot.gone || lot.place || mpArea(inter(lot.mp, zone)) < 0.3) continue;
    const rest = diff(lot.mp, zone).filter((p) => mpArea([p]) > 60).sort((p, q) => mpArea([q]) - mpArea([p]))[0];
    lot.gone = true;
    if (rest) { const mp = [[rest[0]]]; lots.push({ ...lot, gone: false, late: true, mp, area: mpArea(mp), at: centroid(rest[0]) }); }
    said.push(`${Math.round(lot.area)} → ${rest ? Math.round(mpArea([rest])) : 0} m²`);
  }
  console.log(`houses that make room for the gate and the water's house: ${said.join(', ')}`);
}
for (const c of cores) {
  c.all = c.mp;
  c.mp = diff(c.mp, union(...plots.filter((p) => !p.old).map((p) => p.mp))).filter((p) => mpArea([p]) > 12);
  // (Beside a garden with a card of its own nothing is made up.)
  c.crop = plots.some((p) => p.old && mpArea(inter(c.mp, p.mp)) > 20) ? null : coreCrop(c.all);
}
console.log(`plots ${plots.map((p) => `${p.def.id} ${Math.round(mpArea(p.mp))} m² (${p.gone.length} houses out)`).join(', ')}`);
// ---- Courtyards: an atrium open to the sky, a garden behind in the deeper plots ------------------------------------------
const rect = (o, f, l, d0, d1, l0, l1) => [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]].map(([a, b]) => { const d = d0 + (d1 - d0) * b, q = l0 + (l1 - l0) * a; return [o[0] + f[0] * d + l[0] * q, o[1] + f[1] * d + l[1] * q]; })];
const gardenOpens = union(...D.opens.filter((o) => o.kind === 'garden' || o.kind === 'grass').map((o) => [[close(o.poly)]]));
for (const lot of lots) {
  lot.courts = [];
  const kind = lot.place?.kind;
  if (kind && kind !== 'house' && kind !== 'other') continue;
  // OpenStreetMap draws some houses' courtyards as holes in their outline (the House of the Vettii's peristyle): the
  // hole is the house's own garden (v0.85.0).
  const holes = lot.mp.flatMap((p) => p.slice(1)).filter((r) => Math.abs(ringArea(r)) > 25);
  if (holes.length) {
    lot.mp = lot.mp.map((p) => [p[0]]);
    for (const r of holes) lot.courts.push({ mp: [[r]], kind: 'garden', src: 'osm', cols: [] });
  }
  // OpenStreetMap's gardens in it.
  const og = holes.length ? diff(inter(lot.mp, gardenOpens), union(...lot.courts.map((c) => c.mp))) : inter(lot.mp, gardenOpens);
  for (const poly of og) if (mpArea([poly]) > 25) lot.courts.push({ mp: [poly], kind: 'garden', src: 'osm', cols: [] });
  const { o, f, l } = lot;
  const pr = lot.mp[0][0].map((p) => [(p[0] - o[0]) * f[0] + (p[1] - o[1]) * f[1], (p[0] - o[0]) * l[0] + (p[1] - o[1]) * l[1]]);
  const Dm = Math.max(...pr.map((p) => p[0])), l0 = Math.min(...pr.map((p) => p[1])), l1 = Math.max(...pr.map((p) => p[1]));
  const W = l1 - l0;
  if (lot.area < 110 || Dm < 10 || W < 7) continue;
  const inner = grow(lot.mp, -1.6);
  const dc = Math.max(5, Math.min(10, 0.3 * Dm)), od = Math.max(2.2, Math.min(4, 0.14 * Dm)), ow = Math.max(2.2, Math.min(4.5, 0.2 * W));
  // One atrium, or two side by side in the grandest houses (the House of the Faun).
  const nA = lot.cur?.atria ?? 1;
  for (let ia = 0; ia < nA; ia++) {
    const lc0 = l0 + (W * (ia + 0.5)) / nA, owA = nA > 1 ? Math.max(2.2, Math.min(4.5, (0.2 * W) / nA)) : ow;
    // Where the outline is skewed, a little deeper in or nearer the middle until it fits (a second atrium only).
    const tries = ia === 0 ? [[0, 0]] : [0, 2, 4, 6].flatMap((dd) => [0, 1.5, 3].map((dl) => [dd, dl]));
    for (const [dd, dl] of tries) {
      const dcA = dc + dd, lc = lc0 + Math.sign((l0 + l1) / 2 - lc0) * dl;
      const comp = [rect(o, f, l, dcA - od / 2, dcA + od / 2, lc - owA / 2, lc + owA / 2)];
      if (mpArea(inter(comp, inner)) > 0.95 * mpArea(comp) && !inter(comp, union(...lot.courts.map((c) => c.mp).concat([[]]))).length) {
        lot.courts.push({ mp: comp, kind: 'compluvium', src: 'rule', cols: [], basin: { o, f, l, d0: dcA - od / 2, d1: dcA + od / 2, l0: lc - owA / 2, l1: lc + owA / 2 } });
        break;
      }
    }
  }
  const lc = (l0 + l1) / 2;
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
        lot.courts.push({ mp, kind: 'peristyle', src: 'rule', cols, frame: { g0, g1, gl0, gl1 } });
      }
    }
  }
}
console.log(`thin strips left out ${strips}`);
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
  // Its face to the carriageway (v0.84.0: it faced the pavement, and the ground showed through under its edge).
  quad(M, 'kerb', layer, [[...a, 0], [...b, 0], [...b, FLOOR], [...a, FLOOR]], [-out[0], -out[1], 0], [[0, 0], [L, 0], [L, FLOOR], [0, FLOOR]], [0, 2, layer === 'both' ? SURE.survives : SURE.imagined, 0]);
}
// The strip inside the town wall.
perTile(diff(diff(INSIDE, facadeBuf), union(...blocks.map((b) => b.mp))).filter((p) => mpArea([p]) > 1), (part) => floor(M, inter(part, AREA), FLOOR, 'sidewalk', 'then', [0, 2, SURE.similar, 0]));

// ---- Meshes: the houses and shops in AD 79 ------------------------------------------------------------------------------
const lotIdx = new Map(); // a 20 m grid of plots, to find the neighbour across an edge
for (const [k, lot] of lots.entries()) { const [x0, y0, x1, y1] = bboxOf(lot.mp); for (let gy = Math.floor(y0 / 20); gy <= Math.floor(y1 / 20); gy++) for (let gx = Math.floor(x0 / 20); gx <= Math.floor(x1 / 20); gx++) { const key = `${gx},${gy}`; if (!lotIdx.has(key)) lotIdx.set(key, []); lotIdx.get(key).push(k); } }
let withGone = true;
const lotAt = (p) => { for (const k of lotIdx.get(`${Math.floor(p[0] / 20)},${Math.floor(p[1] / 20)}`) ?? []) if ((withGone || !lots[k].gone) && inMP(p, lots[k].mp)) return lots[k]; return null; };
const blockEdgeIdx = new SegIndex(edges(blocks.flatMap((b) => b.mp)), 8);
const onBlockEdge = (p) => { const n = blockEdgeIdx.near(p, 0.3); return !!n; };
let straightened = 0;
/** A plot's ring with its street fronts straightened (v0.87.1): along the block's edge the outlines carry steps of a
 * few centimetres (OpenStreetMap's and the streets' clipping), and each became a front of its own, with a slot at
 * every step. Points on a run of front edges within 0.25 m of a straight line go; the run's ends stay, where the
 * neighbours' walls meet it. */
function straightFronts(ring) {
  const n = ring.length, keep = ring.map(() => true);
  const front = [];
  for (let i = 1; i < n; i++) front.push(onBlockEdge([(ring[i - 1][0] + ring[i][0]) / 2, (ring[i - 1][1] + ring[i][1]) / 2]));
  const dp = (i0, i1) => {
    let far = -1, fd = 0.25;
    for (let k = i0 + 1; k < i1; k++) { const dk = segDist(ring[k], ring[i0], ring[i1]).d; if (dk > fd) { fd = dk; far = k; } }
    if (far < 0) { for (let k = i0 + 1; k < i1; k++) keep[k] = false; return; }
    dp(i0, far); dp(far, i1);
  };
  for (let i = 0; i < front.length; ) {
    if (!front[i]) { i++; continue; }
    let j = i;
    while (j + 1 < front.length && front[j + 1]) j++;
    if (j > i) dp(i, j + 1);
    i = j + 1;
  }
  if (keep.every(Boolean)) return ring;
  straightened += keep.filter((k) => !k).length;
  return ring.filter((_, k) => keep[k]);
}
// Every plot, once, before anything is laid out in it: with the walls alone straight, the ceilings and roofs still
// followed the steps and came through them as a dark line under the eaves.
for (const lot of lots) lot.mp = lot.mp.map((poly) => [straightFronts(poly[0]), ...poly.slice(1)]);
// A plot's edge set back a little from the block's (an outline OpenStreetMap draws inside the street front), and along
// it: a front too, with the strip before it paved (v0.84.0).
const nearBlockEdge = (a, b) => {
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], k = blockEdgeIdx.near(m, 2.8);
  if (!k) return false;
  if (k.d < 0.3) return true;
  const [p, q] = blockEdgeIdx.segs[k.i], L1 = Math.hypot(b[0] - a[0], b[1] - a[1]), L2 = Math.hypot(q[0] - p[0], q[1] - p[1]);
  return L1 > 1.5 && Math.abs((b[0] - a[0]) * (q[0] - p[0]) + (b[1] - a[1]) * (q[1] - p[1])) / (L1 * L2 || 1) > 0.94;
};
const colProfile = (h) => [[0.24, 0], [0.24, h - 0.3], [0.34, h - 0.05], [0.34, h]];
// ---- Houses to walk into (v0.85.0) -------------------------------------------------------------------------------------
// In the dug-out part the bigger houses with an atrium are drawn inside too, laid out as Roman houses were: from the
// street door the entrance passage (fauces); the atrium round its opening to the sky (compluvium) with the rain basin
// (impluvium) under it; bedrooms (cubicula) down its sides and two open bays (alae) at its far end; the tablinum facing
// the door, dining rooms (triclinia) beside it; behind, the peristyle's garden in its colonnade with rooms off its walks,
// or a small garden (hortus). OpenStreetMap maps the walls of the ruins only in part, so the rooms are laid out by rule
// (as sure as "like other buildings of the time"); its gardens and columns are kept where it maps them.
const TI = 0.3; // an inner wall's thickness
const ROOM_KINDS = ['fauces', 'atrium', 'ala', 'cubiculum', 'tablinum', 'triclinium', 'peristyle', 'exedra', 'hortus', 'garden'];
const roomsOut = []; // the rooms, for their cards
const DM = { houses: 0, skipped: 0, rooms: 0, walls: 0, doors: 0, peristyles: 0, horti: 0 };
for (const lot of lots) {
  if (lot.place && lot.place.kind !== 'house') continue;
  if (!lot.dug || lot.area < 150) continue;
  const comps = lot.courts.filter((c) => c.kind === 'compluvium').sort((a, b) => a.basin.l0 - b.basin.l0);
  if (!comps.length) continue;
  const { o, f, l } = lot;
  const P = (d, q) => [o[0] + f[0] * d + l[0] * q, o[1] + f[1] * d + l[1] * q];
  const DQ = (p) => [(p[0] - o[0]) * f[0] + (p[1] - o[1]) * f[1], (p[0] - o[0]) * l[0] + (p[1] - o[1]) * l[1]];
  const pr = lot.mp[0][0].map(DQ);
  const Dm = Math.max(...pr.map((p) => p[0])), L0 = Math.min(...pr.map((p) => p[1])), L1 = Math.max(...pr.map((p) => p[1]));
  // Where the plot's outline is along a line into it (the front wall stands on it).
  const frontAt = (q) => { for (let d = -4; d < 14; d += 0.1) if (inMP(P(d, q), lot.mp)) return d; return null; };
  const inside = (d, q) => inMP(P(d, q), lot.mp);
  const hC = Math.min(lot.eave - 0.3, FLOOR + 4.1), hA = lot.eave - 0.3;
  const W_ = []; // walls: { a: [d, q], b: [d, q], ops: [[from, to, head]] } (from and to: metres along the wall from a)
  const R_ = []; // rooms: { k, d0, d1, q0, q1 } or { k, mp }
  const doors = []; // the street doors, on the outline: [d, q]
  const atria = [];
  const horti = [];
  const peri = lot.courts.find((c) => c.kind === 'peristyle' && c.frame);
  const osmC = lot.courts.filter((c) => c.src === 'osm');
  // How deep the front part (atrium, tablinum) may reach: to the peristyle, or to OpenStreetMap's gardens.
  const Dback = peri ? peri.frame.g0 : osmC.length ? Math.min(...osmC.flatMap((c) => c.mp[0][0].map((p) => DQ(p)[0]))) - 2.6 : Infinity;
  const cuts = [L0, ...comps.slice(1).map((c, i) => (comps[i].basin.l1 + c.basin.l0) / 2), L1];
  let ok = true;
  const door = (at, w = 1.05, head = FLOOR + 2.45) => [at - w / 2, at + w / 2, head];
  // A strip of rooms from d0 to d1 between q = s0 and s1, its doors in the wall at q = wq (one of its edges); a wide
  // strip is two or more rows of rooms, the outer ones opening into the inner. kindOf(d middle, depth, first): the room.
  const strip = (s0, s1, wq, d0, d1, wa, kindOf, deep, ala, wb = d1) => {
    const nc = Math.max(1, Math.ceil((s1 - s0) / 5.5)), cw = (s1 - s0) / nc, out = wq === s1 ? -1 : 1;
    const n = Math.max(1, Math.round((d1 - d0) / deep)), dd = (d1 - d0) / n;
    for (let j = 1; j < n; j++) W_.push({ a: [d0 + j * dd, s0 === L0 ? s0 - 1 : s0], b: [d0 + j * dd, s1 === L1 ? s1 + 1 : s1], ops: [] });
    for (let ci = 0; ci < nc; ci++) {
      const qa = wq + out * ci * cw, qb = qa + out * cw, ops = [];
      for (let j = n - 1; j >= 0; j--) {
        const r0 = d0 + j * dd, r1 = r0 + dd, dm = (r0 + r1) / 2;
        const k = ci === 0 ? kindOf(dm, dd, j === 0) : 'cubiculum';
        R_.push({ k, d0: r0, d1: r1, q0: Math.min(qa, qb), q1: Math.max(qa, qb) });
        ops.push(k === 'ala' && ala ? [r0 + 0.3 - wa, r1 - 0.3 - wa, Math.min(hC, FLOOR + 3.6)] : door(dm - wa));
      }
      W_.push({ a: [wa, qa], b: [wb, qa], ops });
    }
  };
  for (const [k, c] of comps.entries()) {
    const b = c.basin, uL0 = cuts[k], uL1 = cuts[k + 1], lc = (b.l0 + b.l1) / 2;
    const fr0 = frontAt(lc);
    if (fr0 === null) { ok = false; break; }
    const front = fr0 + 0.225; // the front wall's inner face
    const aw = Math.max(6.5, Math.min(14, b.l1 - b.l0 + 6.4));
    let aL0 = Math.max(uL0, lc - aw / 2), aL1 = Math.min(uL1, lc + aw / 2);
    if (aL0 - uL0 < 2.6) aL0 = uL0;
    if (uL1 - aL1 < 2.6) aL1 = uL1;
    let aD0 = Math.max(front + 3.2, b.d0 - 2.8);
    if (aD0 > b.d0 - 0.8) aD0 = b.d0 - 0.8;
    let aD1 = b.d1 + 2.8;
    if (aD0 - front < 1.6 || aD1 > Dm - 0.6) { ok = false; break; }
    // The atrium must lie in the plot: where the outline cuts a corner off (a shop in the front, the House of the
    // Faun's second atrium), the atrium is made smaller on that side, down to a walk of 1.2 m round its basin;
    // past that, the house stays shut.
    const corners = () => [[aD0, aL0 + 0.2], [aD0, aL1 - 0.2], [aD1, aL0 + 0.2], [aD1, aL1 - 0.2]].map(([d, q]) => inside(d, q));
    for (let it = 0, cs = corners(); it < 40 && !cs.every(Boolean); it++, cs = corners()) {
      const [a, bq, c2, d2] = cs;
      let moved = false;
      if ((!bq || !d2) && aL1 - 0.4 >= b.l1 + 1.2) { aL1 -= 0.4; moved = true; }
      if ((!a || !c2) && aL0 + 0.4 <= b.l0 - 1.2) { aL0 += 0.4; moved = true; }
      if (!moved && (!a || !bq) && aD0 + 0.4 <= b.d0 - 1.2) { aD0 += 0.4; moved = true; }
      if (!moved && (!c2 || !d2) && aD1 - 0.4 >= b.d1 + 1.2) { aD1 -= 0.4; moved = true; }
      if (!moved) break;
    }
    if (!corners().every(Boolean)) { ok = false; break; }
    // The back of the front part: the tablinum's band, then the peristyle or OpenStreetMap's garden, or a garden here.
    const back = Math.min(Dback, Dm);
    // (The House of the Vettii has none: its atrium opens straight on to the peristyle.)
    let tB = back - aD1 >= 2.6 && lot.cur?.tablinum !== false ? Math.min(back, aD1 + 5.5) : aD1;
    if (!Number.isFinite(Dback) && Dm - tB > 4 && tB > aD1) horti.push({ d0: tB + TI / 2, d1: Dm, q0: uL0, q1: uL1 });
    const behind = Number.isFinite(Dback) || horti.length > 0 || tB < Dm - 2;
    atria.push({ b, c, aD0, aD1, aL0, aL1, lc, k });
    // The entrance passage, from the street door to the atrium; a room either side of it where there is room.
    const fqL = lc - 1.0 - aL0 >= 2.2 ? lc - 1.0 : aL0, fqR = aL1 - (lc + 1.0) >= 2.2 ? lc + 1.0 : aL1;
    doors.push([fr0, lc]);
    R_.push({ k: 'fauces', d0: front, d1: aD0, q0: fqL, q1: fqR });
    if (fqL > aL0) { W_.push({ a: [fr0, fqL], b: [aD0, fqL], ops: [] }); R_.push({ k: 'cubiculum', d0: front, d1: aD0, q0: aL0, q1: fqL }); }
    if (fqR < aL1) { W_.push({ a: [fr0, fqR], b: [aD0, fqR], ops: [] }); R_.push({ k: 'cubiculum', d0: front, d1: aD0, q0: fqR, q1: aL1 }); }
    // The atrium's front wall: the passage opens into it; the front rooms' doors.
    {
      const ops = [[fqL - aL0, fqR - aL0, Math.min(hC, FLOOR + 3.3)]];
      if (fqL > aL0) ops.push(door((aL0 + fqL) / 2 - aL0));
      if (fqR < aL1) ops.push(door((fqR + aL1) / 2 - aL0));
      W_.push({ a: [aD0, aL0], b: [aD0, aL1], ops });
    }
    R_.push({ k: 'atrium', d0: aD0, d1: aD1, q0: aL0, q1: aL1 });
    // The rooms down the atrium's sides (and on beside the front rooms and the tablinum), each with its door on the
    // atrium's side; the last on each side in the atrium's length is an ala, open across.
    for (const [s0, s1, wq] of [[uL0, aL0, aL0], [aL1, uL1, aL1]]) {
      if (s1 - s0 < 2.6) continue;
      let alaDone = false;
      strip(s0, s1, wq, front, tB, fr0, (dm, dd) => {
        if (dm > aD0 && dm < aD1 && !alaDone && dd > 2.4) { alaDone = true; return 'ala'; }
        return dm < aD1 ? 'cubiculum' : 'triclinium';
      }, 3.8, true);
    }
    // Between two atria's houses (the House of the Faun): a wall down the cut.
    if (k > 0) W_.push({ a: [fr0, uL0], b: [tB, uL0], ops: [] });
    // The tablinum facing the door, a dining room either side of it where there is room.
    if (tB > aD1) {
      const Wc = aL1 - aL0, tw = Wc >= 8.6 ? Math.min(5.2, Wc - 4.6) : Wc;
      const t0 = lc - tw / 2, t1 = lc + tw / 2;
      const ops = [[Math.max(t0, aL0) + 0.35 - aL0, Math.min(t1, aL1) - 0.35 - aL0, Math.min(hC, FLOOR + 3.6)]];
      const backOps = [];
      R_.push({ k: 'tablinum', d0: aD1, d1: tB, q0: Math.max(t0, aL0), q1: Math.min(t1, aL1) });
      if (tw < Wc) {
        for (const [q0, q1] of [[aL0, t0], [t1, aL1]]) {
          R_.push({ k: 'triclinium', d0: aD1, d1: tB, q0, q1 });
          ops.push(door((q0 + q1) / 2 - aL0, 1.2));
          backOps.push(door((q0 + q1) / 2 - uL0, 1.2));
        }
        W_.push({ a: [aD1, t0], b: [tB, t0], ops: [] }, { a: [aD1, t1], b: [tB, t1], ops: [] });
      }
      W_.push({ a: [aD1, aL0], b: [aD1, aL1], ops });
      // Its back: open on to the garden behind (a wide opening), or a wall.
      if (behind) {
        backOps.push(tw > 3 ? [Math.max(t0, aL0) + 0.5 - uL0, Math.min(t1, aL1) - 0.5 - uL0, Math.min(hC, FLOOR + 3.4)] : door(lc - uL0, 1.4));
        // The side strips' last rooms open on to it too.
        if (aL0 - uL0 >= 2.6) backOps.push(door((uL0 + aL0) / 2 - uL0));
        if (uL1 - aL1 >= 2.6) backOps.push(door((aL1 + uL1) / 2 - uL0));
        W_.push({ a: [tB, uL0 - (k === 0 ? 1 : 0)], b: [tB, uL1 + (k === comps.length - 1 ? 1 : 0)], ops: backOps.map(([a, b2, h]) => [a + (k === 0 ? 1 : 0), b2 + (k === 0 ? 1 : 0), h]) });
      }
    } else if (behind) {
      // No room for a tablinum: the atrium's back wall, with a door through to the garden behind.
      const adj = k === 0 ? 1 : 0, wide = lot.cur?.tablinum === false && aL1 - aL0 > 5;
      W_.push({ a: [aD1, uL0 - adj], b: [aD1, uL1 + (k === comps.length - 1 ? 1 : 0)], ops: [wide ? [aL0 + 1.2 - uL0 + adj, aL1 - 1.2 - uL0 + adj, Math.min(hC, FLOOR + 3.6)] : door(lc - uL0 + adj, 1.4)] });
    }
  }
  if (!ok) { DM.skipped++; continue; }
  // The peristyle laid out by rule: rooms down both sides off its walks, a room across the back of the garden.
  if (peri) {
    const { g0, g1, gl0, gl1 } = peri.frame;
    for (const [s0, s1, wq] of [[L0, gl0, gl0], [gl1, L1, gl1]]) {
      if (s1 - s0 < 2.4) continue;
      strip(s0, s1, wq, g0, Dm, g0, (dm, dd, first) => (first && dd > 3.5 ? 'triclinium' : 'cubiculum'), 4.2, false, Dm + 1);
    }
    R_.push({ k: 'peristyle', d0: g0, d1: g1, q0: gl0, q1: gl1 });
    if (Dm - g1 >= 2.8) R_.push({ k: 'exedra', d0: g1, d1: Dm, q0: gl0, q1: gl1 });
    DM.peristyles++;
  }
  // OpenStreetMap's gardens: a colonnade round them where it maps the columns (the peristyles of the House of the
  // Faun); the walks round them open, under the roof.
  for (const c of osmC) {
    let near = (D.columns ?? []).map((q) => q.at).filter((p) => inMP(p, lot.mp) && (inMP(p, c.mp) || edges(c.mp).some(([a, b]) => segDist(p, a, b).d < 3.5)));
    // Where OpenStreetMap maps no columns round a garden known to have had them (the House of the Vettii): a column
    // at each corner and about every 2.8 m along its edges.
    if (near.length < 4 && lot.cur?.peristyle) {
      near = [];
      for (const [a, b] of edges(c.mp)) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2.8)); for (let i = 0; i < n; i++) near.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); }
    }
    if (near.length >= 4) {
      const hp = hull(near);
      c.mp = inter(union(c.mp, [[[...hp, hp[0]]]]), lot.mp);
      c.cols = near;
      c.kind = 'peristyle';
      DM.peristyles++;
    }
    R_.push({ k: c.kind === 'peristyle' ? 'peristyle' : 'garden', mp: inter(grow(c.mp, 2.6), lot.mp), osm: true });
  }
  // A small garden at the back of the houses without a peristyle: open to the sky.
  for (const h of horti) {
    const mp = inter([[[P(h.d0, h.q0 - 1), P(h.d0, h.q1 + 1), P(h.d1 + 1, h.q1 + 1), P(h.d1 + 1, h.q0 - 1), P(h.d0, h.q0 - 1)]]], lot.mp);
    if (mpArea(mp) < 12) continue;
    lot.courts.push({ mp, kind: 'garden', src: 'rule', hortus: true, cols: [] });
    R_.push({ k: 'hortus', mp });
    DM.horti++;
  }
  lot.domus = { W: W_, R: R_, doors: doors.map(([d, q]) => P(d, q)), atria, hC, hA, P, DQ, fr: doors.map(([d]) => d) };
  lot.doorDone = true;
  DM.houses++;
  DM.walls += W_.length;
  DM.doors += W_.reduce((s, w) => s + w.ops.length, 0);
  for (const r of R_) {
    const mp = r.mp ?? inter([[[P(r.d0, r.q0), P(r.d0, r.q1), P(r.d1, r.q1), P(r.d1, r.q0), P(r.d0, r.q0)]]], lot.mp);
    if (!mp.length) continue;
    const big = mp.reduce((a, p) => (mpArea([p]) > mpArea([a]) ? p : a));
    if (mpArea([big]) < 2) continue;
    roomsOut.push({ k: r.k, poly: big[0].map((x) => x.map(r2)), lot });
    DM.rooms++;
  }
}
console.log('houses to walk into', DM);
// Drawing a house to walk into: its inner walls with their doorways, the ceilings, the atrium's roof sloping in to its
// opening and the basin under it, the colonnade round the peristyle's garden.
function drawDomus(lot) {
  const M = MI.at(...lot.at);
  const { W, P, hC, hA, atria } = lot.domus;
  const ec = [lot.seed, 2, SURE.similar, 0];
  // Inside the outer walls' faces (v0.87.1): on the plot's edge, the inside walls' ends and the ceilings' edges showed
  // on the street fronts as thin lines.
  const within = grow(lot.mp, -0.12);
  for (const w of W) {
    const a = P(...w.a), b = P(...w.b);
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3) continue;
    for (const piece of clipLine([a, b], within)) {
      const p0 = piece[0], p1 = piece.at(-1), s0 = Math.hypot(p0[0] - a[0], p0[1] - a[1]), L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if (L < 0.4) continue;
      const openings = w.ops.map(([t0, t1, head]) => ({ t0: t0 - s0, t1: t1 - s0, sill: FLOOR, head }))
        .filter((q) => q.t1 > 0.25 && q.t0 < L - 0.25).map((q) => ({ ...q, t0: Math.max(0.15, q.t0), t1: Math.min(L - 0.15, q.t1) }));
      wall(M, p0, p1, { t: TI, base: FLOOR, top: () => hA, mats: ['plaster-in', 'plaster-in'], faces: [1, 1], seed: Math.floor(hash(p0[0], p0[1]) * 255), cert: SURE.similar, layer: 'then', openings, step: 4, noTop: true, reveal: 'plaster-in', lintel: 'wood' });
    }
  }
  // The ceilings: flat under the rooms and the walks; in the atrium, sloping down to the opening.
  const courtsMP = union(...lot.courts.map((c) => c.mp));
  const atriumMP = union(...atria.map((t) => [[[P(t.aD0, t.aL0), P(t.aD0, t.aL1), P(t.aD1, t.aL1), P(t.aD1, t.aL0), P(t.aD0, t.aL0)]]]));
  const ceil = diff(diff(within, courtsMP), atriumMP);
  floor(M, ceil, hC, 'wood', 'then', ec, undefined, true);
  for (const t of atria) {
    const { b, c } = t, h2 = hA - 0.7;
    const A = [[t.aD0, t.aL0], [t.aD0, t.aL1], [t.aD1, t.aL1], [t.aD1, t.aL0]], C = [[b.d0, b.l0], [b.d0, b.l1], [b.d1, b.l1], [b.d1, b.l0]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, pts = [[...P(...A[i]), hA], [...P(...A[j]), hA], [...P(...C[j]), h2], [...P(...C[i]), h2]];
      const Lq = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
      quad(M, 'wood', 'then', pts, nrmOf(pts[0], pts[1], pts[2]).map((v) => -v), [[0, 0], [Lq, 0], [Lq, 2], [0, 2]], ec);
    }
    // The opening's edge, up from the sloping ceiling to the roof; the basin under it: a kerb of marble round the water.
    rim(M, c.mp, h2, lot.eave + 0.05, 'plaster-out', 'then', [lot.seed, 0, lot.cert, 0], false);
    const inner = grow(c.mp, -0.3);
    rim(M, c.mp, FLOOR, FLOOR + 0.2, 'marble', 'then', ec, true);
    if (inner.length) {
      floor(M, diff(c.mp, inner), FLOOR + 0.2, 'marble', 'then', ec);
      rim(M, inner, FLOOR + 0.05, FLOOR + 0.2, 'marble', 'then', ec, false);
      floor(M, inner, FLOOR + 0.06, 'water', 'then', [0, 2, lot.cert, 0]);
    }
  }
  // The House of the Faun: its bronze dancing faun on a little base in the basin of the main atrium.
  if (lot.cur?.statue === 'faun' && atria.length) {
    const t = atria.reduce((x, y) => (P(x.b.d0, x.lc)[0] < P(y.b.d0, y.lc)[0] ? x : y)); // the western one, the Tuscan atrium
    const ctr = P((t.b.d0 + t.b.d1) / 2, t.lc), ang = Math.atan2(lot.l[1], lot.l[0]), eb = [lot.seed, 2, SURE.recorded, 0];
    box(M, 'marble', 'then', ctr, FLOOR, 0.62, 0.62, 0.62, ang, eb);
    const s = 0.62, h0 = FLOOR + 0.62;
    lathe(M, 'bronze', 'then', ctr, h0, [[0.001, 0], [0.13, 0], [0.12, 0.72], [0.17, 0.95], [0.2, 1.25], [0.15, 1.42], [0.07, 1.48], [0.1, 1.56], [0.1, 1.72], [0.001, 1.8]].map(([r, h]) => [r * s, h * s]), 8, eb);
    for (const sg of [-1, 1]) box(M, 'bronze', 'then', [ctr[0] + lot.l[0] * sg * 0.15, ctr[1] + lot.l[1] * sg * 0.15], h0 + 1.3 * s, 0.06, 0.06, 0.5, ang, eb);
  }
  // Its second atrium (the eastern one) is tetrastyle: four columns at the corners of the opening hold up its roof.
  if (lot.cur?.tetrastyle && atria.length > 1) {
    const t = atria.reduce((x, y) => (P(x.b.d0, x.lc)[0] > P(y.b.d0, y.lc)[0] ? x : y)), b = t.b, h2 = hA - 0.7;
    for (const [d, q] of [[b.d0 + 0.25, b.l0 + 0.25], [b.d0 + 0.25, b.l1 - 0.25], [b.d1 - 0.25, b.l0 + 0.25], [b.d1 - 0.25, b.l1 - 0.25]]) lathe(M, 'column', 'then', P(d, q), FLOOR + 0.2, colProfile(h2 - FLOOR - 0.2).map(([r, h]) => [r * 1.25, h]), 8, [lot.seed, 2, SURE.recorded, 0]);
  }
  // The gardens: a colonnade round the peristyle, the beam and the upper wall over it; the sides without columns walled
  // (a wide opening into the room behind); a garden without columns walled round with a door in each side.
  for (const c of lot.courts) {
    if (c.kind === 'compluvium') continue;
    const cc = c.src === 'osm' ? SURE.recorded : SURE.similar;
    floor(M, c.mp, FLOOR, 'garden', 'then', [lot.seed, 2, cc, 0]);
    if (c.hortus) continue;
    const top = c.cols.length ? hC : lot.eave;
    for (const p of c.cols) lathe(M, 'column', 'then', p, FLOOR, colProfile(hC - FLOOR), 6, [lot.seed, 2, cc, 0]);
    if (c.cols.length) rim(M, c.mp, hC, lot.eave, 'plaster-out', 'then', [lot.seed, 0, lot.cert, 1], false);
    for (const [a, b] of edges(c.mp)) {
      const Le = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (Le < 0.5) continue;
      if (c.cols.filter((p) => segDist(p, a, b).d < 0.7).length >= 2) continue;
      const half = c.cols.length ? Math.min(2, Le / 2 - 0.8) : Math.min(0.6, Le / 2 - 0.6);
      const openings = Le > 2.5 && half > 0.4 ? [{ t0: Le / 2 - half, t1: Le / 2 + half, sill: FLOOR, head: Math.min(top - 0.3, FLOOR + (c.cols.length ? 3.2 : 2.45)) }] : [];
      const n = [-(b[1] - a[1]) / Le, (b[0] - a[0]) / Le], leftIn = inMP([(a[0] + b[0]) / 2 + n[0] * 0.3, (a[1] + b[1]) / 2 + n[1] * 0.3], c.mp);
      wall(M, a, b, { t: TI, base: FLOOR, top: () => top, mats: leftIn ? ['plaster-out', 'plaster-in'] : ['plaster-in', 'plaster-out'], faces: leftIn ? [0, 1] : [1, 0], seed: lot.seed, cert: cc, layer: 'then', openings, step: 4, noTop: !c.cols.length, reveal: 'plaster-in', lintel: 'wood' });
    }
  }
}
// ---- The street level (v0.84.0): where the streets meet, and the street shrines at some of those corners -------------
// A street's end on another street: a junction. Each end keeps the street it meets (for the stepping stones).
const junctions = [];
const ends = [];
for (const st of streets) for (const [E, F] of [[st.pts[0], st.pts[1]], [st.pts.at(-1), st.pts.at(-2)]]) {
  let other = null, best = 1.6;
  for (const x of SS) { if (x.st === st) continue; const sd = segDist(E, x.a, x.b); if (sd.d < best) { best = sd.d; other = x.st; } }
  if (!other) continue;
  const L = Math.hypot(F[0] - E[0], F[1] - E[1]) || 1;
  ends.push({ st, E, dir: [(F[0] - E[0]) / L, (F[1] - E[1]) / L], other });
  if (!junctions.some((j) => Math.hypot(j.p[0] - E[0], j.p[1] - E[1]) < 6)) junctions.push({ p: E, main: st.cls === 'main' || other.cls === 'main' });
}
// Where two streets cross and both go on: four ends, one into each arm.
{
  const X = (p1, p2, p3, p4) => { const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]); if (Math.abs(d) < 1e-9) return null; const t = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d, u = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d; return t > 0.02 && t < 0.98 && u > 0.02 && u < 0.98 ? [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t] : null; };
  const bb = SS.map((x) => [Math.min(x.a[0], x.b[0]), Math.min(x.a[1], x.b[1]), Math.max(x.a[0], x.b[0]), Math.max(x.a[1], x.b[1])]);
  let n = 0;
  for (let i = 0; i < SS.length; i++) for (let j = i + 1; j < SS.length; j++) {
    const A = SS[i], B = SS[j];
    if (A.st === B.st || bb[i][0] > bb[j][2] || bb[j][0] > bb[i][2] || bb[i][1] > bb[j][3] || bb[j][1] > bb[i][3]) continue;
    const p = X(A.a, A.b, B.a, B.b);
    if (!p) continue;
    // Not where one of them ends anyway (that is a junction already).
    if (ends.some((e) => Math.hypot(e.E[0] - p[0], e.E[1] - p[1]) < 3)) continue;
    for (const [S, O] of [[A, B], [B, A]]) {
      const L = Math.hypot(S.b[0] - S.a[0], S.b[1] - S.a[1]) || 1, d = [(S.b[0] - S.a[0]) / L, (S.b[1] - S.a[1]) / L];
      ends.push({ st: S.st, E: p, dir: d, other: O.st, cross: true }, { st: S.st, E: p, dir: [-d[0], -d[1]], other: O.st, cross: true });
    }
    if (!junctions.some((q) => Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) < 6)) junctions.push({ p, main: A.st.cls === 'main' || B.st.cls === 'main' });
    n++;
  }
  console.log(`street crossings ${n}`);
}
// The shrines of the crossroads' gods: an altar and a painting on the corner house, at about one main crossing in
// three (Pompeii has dozens; where each stood is known only in the excavated part, and not to this map).
const shrineSpots = [];
for (const j of junctions) {
  if (!j.main || !inMP(j.p, AREA) || rand() > 0.33) continue;
  const k = blockEdgeIdx.near(j.p, 9);
  if (!k) continue;
  const [p, q] = blockEdgeIdx.segs[k.i], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
  if (L < 5) continue;
  const d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
  // From the corner nearest the crossing, two metres along the front.
  const s = k.t * L < L / 2 ? 2.2 : L - 2.2;
  shrineSpots.push({ p: [p[0] + d[0] * s, p[1] + d[1] * s], at: j.p, used: false });
}
// The street fronts (v0.84.0, the street level): each plot's front cut into units of four to five metres, each a shop
// open to the street, a house door, a back door or a bare wall; small windows upstairs on the two-storey fronts, a
// wooden balcony on some along the main streets, painted notices on the bare walls, the big houses' doors between
// stone pilasters with benches beside them. The shops are rooms of their own (the plots behind are not divided yet),
// with their counters, jars, ovens and goods.
const streetOf = (p) => { const k = sIdx.near(p, 14); return k ? SS[k.i].st : null; };
const SHOPS = new Set(['shop', 'bar', 'bakery', 'fullery']);
const FR = { units: 0, shops: 0, shut: 0, noRoom: 0, shrines: 0, doors: 0, open: 0, windows: 0, balconies: 0, notices: 0, benches: 0, frames: 0, counters: 0, ovens: 0, amphorae: 0 };
const millsOut = []; // the mills with room for a beast to walk round them (src/city3d/animals.ts)
const ringsOut = [], roomsSoFar = []; // the rings beasts walk in; every shop's room, to keep the two apart
const shopsOut = []; // where people stop: in front of an open shop (for people.ts)
const doorsOut = []; // the street doors people come and go by
const shrinesOut = []; // the street shrines, for their cards
const amph = [[0.001, 0], [0.17, 0.3], [0.2, 0.6], [0.06, 0.95], [0.05, 1.08], [0.001, 1.1]];
function frontage(lot, kind, a, b, L, d, n, leftIn, mats, faces, e, ends) {
  // n points out of the plot, to the street; t > 0 is outside the wall's middle line. The wall stands inside the plot,
  // its outer face on the edge (v0.87.1): the walls beside it (a corner, the step up from a lower neighbour) stand on
  // the edges too, and the corners close; half a wall out over the pavement, every corner had a slot in it.
  a = [a[0] - n[0] * 0.225, a[1] - n[1] * 0.225];
  b = [b[0] - n[0] * 0.225, b[1] - n[1] * 0.225];
  const P = (s, t) => [a[0] + d[0] * s + n[0] * t, a[1] + d[1] * s + n[1] * t];
  const ang = Math.atan2(d[1], d[0]);
  // A shelf against a room's back wall: its top and its edge.
  const shelf = (c, h, wd, ce) => { const p0 = [c[0] - d[0] * wd / 2, c[1] - d[1] * wd / 2], p1 = [c[0] + d[0] * wd / 2, c[1] + d[1] * wd / 2], o = [n[0] * 0.32, n[1] * 0.32];
    quad(M, 'wood', 'then', [[p0[0], p0[1], h], [p1[0], p1[1], h], [p1[0] + o[0], p1[1] + o[1], h], [p0[0] + o[0], p0[1] + o[1], h]], [0, 0, 1], [[0, 0], [wd, 0], [wd, 0.3], [0, 0.3]], ce);
    quad(M, 'wood', 'then', [[p0[0] + o[0], p0[1] + o[1], h - 0.05], [p1[0] + o[0], p1[1] + o[1], h - 0.05], [p1[0] + o[0], p1[1] + o[1], h], [p0[0] + o[0], p0[1] + o[1], h]], [n[0], n[1], 0], [[0, 0], [wd, 0], [wd, 0.05], [0, 0.05]], ce); };
  const st = streetOf(P(L / 2, 2));
  const main = st?.cls === 'main', lane = !st || st.cls === 'lane';
  const walk = st ? Math.max(0.6, st.f - st.c - 0.25) : 1; // the pavement's width in front
  const two = lot.eave > 6;
  const big = kind === 'house' && lot.area > 380;
  const nU = L < 3.4 ? 1 : Math.max(1, Math.round(L / (main ? 4.4 : 5.2)));
  const w = L / nU;
  const T = 0.225; // half the wall
  const ops = [];
  const rooms = [];
  let doorU = -1;
  if (!SHOPS.has(kind) && !lot.doorDone && L > 3) { doorU = Math.floor(nU / 2); lot.doorDone = true; }
  // A house to walk into (v0.85.0): its street doors where its entrance passages begin, open; no shops (the rooms
  // behind are the house's).
  const dDoors = lot.domus ? lot.domus.doors.filter((p) => segDist(p, a, b).d < 0.8).map((p) => (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) : [];
  // A balcony over the pavement along a two-storey front on a main street; its windows are doors.
  const balcony = two && main && L > 5 && walk > 1.2 && rand() < 0.22;
  const m = P(L / 2, 0);
  for (let k = 0; k < nU; k++) {
    const s0 = k * w, s1 = s0 + w, c = (s0 + s1) / 2;
    let use;
    const shrine = shrineSpots.find((sp) => !sp.used && Math.abs((sp.p[0] - a[0]) * n[0] + (sp.p[1] - a[1]) * n[1]) < 1.8 && (() => { const t = (sp.p[0] - a[0]) * d[0] + (sp.p[1] - a[1]) * d[1]; return t > s0 + 0.6 && t < s1 - 0.6; })());
    const dHere = lot.domus ? dDoors.find((sd) => sd >= s0 - 0.01 && sd < s1 + 0.01) : undefined;
    if (dHere !== undefined) use = 'door';
    else if (shrine && w > 2.2) { shrine.used = true; use = 'shrine'; }
    else if (lot.domus) use = 'blank';
    else if (SHOPS.has(kind)) use = k === 0 && kind !== 'shop' ? kind : 'shop';
    else if (k === doorU) use = 'door';
    else { const x = rand(); use = main ? (x < 0.62 ? 'shop' : x < 0.7 ? 'door2' : 'blank') : lane ? (x < 0.12 ? 'shop' : x < 0.3 ? 'door2' : 'blank') : (x < 0.32 ? 'shop' : x < 0.47 ? 'door2' : 'blank'); }
    if (use === 'shop' && main && !lot.place && rand() < 0.12) use = 'bar';
    if (use === 'shrine') {
      // The painting on the wall, the altar on the pavement before it, a little roof of tiles over the painting.
      const p0 = P(c - 0.85, T + 0.015), p1 = P(c + 0.85, T + 0.015), lr = d[0] * -n[1] + d[1] * n[0] > 0;
      const [qa, qb] = lr ? [p0, p1] : [p1, p0];
      quad(M, 'fresco', 'then', [[...qa, FLOOR + 1.25], [...qb, FLOOR + 1.25], [...qb, FLOOR + 2.85], [...qa, FLOOR + 2.85]], [n[0], n[1], 0], [[0, 0], [1, 0], [1, 1], [0, 1]], [lot.seed, 0, SURE.similar, 0]);
      box(M, 'counter', 'then', P(c, T + 0.32), FLOOR, 1.1, 0.6, 1.0, ang, [lot.seed, 2, SURE.similar, 0]);
      box(M, 'roof', 'then', P(c, T + 0.2), FLOOR + 2.95, 2.0, 0.42, 0.1, ang, [lot.seed, 2, SURE.similar, 0]);
      shrinesOut.push({ at: P(c, T + 0.6).map(r2), poly: [P(c - 1, T), P(c + 1, T), P(c + 1, T + 0.9), P(c - 1, T + 0.9), P(c - 1, T)].map((x) => x.map(r2)) });
      FR.shrines++;
    }
    if (w < 2.4 && use !== 'door' && use !== 'door2') use = w < 1.6 || lot.domus ? 'blank' : 'door2';
    FR.units++;
    if (use === 'shop' || use === 'bar' || use === 'bakery' || use === 'fullery') {
      const head = FLOOR + 2.8 + rand() * 0.3;
      const q = { t0: s0 + 0.4, t1: s1 - 0.4, sill: FLOOR, head, kind: 'shop', use };
      ops.push(q);
      FR.shops++;
      // How deep the shop's room can go inside the plot.
      // (Its back corners may reach into the next plot: those are hollow for now, and the room hides them.)
      const blk = lot.block.mp;
      const depth = [use === 'bakery' ? 7.5 : 5.2, 4.4, 3.6, 2.8, 2.2].find((dd) => inMP(P(c, -dd - 0.5), lot.mp) && inMP(P(s0 + 0.35, -dd - 0.4), blk) && inMP(P(s1 - 0.35, -dd - 0.4), blk));
      if (depth == null && !inMP(P(c, -2.8), lot.mp)) { ops.pop(); FR.shops--; FR.noRoom++; continue; }
      // (A corner house's other shop, whose room would lie across the ring of a mill, stays shut.)
      const over = depth != null && ringsOut.some((ring) => ring.some((p) => inPoly(p, [[P(s0, 0), P(s1, 0), P(s1, -T - depth), P(s0, -T - depth), P(s0, 0)]])));
      if (depth == null || rand() < 0.12 || over) { q.shut = true; FR.shut++; continue; }
      rooms.push({ s0: s0 + 0.2, s1: s1 - 0.2, depth, q, use });
    } else if (use === 'door' || use === 'door2') {
      const dw = dHere !== undefined ? 1.5 : use === 'door2' ? 1.1 : big ? 2.1 : 1.5, head = use === 'door2' ? FLOOR + 2.4 : big ? FLOOR + 3.5 : FLOOR + 2.8;
      const cd = dHere ?? c;
      ops.push({ t0: cd - dw / 2, t1: cd + dw / 2, sill: FLOOR, head, kind: 'door', use, open: dHere !== undefined, frame: use === 'door' && (big || rand() < 0.2), bench: use === 'door' && big && walk > 1.05 && rand() < 0.6 });
      if (dHere === undefined) doorsOut.push([...P(cd, T + 0.5), Math.atan2(-n[1], -n[0])].map(r2));
      FR.doors++;
    } else if (!two && kind === 'house' && rand() < 0.45) {
      // A small window high up in a bare wall.
      ops.push({ t0: c - 0.25, t1: c + 0.25, sill: FLOOR + 2.35, head: FLOOR + 2.85, kind: 'slit' });
    }
    // Upstairs: small windows; behind a balcony, doors onto it.
    if (two) {
      const nW = w > 3.8 ? 2 : 1;
      for (let j = 0; j < nW; j++) {
        const cc = s0 + (w * (j + 0.5)) / nW;
        if (balcony && cc > 0.9 && cc < L - 0.9) ops.push({ t0: cc - 0.45, t1: cc + 0.45, sill: FLOOR + 4.05, head: FLOOR + 6.0, kind: 'updoor' });
        else ops.push({ t0: cc - 0.32, t1: cc + 0.32, sill: FLOOR + 4.4, head: FLOOR + 5.2, kind: 'window' });
        FR.windows++;
      }
    }
    // A painted notice on a bare stretch.
    if (use === 'blank' && w > 2.2 && rand() < (main ? 0.5 : lane ? 0.08 : 0.25)) {
      const W = Math.min(w - 0.7, 1.6 + rand() * 1.3), H = 0.9 + rand() * 0.45, h0 = FLOOR + 1.6 + rand() * 0.25;
      notice(M, frontFrame(a, d, n, T), c, W, H, h0, { seed: lot.seed, cert: SURE.similar });
      FR.notices++;
    }
  }
  const wo = { t: 0.45, base: FLOOR, top: () => lot.eave, mats, faces, seed: lot.seed, cert: lot.cert, layer: 'then', aux: e[3], openings: ops, step: 4, caps: false, noTop: true, reveal: 'plaster-out', lintel: 'wood' };
  wall(M, a, b, { ...wo, one: leftIn ? 1 : 0 });
  // Its inner face only in a house to walk into (elsewhere nobody sees it), with the insides.
  if (lot.domus) wall(MI.at(...lot.at), a, b, { ...wo, one: leftIn ? 0 : 1, facesOnly: true });
  // What fills the openings (../facade.mjs): the boards of the closed shops, the door leaves, the lava thresholds, the
  // window sills and shutters; the eaves over the street; the balcony.
  const F = frontFrame(a, d, n, T);
  // (Every board, leaf and rafter as a solid along the main streets, where people walk and look up; flat fills and the
  // eaves' boards alone along the rest, to keep the town's download small.)
  const full = main || FULL_FRONTS;
  const fs = fillOpenings(M, F, ops, { floor: FLOOR, seed: lot.seed, cert: lot.cert, layer: 'then', L, benchCert: SURE.similar, full });
  for (const k in fs) FR[k] = (FR[k] ?? 0) + fs[k];
  const ev = eaves(M, F, 0, L, { h: lot.eave, tEdge: T, over: OVER, slope: SLOPE, seed: lot.seed, cert: lot.cert === SURE.recorded ? SURE.similar : lot.cert, antefixes: full, rafters: full, ends });
  FR.rafters = (FR.rafters ?? 0) + ev.rafters; FR.antefixes = (FR.antefixes ?? 0) + ev.antefixes;
  if (balcony) {
    drawBalcony(M, F, 0.5, L - 0.5, { hB: FLOOR + 3.9, depth: Math.min(1.15, walk - 0.1), eave: lot.eave, seed: lot.seed, cert: SURE.similar });
    FR.balconies++;
  }
  // The open shops: a room behind the opening (walls, a wooden ceiling with the mezzanine above) and what it held.
  for (const r of rooms) {
    const { s0, s1, depth, q, use } = r;
    const ce = [lot.seed, 2, lot.cert, 0];
    // (Its side walls and its back: the front is the opening. A wall there too, seen only from inside, kept the street's
    // light out of every shop, and whoever had walked into one could not see out: Phase 3, step 2.)
    const room = [[P(s1, -T), P(s1, -T - depth), P(s0, -T - depth), P(s0, -T)]];
    roomsSoFar.push(room);
    rim(M, [room], FLOOR, FLOOR + 3.4, 'plaster-in', 'then', [Math.floor(rand() * 255), 0, lot.cert, 0], false);
    const c0 = P(s0, -T), c1 = P(s1, -T), c2 = P(s1, -T - depth), c3 = P(s0, -T - depth);
    quad(M, 'wood', 'then', [[...c0, FLOOR + 3.4], [...c3, FLOOR + 3.4], [...c2, FLOOR + 3.4], [...c1, FLOOR + 3.4]], [0, 0, -1], [[0, 0], [0, depth], [s1 - s0, depth], [s1 - s0, 0]], ce);
    // Where a garden comes up to the street, the room is taken out of it (with its courtyard's walls, below).
    if (lot.courts.length) (lot.shopRooms ??= []).push([[P(s0, T + 0.2), P(s1, T + 0.2), P(s1, -T - depth), P(s0, -T - depth), P(s0, T + 0.2)]]);
    const ow = q.t1 - q.t0, mid = (q.t0 + q.t1) / 2;
    const at = (along, dd) => P(mid + along, -T - dd);
    const front = P(mid, T + 0.9).map(r2);
    shopsOut.push({ at: front, face: Math.round(Math.atan2(-n[1], -n[0]) * 100) / 100, kind: use, w: Math.round(ow * 10) / 10, h: r2(q.head - q.sill), in: 1.02, hours: hoursOf(use, front) });
    if (use === 'bar' && ow > 1.8) {
      const cl = ow - 1.1;
      box(M, 'counter', 'then', at(-0.25, 0.75), FLOOR, cl, 0.6, 0.95, ang, ce);
      box(M, 'counter', 'then', at(-0.25 + cl / 2 - 0.3, 1.6), FLOOR, 0.6, 1.1, 0.95, ang, ce);
      const nj = Math.max(2, Math.floor(cl / 0.9));
      for (let k = 0; k < nj; k++) lathe(M, 'jar', 'then', at(-0.25 - cl / 2 + (cl * (k + 0.5)) / nj, 0.75), FLOOR + 0.951, [[0.22, 0], [0.22, 0.01]], 10, ce);
      // Shelves of jugs and cups against the back wall.
      shelf(at(0, depth - 0.01), FLOOR + 1.5, Math.min(ow, 2.4), ce);
      FR.counters++;
    } else if (use === 'bakery') {
      box(M, 'oven', 'then', at(0.4, depth - 1.3), FLOOR, 2.3, 2.1, 1.0, ang, ce);
      lathe(M, 'oven', 'then', at(0.4, depth - 1.3), FLOOR + 1.0, [[1.0, 0], [0.95, 0.35], [0.8, 0.7], [0.5, 0.98], [0.001, 1.1]], 12, ce);
      // In a deep room a beast turns the mill (Phase 3, step 3), 1.5 m clear all round it: only its lower stone is here.
      // (And only where the whole ring is this house's own: some back rooms reach into the neighbour's.)
      const ring = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return at(Math.cos(a) * 1.5, 2.3 + Math.sin(a) * 1.5); });
      const round = depth >= 7.5 && ow > 2.5 && ring.every((q) => inMP(q, lot.mp) && !roomsSoFar.some((p) => p !== room && inPoly(q, p))), mp = round ? at(0, 2.3) : at(-ow / 2 + 0.9, 2.2);
      if (round) {
        lathe(M, 'mill', 'then', mp, FLOOR, MILL.lower, 14, ce);
        const shop = shopsOut[shopsOut.length - 1];
        shop.post = at(ow / 2 - 0.45, 0.6).map(r2);
        millsOut.push({ at: mp.map(r2), hours: shop.hours });
        ringsOut.push(ring);
      } else lathe(M, 'mill', 'then', mp, FLOOR, [[0.55, 0], [0.55, 0.35], [0.42, 0.45], [0.2, 1.05], [0.001, 1.15]], 12, ce);
      if (!round) lathe(M, 'mill', 'then', mp, FLOOR + 0.7, [[0.5, 0], [0.28, 0.45], [0.5, 0.95], [0.46, 1.0], [0.26, 0.5], [0.0, 0.5]], 12, ce);
      FR.ovens++;
    } else if (use === 'fullery') {
      for (let k = -1; k <= 1; k++) box(M, 'counter', 'then', at(k * 1.05, 2.2), FLOOR, 0.95, 0.95, 0.75, ang, [lot.seed, 2, lot.cert, 1]);
    } else {
      if (rand() < 0.45 && ow > 1.8) { box(M, 'counter', 'then', at(-ow / 2 + 0.55, 1.0), FLOOR, 0.6, 1.5, 0.9, ang + Math.PI / 2, ce); FR.counters++; }
      // Goods: amphorae along the back wall, a shelf above them.
      const na = rand() < 0.35 ? 1 + Math.floor(rand() * 2) : 0;
      for (let k = 0; k < na; k++) lathe(M, 'amphora', 'then', at(-ow / 2 + 0.45 + k * 0.42, depth - 0.35 - (k % 2) * 0.25), FLOOR, amph, 5, [lot.seed, 2, SURE.imagined, 0]);
      FR.amphorae += na;
      if (rand() < 0.5) shelf(at(0, depth - 0.01), FLOOR + 1.7, Math.min(ow, 2.6), ce);
    }
  }
}
const tri3 = { walls: 0, openings: 0, steps: 0 };
// Every plot's walls as they will stand, before any is drawn (v0.87.1), so that each knows what it meets at its ends.
const wallsOf = new Map(), frontEnds = new Map();
const cell2 = (p) => `${Math.floor(p[0])},${Math.floor(p[1])}`;
const nearCells = (map, p) => { const o = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = map.get(`${Math.floor(p[0]) + i},${Math.floor(p[1]) + j}`); if (l) o.push(...l); } return o; };
for (const lot of lots) {
  const ws = [];
  // (A house beside a plot has nobody there any more; the ones that are gone still have all their neighbours.)
  withGone = !!lot.gone;
  for (const ring of lot.mp[0]) {
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1], b = ring[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.005) continue;
      const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      let n = [d[1], -d[0]]; // to the right of a→b: outside for a counter-clockwise outer ring
      const q = L < 0.3 ? 0.02 : 0.3; // a short step's other side is close by
      if (inMP([m[0] + n[0] * q, m[1] + n[1] * q], lot.mp)) n = [-n[0], -n[1]];
      const nb = lotAt([m[0] + n[0] * 0.45, m[1] + n[1] * 0.45]);
      const onEdge = L >= 0.3 && onBlockEdge(m), front = onEdge || (L >= 0.3 && !nb && nearBlockEdge(a, b));
      const w = { lot, a, b, L, d, m, n, nb, front, setBack: front && !onEdge, ring };
      ws.push(w);
      if (front) for (const [p, sg] of [[a, -1], [b, 1]]) { const k = cell2(p); if (!frontEnds.has(k)) frontEnds.set(k, []); frontEnds.get(k).push({ p, sg, w }); }
    }
  }
  wallsOf.set(lot, ws);
}
/** How far a front's eaves reach past its ends to meet the next front's: half of what lies between the two walls, and
 * the mitre of their bend at the tiles' edge. */
function eavesEnds(w) {
  return [[w.a, -1], [w.b, 1]].map(([p, sg]) => {
    let best = null, bd = 0.35;
    for (const x of nearCells(frontEnds, p)) {
      if (x.w === w || Math.abs(x.w.lot.eave - w.lot.eave) > 0.1) continue;
      const g = Math.hypot(x.p[0] - p[0], x.p[1] - p[1]);
      if (g < bd) { bd = g; best = x; }
    }
    if (!best) return { in: 0, out: 0 };
    const n2 = best.w.n, c = w.n[0] * n2[0] + w.n[1] * n2[1], s = (n2[0] * w.d[0] + n2[1] * w.d[1]) * sg;
    const gap = Math.max(0, ((best.p[0] - p[0]) * w.d[0] + (best.p[1] - p[1]) * w.d[1]) * sg) / 2 + 0.01;
    return { in: gap, out: gap + (c < -0.2 ? 0 : Math.max(-w.L / 2, (OVER * s) / (1 + c))) };
  });
}
// The outside walls drawn from the ground up, in plan and as the file rounds them (whole centimetres), to find the ends nothing meets.
const drawn = new Map(), cm = (p) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
function drew(a, b) {
  const s = { a: cm(a), b: cm(b) }, n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5) + 1, seen = new Set();
  for (let k = 0; k <= n; k++) { const q = cell2([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); if (!seen.has(q)) { seen.add(q); if (!drawn.has(q)) drawn.set(q, []); drawn.get(q).push(s); } }
  return s;
}
const openWalls = []; // the walls on a street, a garden or a square, with the ends that stand at a plot's corner
/** Whether a roof's corner at v, between the edges facing n and n2, is free: no other plot beside either edge. */
const freeCorner = (lot) => (v, n, n2) => {
  for (const [p, q] of [[n, n2], [n2, n]]) { const o = lotAt([v[0] + p[0] * 0.3 - q[0] * 0.3, v[1] + p[1] * 0.3 - q[1] * 0.3]); if (o && o !== lot) return false; }
  return true;
};
const LISTS = [shopsOut, doorsOut, millsOut, ringsOut, roomsSoFar, shrinesOut, openWalls];
let upTo = null;
let townsChance = null; // (chance as it stands for what comes after the houses, while those drawn anew have theirs)
const onlyKept = () => { if (upTo) LISTS.forEach((l, i) => { l.length = upTo[i]; }); upTo = null; M = TOWN_M; MI = TOWN_IN; };
for (const lot of lots) {
  onlyKept();
  if (lot.late && !townsChance) { townsChance = chance; chance = rng(79); }
  withGone = !!lot.gone;
  if (lot.gone) { upTo = LISTS.map((l) => l.length); M = SCRAP; MI = SCRAP; }
  M.at(...lot.at);
  const e = [lot.seed, 2, lot.cert, lot.eave > 6 ? 1 : 0];
  const courtsMP = lot.courts.length ? union(...lot.courts.map((c) => c.mp)) : [];
  const zone = courtsMP.length ? diff(lot.mp, courtsMP) : lot.mp;
  // The roof's cells along the plot's front, an even number across each way so the ridge falls on a row of corners.
  const pl = lot.mp[0][0].map((p) => [(p[0] - lot.o[0]) * lot.l[0] + (p[1] - lot.o[1]) * lot.l[1], (p[0] - lot.o[0]) * lot.f[0] + (p[1] - lot.o[1]) * lot.f[1]]);
  const W = Math.max(...pl.map((q) => q[0])) - Math.min(...pl.map((q) => q[0])), Dp = Math.max(...pl.map((q) => q[1])) - Math.min(...pl.map((q) => q[1]));
  const frame = { o: lot.o, u: lot.l, cu: W / (2 * Math.max(1, Math.round(W / 5))), cv: Dp / (2 * Math.max(1, Math.round(Dp / 5))) };
  if (zone.length) roof(M, zone, { frame, eave: lot.eave, slope: SLOPE, cap: 6, over: OVER, mat: 'roof', layer: 'then', seed: lot.seed, cert: lot.cert === SURE.recorded ? SURE.similar : lot.cert, corner: freeCorner(lot) });
  floor(M, zone, FLOOR, 'floor', 'then', [lot.seed, 2, lot.cert, 0]);
  // The walls round the plot: the street front with its door or shop, a bare wall to a garden or a square, the step
  // up to a taller neighbour's roof.
  const kind = lot.place?.kind ?? (lot.area < 70 ? 'shop' : 'house');
  {
    for (const wl of wallsOf.get(lot)) {
      const { a, b, L, d, m, n, nb } = wl;
      const leftIn = !(n[0] === d[1] && n[1] === -d[0]) ? false : true; // left of a→b is inside the plot
      const mats = leftIn ? ['plaster-in', 'plaster-out'] : ['plaster-out', 'plaster-in'], faces = leftIn ? [1, 0] : [0, 1];
      if (wl.front) {
        frontage(lot, kind, a, b, L, d, n, leftIn, mats, faces, e, eavesEnds(wl));
        const dr = drew(a, b);
        openWalls.push({ ...dr, lot, ends: [dr.a, dr.b] });
        tri3.walls++;
        if (wl.setBack) tri3.setBack = (tri3.setBack ?? 0) + 1;
        continue;
      }
      if (nb === lot) continue;
      // Inside a house to walk into: the inner face of the wall it shares with its neighbours (painted, or the plain
      // plaster of a garden wall).
      if (lot.domus) {
        // It ends where the next wall's inner face begins (v0.87.1): as long as the edge, it came out through the
        // street front as a thin upright strip.
        const next = (p, sg) => { const x = wallsOf.get(lot).find((q) => q !== wl && q.ring === wl.ring && Math.hypot((sg < 0 ? q.b : q.a)[0] - p[0], (sg < 0 ? q.b : q.a)[1] - p[1]) < 0.01); if (!x) return 0.2;
          const c = n[0] * x.n[0] + n[1] * x.n[1], s = (x.n[0] * d[0] + x.n[1] * d[1]) * sg; return c < -0.8 ? 0.2 : Math.max(-0.4, Math.min(L * 0.45, (0.2 * s) / (1 + c))); };
        const ta = next(a, -1), tb = next(b, 1);
        const ia = [a[0] - n[0] * 0.2 + d[0] * ta, a[1] - n[1] * 0.2 + d[1] * ta], ib = [b[0] - n[0] * 0.2 - d[0] * tb, b[1] - n[1] * 0.2 - d[1] * tb], hA = lot.domus.hA;
        const yard = lot.courts.some((c) => inMP([m[0] - n[0] * 0.8, m[1] - n[1] * 0.8], c.mp));
        quad(MI.at(...lot.at), yard ? 'plaster-out' : 'plaster-in', 'then', [[...ia, FLOOR], [...ib, FLOOR], [...ib, hA], [...ia, hA]], [-n[0], -n[1], 0], [[0, FLOOR], [L, FLOOR], [L, hA], [0, hA]], [Math.floor(hash(a[0], a[1]) * 255), yard ? 0 : 1, SURE.similar, 0]);
      }
      // Along the edge, whoever is on the other side, piece by piece (v0.87.1: an edge can run along two neighbours,
      // or past the end of one set back from the street, and the one at its middle used to decide for all of it).
      // A lower neighbour: the step up to this roof. None: a garden, a square, a temple's court, the street beside a
      // neighbour set back; a plain outside wall.
      const nS = Math.max(1, Math.round(L / 0.5)), pcs = [];
      for (let k = 0; k < nS; k++) {
        const s = (L * (k + 0.5)) / nS, q = lotAt([a[0] + d[0] * s + n[0] * 0.45, a[1] + d[1] * s + n[1] * 0.45]);
        if (pcs.length && pcs[pcs.length - 1].nb === q) pcs[pcs.length - 1].s1 = (L * (k + 1)) / nS;
        else pcs.push({ nb: q, s0: (L * k) / nS, s1: (L * (k + 1)) / nS });
      }
      if (pcs.length > 1) tri3.split = (tri3.split ?? 0) + 1;
      for (const { nb: q, s0, s1 } of pcs) {
        if (q === lot || (q && q.eave >= lot.eave - 0.1)) continue;
        // Half a probe further each way: where the neighbour changes is only known to that, and past it the wall is
        // hidden inside a taller neighbour or lies on its own next piece.
        const t0 = Math.max(0, s0 - L / nS / 2), t1 = Math.min(L, s1 + L / nS / 2);
        const pa = [a[0] + d[0] * t0, a[1] + d[1] * t0], pb = [a[0] + d[0] * t1, a[1] + d[1] * t1], h0 = q ? q.eave - 0.3 : FLOOR;
        quad(M, 'plaster-out', 'then', [[...pa, h0], [...pb, h0], [...pb, lot.eave], [...pa, lot.eave]], [n[0], n[1], 0], [[t0, h0], [t1, h0], [t1, lot.eave], [t0, lot.eave]], [lot.seed, 0, lot.cert, e[3]]);
        if (!q) {
          const dr = drew(pa, pb);
          if (t0 === 0 || t1 === L) openWalls.push({ ...dr, lot, ends: [...(t0 === 0 ? [dr.a] : []), ...(t1 === L ? [dr.b] : [])] });
        }
        if (q) tri3.steps++; else if (L < 0.3) tri3.short = (tri3.short ?? 0) + 1;
      }
    }
  }
  if (lot.domus) { drawDomus(lot); continue; }
  // The courtyards: the walls round them, the basin under the atrium's opening, the garden and its columns.
  for (const c of lot.courts) {
    const ce = [lot.seed, 0, c.src === 'osm' ? SURE.recorded : lot.cert, e[3]];
    // Round the shops that stand in it, which get a floor of their own there.
    const shops = (lot.shopRooms ?? []).filter((r) => inter([r], c.mp).length);
    const ground = shops.length ? diff(c.mp, ...shops.map((r) => [r])) : c.mp;
    for (const r of shops) floor(M, inter([r], c.mp), FLOOR, 'floor', 'then', [lot.seed, 2, lot.cert, 0]);
    rim(M, ground, FLOOR, lot.eave, 'plaster-out', 'then', ce, false);
    if (c.kind === 'compluvium') {
      floor(M, c.mp, FLOOR, 'marble', 'then', [lot.seed, 2, lot.cert, 0]);
      const g = grow(c.mp, -0.35);
      if (g.length) floor(M, g, FLOOR + 0.04, 'water', 'then', [0, 2, lot.cert, 0]);
    } else floor(M, ground, FLOOR, 'garden', 'then', [lot.seed, 2, c.src === 'osm' ? SURE.recorded : lot.cert, 0]);
    for (const p of c.cols) lathe(M, 'column', 'then', p, FLOOR, colProfile(lot.eave - FLOOR - 0.05), 6, [lot.seed, 2, lot.cert, 0]);
  }
}
onlyKept();
if (townsChance) chance = townsChance;
withGone = false;
// The slots left where two plots don't quite touch (their outlines are a few centimetres apart, up to 50): a strip of
// wall from the end of an outside wall to the nearest wall, seen from both sides (v0.87.1).
for (const w of openWalls) for (const p of w.ends) {
  let best = 0.5, c = null;
  for (const s of new Set(nearCells(drawn, p))) {
    if (s.a[0] === w.a[0] && s.a[1] === w.a[1] && s.b[0] === w.b[0] && s.b[1] === w.b[1]) continue;
    const k = segDist(p, s.a, s.b);
    if (k.d < best) { best = k.d; c = [s.a[0] + (s.b[0] - s.a[0]) * k.t, s.a[1] + (s.b[1] - s.a[1]) * k.t, k.t]; }
  }
  if (!c || best < 0.004) continue;
  const u = [(c[0] - p[0]) / best, (c[1] - p[1]) / best], g = c[2] > 0.001 && c[2] < 0.999 ? best + 0.02 : best; // into a wall met midway
  const q = [p[0] + u[0] * g, p[1] + u[1] * g], lot = w.lot;
  M.at(...lot.at);
  for (const sg of [1, -1]) quad(M, 'plaster-out', 'then', [[...p, FLOOR], [...q, FLOOR], [...q, lot.eave], [...p, lot.eave]], [u[1] * sg, -u[0] * sg, 0], [[0, FLOOR], [g, FLOOR], [g, lot.eave], [0, lot.eave]], [lot.seed, 0, lot.cert, lot.eave > 6 ? 1 : 0]);
  drew(p, q);
  tri3.sealed = (tri3.sealed ?? 0) + 1;
}
console.log('fronts', { ...tri3, straightened }, FR);

// ---- The street level (v0.84.0): the public fountains and the stepping stones ---------------------------------------
// The fountains: a basin of four slabs of lava and a pillar with the spout, on the corner of the street. OpenStreetMap
// maps fifteen in the excavated part (they survive); in the parts still buried, one at each crossing more than 70
// metres from another, as they are spaced in the excavated part (imagined).
const fountainsOut = [];
function fountain(p, layer, cert, id) {
  const k = sIdx.near(p, 25), seg = k ? SS[k.i] : null;
  const dd = seg ? [seg.b[0] - seg.a[0], seg.b[1] - seg.a[1]] : [1, 0];
  const ang = Math.atan2(dd[1], dd[0]);
  const h0 = inMP(p, road) ? 0 : FLOOR;
  const W = 1.9, Dp = 1.35, H = 0.8, t = 0.2;
  const cu = Math.cos(ang), su = Math.sin(ang);
  const P = (u, v) => [p[0] + u * cu - v * su, p[1] + u * su + v * cu];
  // The pillar on the side away from the middle of the street.
  const side = seg ? Math.sign((seg.b[0] - seg.a[0]) * (p[1] - seg.a[1]) - (seg.b[1] - seg.a[1]) * (p[0] - seg.a[0])) || 1 : 1;
  M.at(...p);
  const e = [Math.floor(rand() * 255), 2, cert, 0];
  box(M, 'stone', layer, P(0, -Dp / 2 + t / 2), h0, W, t, H, ang, e);
  box(M, 'stone', layer, P(0, Dp / 2 - t / 2), h0, W, t, H, ang, e);
  box(M, 'stone', layer, P(-W / 2 + t / 2, 0), h0, t, Dp - 2 * t, H, ang, e);
  box(M, 'stone', layer, P(W / 2 - t / 2, 0), h0, t, Dp - 2 * t, H, ang, e);
  box(M, 'stone', layer, P(0, side * (Dp / 2 + 0.17)), h0, 0.5, 0.34, 1.4, ang, e);
  const inner = [P(-W / 2 + t, -Dp / 2 + t), P(W / 2 - t, -Dp / 2 + t), P(W / 2 - t, Dp / 2 - t), P(-W / 2 + t, Dp / 2 - t)];
  if (layer !== 'now') {
    quad(M, 'water', 'then', inner.map((q) => [...q, h0 + H - 0.12]), [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], e);
    // The water falling from the spout.
    const s0 = P(-0.04, side * (Dp / 2 - 0.02)), s1 = P(0.04, side * (Dp / 2 - 0.02)), f0 = P(-0.04, side * (Dp / 2 - 0.3)), f1 = P(0.04, side * (Dp / 2 - 0.3));
    quad(M, 'water', 'then', [[...f0, h0 + H - 0.12], [...f1, h0 + H - 0.12], [...s1, h0 + 1.15], [...s0, h0 + 1.15]], [-su * side, cu * side, 0.5], [[0, 0], [1, 0], [1, 1], [0, 1]], e);
  }
  if (layer !== 'then') quad(M, 'stone', 'now', inner.map((q) => [...q, h0 + 0.15]), [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [e[0], 2, SURE.survives, 0]);
  const v0 = -Dp / 2 - (side < 0 ? 0.34 : 0), v1 = Dp / 2 + (side > 0 ? 0.34 : 0);
  fountainsOut.push({ id, at: p.map(r2), layer, poly: [P(-W / 2, v0), P(W / 2, v0), P(W / 2, v1), P(-W / 2, v1), P(-W / 2, v0)].map((x) => x.map(r2)) });
}
const FU = { mapped: 0, imagined: 0, stones: 0 };
for (const f of D.fountains ?? []) {
  if (!inMP(f.at, AREA)) continue;
  fountain(f.at, 'both', SURE.survives, f.id);
  FU.mapped++;
}
for (const j of junctions) {
  if (dugAt(j.p) || !inMP(j.p, AREA)) continue;
  if (fountainsOut.some((f) => Math.hypot(f.at[0] - j.p[0], f.at[1] - j.p[1]) < 70)) continue;
  // On the corner: off the nearest block's corner, into the street.
  const k = blockEdgeIdx.near(j.p, 12);
  if (!k) continue;
  const [p, q] = blockEdgeIdx.segs[k.i];
  const B = [p[0] + (q[0] - p[0]) * k.t, p[1] + (q[1] - p[1]) * k.t];
  const L = Math.hypot(j.p[0] - B[0], j.p[1] - B[1]) || 1;
  const at = [B[0] + ((j.p[0] - B[0]) / L) * 1.4, B[1] + ((j.p[1] - B[1]) / L) * 1.4];
  if (!inMP(at, AREA)) continue;
  fountain(at, 'then', SURE.imagined, `f${FU.imagined}`);
  FU.imagined++;
}
// Stepping stones across the carriageway, a few metres into each street from where it meets another: one in the middle
// of the lanes, three in the streets; the wheels, 1.44 m apart, passed on both sides of the middle one, in the ruts, and
// the animals between the stones (three also in the middling streets since Phase 3, step 3: two stood in the ruts).
const stonesOut = [];
const stoneProf = [[0.001, 0], [1, 0], [1, FLOOR], [0.8, FLOOR + 0.03], [0.001, FLOOR + 0.04]];
for (const en of ends) {
  const { st, E, dir, other } = en;
  const sAt = other.f + 0.9;
  if (!en.cross && len(st.pts) < sAt + 3) continue;
  // (Along the street as it bends, from where the two streets' middles meet.)
  const { p: c, d: on } = onward(st.pts, E, dir, sAt);
  if (!inMP(c, AREA) || !inMP(c, road)) continue;
  const nS = st.cls === 'lane' ? 1 : 3;
  const nrm = [-on[1], on[0]], ang = Math.atan2(on[1], on[0]);
  const dug = dugAt(c), layer = dug ? 'both' : 'then', cert = dug ? SURE.similar : SURE.imagined;
  M.at(...c);
  for (let k = 0; k < nS; k++) {
    const q = (k - (nS - 1) / 2) * ((st.c * 2) / nS);
    const p = [c[0] + nrm[0] * q, c[1] + nrm[1] * q];
    if (!inMP(p, road)) continue;
    lathe(M, 'stone', layer, p, 0, stoneProf, 7, [Math.floor(rand() * 255), 2, cert, 0], 0.46, 0.3, ang);
    stonesOut.push([...p, ang].map(r2));
    FU.stones++;
  }
}
console.log('street level', FU, `junctions ${junctions.length}, shrines ${FR.shrines} of ${shrineSpots.length} spots`);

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
// What is left of the blocks between the plots, the gardens and the landmarks (strips before set-back fronts): paved
// like the pavements, so the ground below never shows (v0.84.0).
{
  const filled = union(...lots.filter((l) => !l.gone).map((l) => l.mp), ...cores.map((c) => c.mp), ...plots.map((p) => p.mp), landmarkMP);
  const left = diff(union(...blocks.map((b) => b.mp)), filled).filter((p) => mpArea([p]) > 0.05);
  perTile(left, (part) => floor(M, part, FLOOR, 'sidewalk', 'then', [0, 2, SURE.imagined, 0]));
  console.log(`block strips paved ${Math.round(mpArea(left))} m²`);
}
for (const c of cores) {
  const dugC = inMP(centroid(c.all[0][0]), DUG0);
  if (c.mp.length) perTile(c.mp, (part) => floor(M, part, FLOOR, 'garden', dugC ? 'both' : 'then', [0, 2, dugC ? SURE.similar : SURE.imagined, 0]));
  const [x0, y0, x1, y1] = bboxOf(c.all);
  for (let y = y0 + 4; y < y1; y += 9) for (let x = x0 + 4; x < x1; x += 9) {
    const p = [x + (rand() - 0.5) * 5, y + (rand() - 0.5) * 5];
    if (!inMP(p, grow(c.all, -2.5)) || rand() < 0.55) continue;
    // (What is grown there now is set out by land.mjs: only the odd tree of old stands among it.)
    M = inMP(p, c.mp) && !c.crop ? TOWN_M : SCRAP;
    tree(p, FLOOR, dugAt(p) ? 'both' : 'then', dugAt(p) ? SURE.similar : SURE.imagined);
    M = TOWN_M;
  }
}

// ---- The ground farmed inside the walls: its paths, walls and gates, the couches to dine on, the wine press's house -------
// (What grows there: land.mjs.)
const rad = (a) => (a * Math.PI) / 180;
const plotWalls = [];
{
  /** Couches for dining (a triclinium): three masonry beds round a small table, open towards `face`. */
  const couches = (c, face, layer, cert, mat = 'plaster-out') => {
    const a = rad(face), u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]], P = (s, t) => [c[0] + u[0] * s + v[0] * t, c[1] + u[1] * s + v[1] * t], e = (k) => [90 + k * 40, 2, cert, 0];
    M.at(...c);
    box(M, mat, layer, P(-1.35, 0), FLOOR, 1.25, 4.1, 0.55, a, e(0), 'all');
    for (const s of [-1, 1]) box(M, mat, layer, P(0.95, s * 1.45), FLOOR, 3.35, 1.2, 0.55, a, e(1 + s), 'all');
    lathe(M, 'stone', layer, P(0.55, 0), FLOOR, [[0.16, 0], [0.14, 0.5], [0.42, 0.52], [0.42, 0.6], [0.001, 0.6]], 12, e(3));
    // (The mattresses and cushions laid on them for a meal.)
    if (layer !== 'now') { box(M, 'cloth', 'then', P(-1.32, 0), FLOOR + 0.55, 1.1, 3.9, 0.1, a, [40, 2, SURE.imagined, 0], 'top'); for (const s of [-1, 1]) box(M, 'cloth', 'then', P(0.95, s * 1.45), FLOOR + 0.55, 3.1, 1.05, 0.1, a, [120 + s * 50, 2, SURE.imagined, 0], 'top'); }
  };
  /** A big jar let into the ground up to its shoulders. */
  const jar = (p, layer, cert) => { M.at(...p); lathe(M, 'jar', layer, p, FLOOR - 0.02, [[0.55, 0], [0.5, 0.14], [0.36, 0.26], [0.3, 0.3], [0.36, 0.36], [0.36, 0.41], [0.24, 0.41], [0.22, 0.05], [0.001, 0.05]], 14, [Math.round(p[0] * 7) & 127, 2, cert, 0]); };
  /** A garden wall along an edge of a plot, standing in it, with a coping of tiles; `gap`: where one goes in (m along it). */
  const gardenWall = (a, b, n, cert, gap, seed) => {
    const T2 = 0.2, L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], top = FLOOR + 2.35, q = (s, t, h) => [a[0] + d[0] * s + n[0] * (t - T2), a[1] + d[1] * s + n[1] * (t - T2), h];
    M.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    const runs = gap === undefined ? [[-T2, L + T2]] : [[-T2, gap - 0.8], [gap + 0.8, L + T2]];
    for (const [s0, s1] of runs) {
      if (s1 - s0 < 0.25) continue;
      const p0 = q(s0, 0, 0), p1 = q(s1, 0, 0);
      wall(M, p0.slice(0, 2), p1.slice(0, 2), { t: T2 * 2, base: FLOOR - 0.3, top: () => top, mats: ['plaster-out', 'plaster-out'], faces: [0, 0], seed, cert, layer: 'then', u0: s0, step: 5, noTop: true });
      for (const sg of [1, -1]) quad(M, 'roof', 'then', [q(s0, sg * 0.32, top - 0.04), q(s1, sg * 0.32, top - 0.04), q(s1, 0, top + 0.16), q(s0, 0, top + 0.16)], [n[0] * sg * 0.5, n[1] * sg * 0.5, 0.86], [[0, 0], [0, 0], [0, 0], [0, 0]], [seed, 2, cert, 0]);
      for (const s of [s0, s1]) tri(M, 'plaster-out', 'then', [q(s, 0.32, top - 0.04), q(s, -0.32, top - 0.04), q(s, 0, top + 0.16)], [d[0] * (s === s0 ? -1 : 1), d[1] * (s === s0 ? -1 : 1), 0], [[0, 0], [0.6, 0], [0.3, 0.2]], [seed, 2, cert, 0]);
    }
  };
  /** The house of a wine press: one room under a tiled roof, open on one side. */
  const shed = ({ at: c, long, face, L, W }, seed, cert) => {
    const u = [Math.cos(rad(long)), Math.sin(rad(long))], f = [Math.cos(rad(face)), Math.sin(rad(face))], P = (s, t) => [c[0] + u[0] * s + f[0] * t, c[1] + u[1] * s + f[1] * t], eave = FLOOR + 3.1;
    const r = [P(-L / 2, -W / 2), P(L / 2, -W / 2), P(L / 2, W / 2), P(-L / 2, W / 2)], ring = ringArea([...r, r[0]]) < 0 ? [...r].reverse() : r, mp = [[[...ring, ring[0]]]];
    M.at(...c);
    for (let i = 0; i < 4; i++) {
      const a = ring[i], b = ring[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], open = n[0] * f[0] + n[1] * f[1] > 0.9;
      wall(M, [a[0] - n[0] * 0.2, a[1] - n[1] * 0.2], [b[0] - n[0] * 0.2, b[1] - n[1] * 0.2], { t: 0.4, base: FLOOR, top: () => eave, mats: ['plaster-out', 'plaster-out'], faces: [0, 0], seed, cert, layer: 'then', step: 4, noTop: true, reveal: 'plaster-out', lintel: 'wood', openings: open ? [{ t0: l / 2 - 1.7, t1: l / 2 + 1.7, sill: FLOOR, head: FLOOR + 2.6 }] : [] });
    }
    floor(M, mp, FLOOR, 'floor', 'then', [seed, 2, cert, 0]);
    roof(M, mp, { frame: { o: ring[0], u, cu: L / 4, cv: W / 2 }, eave, slope: SLOPE, cap: 6, over: 0.45, mat: 'roof', layer: 'then', seed, cert });
    // The press: two uprights, the long beam between them and the windlass that pulls it down; the treading floor beside it.
    const a = rad(long), e = [seed, 2, cert, 0];
    box(M, 'stone', 'then', P(-L * 0.24, -0.6), FLOOR, L * 0.36, W * 0.55, 0.45, a, e, 'all');
    for (const t of [-1.1, -0.1]) box(M, 'wood', 'then', P(L * 0.42, t), FLOOR, 0.3, 0.25, 2.5, a, e, 'all');
    box(M, 'wood', 'then', P(L * 0.12, -0.6), FLOOR + 1.35, L * 0.66, 0.34, 0.36, a, e, 'all');
    box(M, 'stone', 'then', P(L * 0.16, -0.6), FLOOR, 1.5, 1.5, 0.35, a, e, 'all');
    for (const t of [-1.2, 0]) box(M, 'wood', 'then', P(-L * 0.17, t), FLOOR + 0.45, 0.2, 0.2, 1.35, a, e, 'all');
    return mp;
  };
  let metres = 0, gaps = 0;
  for (const [k, plot] of plots.entries()) {
    const { def } = plot, cert = def.crop === 'square' ? SURE.similar : SURE.recorded, seed = 30 + k * 23;
    plot.sheds = [];
    if (def.shed) plot.sheds.push(...shed(def.shed, seed, SURE.similar));
    // (Plastered then; bare masonry today, where they are still there.)
    for (const c of def.couches ?? []) { couches(c.at, c.face, 'then', c.now ? SURE.recorded : SURE.similar); if (c.now) couches(c.at, c.face, 'now', SURE.survives, 'ruin'); }
    for (const p of def.jars ?? []) jar(p, 'then', SURE.recorded);
    if (plot.old) continue;
    const free = plot.sheds.length ? diff(plot.mp, plot.sheds) : plot.mp;
    const paths = (def.paths ?? []).length ? inter(free, union(...def.paths.map((p) => bufferLine(p.line, p.half)))) : [];
    perTile(paths.length ? diff(free, paths) : free, (part) => floor(M, part, FLOOR, def.crop === 'square' ? 'sand' : 'garden', 'then', [seed, 2, cert, 0]));
    if (paths.length) perTile(paths, (part) => floor(M, part, FLOOR, 'sand', 'then', [seed, 2, cert, 0]));
    if (!def.wall) continue;
    const walls = [];
    for (const poly of plot.mp) {
      const ring = simplify(poly[0], 0.35);
      for (let i = 1; i < ring.length; i++) {
        const a = ring[i - 1], b = ring[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 0.4) continue;
        const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        let n = [-d[1], d[0]];
        if (inPoly([m[0] + n[0] * 0.15, m[1] + n[1] * 0.15], poly)) n = [-n[0], -n[1]];
        // Not where a house stands along it: piece by piece of a metre or so.
        const N = Math.max(1, Math.round(L / 1.2)), open = Array.from({ length: N }, (_, j) => { const s = ((j + 0.5) / N) * L, p = [a[0] + d[0] * s + n[0] * 0.6, a[1] + d[1] * s + n[1] * 0.6]; return !lotAt(p) && !inMP(p, landmarkMP); });
        for (let j = 0; j < N; ) { if (!open[j]) { j++; continue; } let j1 = j; while (j1 < N && open[j1]) j1++; const s0 = (j / N) * L, s1 = (j1 / N) * L; walls.push({ a: [a[0] + d[0] * s0, a[1] + d[1] * s0], b: [a[0] + d[0] * s1, a[1] + d[1] * s1], n, L: s1 - s0 }); j = j1; }
      }
    }
    for (const g of def.gates ?? []) {
      const best = walls.filter((w) => w.L > 2.4 && w.gap === undefined).map((w) => ({ w, ...segDist(g, w.a, w.b) })).sort((p, q) => p.d - q.d)[0];
      if (!best || best.d > 14) { console.warn(`no wall for the gate of ${def.id} near ${g}`); continue; }
      best.w.gap = Math.max(1.2, Math.min(best.w.L - 1.2, best.t * best.w.L));
      gaps++;
    }
    for (const w of walls) { gardenWall(w.a, w.b, w.n, cert, w.gap, seed); metres += w.L; plotWalls.push([w.a, w.b]); }
  }
  M.at(0, 0);
  console.log(`garden walls ${Math.round(metres)} m, ${gaps} gates`);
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
// OpenStreetMap's columns (v0.84.0): the forum's, the basilica's, the Temple of Apollo's, the Samnite Palaestra's.
const COLS = (D.columns ?? []).map((c) => c.at);
const colsIn = (mp) => COLS.filter((p) => inMP(p, mp));
/** The convex hull of some points, as a closed ring. */
function hull(pts) {
  const S = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of S) { while (lo.length >= 2 && cr(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); }
  for (const p of [...S].reverse()) { while (up.length >= 2 && cr(up.at(-2), up.at(-1), p) <= 0) up.pop(); up.push(p); }
  const h = [...lo.slice(0, -1), ...up.slice(0, -1)];
  return [...h, h[0]];
}
/** A row of columns from a to b: OpenStreetMap's where it maps them (within tol of the line), the gaps between them
 * filled evenly, and on beyond them at the same spacing; where it maps none, every `step` metres. [{p, mapped}] */
function colRow(a, b, step, { tol = 2.2, margin = 0.6, pool = COLS } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]];
  const got = [];
  for (const p of pool) {
    const v = [p[0] - a[0], p[1] - a[1]], t = v[0] * d[0] + v[1] * d[1], o = v[0] * n[0] + v[1] * n[1];
    if (t > -0.8 && t < L + 0.8 && Math.abs(o) < tol) got.push({ t, o, p });
  }
  got.sort((x, y) => x.t - y.t);
  const g = got.filter((x, i) => i === 0 || x.t - got[i - 1].t > 1.2);
  if (g.length < 2) return along(a, b, step).slice(0, -1).map((p) => ({ p, mapped: false }));
  // The spacing: the gaps over one, two or three spaces, each brought to one; their middle value.
  const df = g.slice(1).map((x, i) => x.t - g[i].t).sort((x, y) => x - y);
  const s0 = Math.max(1.6, df[Math.floor(df.length / 4)]);
  const est = df.map((x) => x / Math.max(1, Math.round(x / s0))).sort((x, y) => x - y);
  const s = est[Math.floor(est.length / 2)];
  const at = (t, o) => [a[0] + d[0] * t + n[0] * o, a[1] + d[1] * t + n[1] * o];
  const out = [];
  for (let t = g[0].t - s; t > margin; t -= s) out.unshift({ p: at(t, g[0].o), mapped: false });
  for (let i = 0; i < g.length; i++) {
    out.push({ p: g[i].p, mapped: true });
    if (i === g.length - 1) break;
    const gap = g[i + 1].t - g[i].t, k = Math.max(1, Math.round(gap / s));
    for (let j = 1; j < k; j++) out.push({ p: at(g[i].t + (gap * j) / k, g[i].o + ((g[i + 1].o - g[i].o) * j) / k), mapped: false });
  }
  for (let t = g.at(-1).t + s; t < L - margin; t += s) out.push({ p: at(t, g.at(-1).o), mapped: false });
  return out;
}
/** A beam from a to b over a row of columns (the architrave and the frieze): a box `d` deep and `h` high. */
function beam(a, b, h0, h, d, layer, e, mat = 'marble') {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 0.3) return;
  box(M, mat, layer, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], h0, L, d, h, Math.atan2(b[1] - a[1], b[0] - a[0]), e);
}
/** A line from a to b made longer by `ext` at both ends. */
const stretch = (a, b, ext) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return [[a[0] - d[0] * ext, a[1] - d[1] * ext], [b[0] + d[0] * ext, b[1] + d[1] * ext]]; };
/** A building round an open court: a roofed colonnade, its columns at the court's edge (OpenStreetMap's where it maps
 * them: osm), a beam along each row; the court paved or planted. v0.84.0: a ceiling under the roof; band: the roofed
 * part when it is not the outline less the court; walls: false where the fronts behind are other buildings'; skip(a, b):
 * an edge with no colonnade; mappedOnly: only the rows OpenStreetMap maps; hole: a pool in the court (v0.85.0);
 * upper: {at, r}, a gallery over the lower
 * colonnade, its floor at `at`. Returns how many of OpenStreetMap's columns it stood. */
function porticus(lm, court, { eave = FLOOR + 6.5, courtMat = 'slabs', step = 3.2, cert = SURE.recorded, nowCourt = null, stumps = 0.5, colR = 0.38, outerH = null, band = null, walls = true, osm = false, skip = null, mappedOnly = false, upper = null, hole = null } = {}) {
  const e = [Math.floor(rand() * 255), 2, cert, 0], es = [e[0], 2, SURE.similar, 0];
  M.at(...lm.at);
  band ??= diff(lm.mp, court);
  const low = upper ? upper.at : eave; // the lower columns carry their beam up to here
  if (band.length) {
    roof(M, band, { eave, slope: 0.32, cap: 5, cell: 2, over: 0.4, mat: 'roof', layer: 'then', seed: e[0], cert: SURE.similar });
    floor(M, band, eave - 0.03, 'wood', 'then', es, undefined, true);
    floor(M, band, FLOOR, 'floor', 'then', e);
    if (walls) {
      rim(M, lm.mp, FLOOR, outerH ?? eave, 'plaster-out', 'then', [e[0], 0, cert, 0], true);
      rim(M, lm.mp, FLOOR, eave, 'plaster-in', 'then', [e[0], 1, cert, 0], false);
    }
    if (upper) { floor(M, band, low - 0.05, 'wood', 'then', es, undefined, true); floor(M, band, low, 'floor', 'then', es); }
  }
  // (hole: a pool in the court, v0.85.0; its floor is the pool's.)
  const cf = hole ? diff(court, hole) : court;
  floor(M, cf, FLOOR + 0.01, courtMat, 'then', e);
  if (nowCourt) { floor(M, cf, FLOOR + 0.01, nowCourt, 'now', [e[0], 2, SURE.survives, 0]); nowOwn.push(court); }
  const placed = [];
  let mapped = 0;
  const bh = Math.min(0.85, colR * 2.1), bd = colR * 2 + 0.3;
  for (const [a, b] of edges(court)) {
    if (skip?.(a, b)) continue;
    const all = osm ? colRow(a, b, step) : along(a, b, step).slice(0, -1).map((p) => ({ p, mapped: false }));
    if (mappedOnly && !all.some((x) => x.mapped)) continue;
    const row = all.filter(({ p }) => !placed.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.2));
    for (const { p, mapped: m } of row) {
      placed.push(p);
      column(p, FLOOR, low - FLOOR - bh, 'then', m ? SURE.recorded : cert, colR, e[0]);
      if (m) { mapped++; if (rand() < 0.5) column(p, FLOOR, low - FLOOR - bh, 'now', SURE.survives, colR, e[0]); else stump(p, FLOOR, colR, e[0]); } else if (rand() < stumps) stump(p, FLOOR, colR, e[0]);
      if (upper) lathe(M, 'column', 'then', p, low, colLathe(eave - low - 0.5, upper.r), 6, es);
    }
    if (!all.length) continue;
    // The beams, from the first column of the row to the last (or the corner), a little past them.
    const [p0, p1] = stretch(all[0].p, all.some((x) => x.mapped) ? all.at(-1).p : b, colR + 0.25);
    beam(p0, p1, low - bh, bh, bd, 'then', es);
    if (upper) {
      beam(p0, p1, low, 0.95, 0.18, 'then', es, 'plaster-in'); // the gallery's parapet
      beam(p0, p1, eave - 0.5, 0.5, upper.r * 2 + 0.25, 'then', es);
    }
  }
  return mapped;
}
/** A temple on its podium (v0.84.0 in detail): a moulded podium, steps up to the porch, columns across the front and
 * down the sides of the porch (or all round: peripteral), the cella behind with its door, the beam and the cornice
 * over the columns, a gabled roof with its pediments. front: +1 or -1 along the long axis. mapped: OpenStreetMap's
 * columns; the nearest columns stand on them. porch: how many spaces deep the porch is. */
function temple(R, front, { podium = 2.6, colH = 8.5, cert = SURE.recorded, nFront = 6, peripteral = false, now = 'stumps', mapped = [], porch = 0, stairW = 0.8, colR = 0.45 } = {}) {
  const { P, U, V } = frameOf(R, front);
  const hl = R.L / 2, hw = R.W / 2, top = FLOOR + podium;
  const e = [Math.floor(rand() * 255), 2, cert, 0], es = [e[0], 2, SURE.similar, 0], ev = [e[0], 2, SURE.survives, 0];
  M.at(...R.c);
  // The steps: risers of about 0.24 m, treads of 0.34 m.
  const nSt = Math.max(4, Math.round(podium / 0.24)), rise = podium / nSt, tread = 0.34;
  const aP = hl - nSt * tread; // the podium's front
  // The podium: a moulded base, the die, a crowning moulding; faced in stucco in AD 79, bare stone today.
  const pod = rectMP(P, -hl, aP, -hw, hw), podX = rectMP(P, -hl - 0.2, aP + 0.2, -hw - 0.2, hw + 0.2);
  rim(M, podX, 0, FLOOR + 0.45, 'ashlar', 'both', [e[0], 0, SURE.survives, 0], true);
  floor(M, podX, FLOOR + 0.45, 'ashlar', 'both', ev);
  for (const [mat, layer, ce] of [['marble', 'then', SURE.similar], ['ashlar', 'now', SURE.survives]]) {
    rim(M, pod, FLOOR + 0.45, top - 0.4, mat, layer, [e[0], 0, ce, 0], true);
    rim(M, podX, top - 0.4, top, mat, layer, [e[0], 0, ce, 0], true);
  }
  floor(M, podX, top - 0.4, 'ashlar', 'both', ev, undefined, true);
  floor(M, podX, top, 'ashlar', 'both', ev);
  // The steps, with their sides.
  const sw = hw * stairW;
  for (let k = 1; k <= nSt; k++) {
    const af = aP + (nSt - k + 1) * tread, ab = af - tread, h = FLOOR + k * rise, hp = FLOOR + (k - 1) * rise;
    quad(M, 'ashlar', 'both', [[...P(af, -sw), hp], [...P(af, sw), hp], [...P(af, sw), h], [...P(af, -sw), h]], [U[0], U[1], 0], [[0, hp], [2 * sw, hp], [2 * sw, h], [0, h]], ev);
    quad(M, 'ashlar', 'both', [[...P(ab, -sw), h], [...P(af, -sw), h], [...P(af, sw), h], [...P(ab, sw), h]], [0, 0, 1], [[0, 0], [tread, 0], [tread, 2 * sw], [0, 2 * sw]], ev);
    for (const sg of [-1, 1]) quad(M, 'ashlar', 'both', [[...P(ab, sg * sw), FLOOR], [...P(af, sg * sw), FLOOR], [...P(af, sg * sw), h], [...P(ab, sg * sw), h]], [V[0] * sg, V[1] * sg, 0], [[0, FLOOR], [tread, FLOOR], [tread, h], [0, h]], ev);
  }
  // The columns: across the front; down the sides of the porch, or all round.
  const m = 1.1, aF = aP - m, aB = -hl + m, bw = hw - m, s = (2 * bw) / (nFront - 1);
  const nPorch = porch || Math.max(2, Math.round((0.42 * R.L) / s));
  const cb = peripteral ? aF - 2 * s : aF - nPorch * s; // the front of the cella
  const cols = [];
  for (let i = 0; i < nFront; i++) cols.push(P(aF, -bw + i * s));
  if (peripteral) {
    const nS = Math.max(1, Math.round((aF - aB) / s));
    for (const sg of [-1, 1]) for (let i = 1; i <= nS; i++) cols.push(P(aF - ((aF - aB) * i) / nS, sg * bw));
    for (let i = 1; i < nFront - 1; i++) cols.push(P(aB, -bw + i * s));
  } else for (const sg of [-1, 1]) for (let i = 1; i < nPorch; i++) cols.push(P(aF - i * s, sg * bw));
  const used = new Set();
  let nm = 0;
  for (const c0 of cols) {
    let bi = -1, best = 0.45 * s;
    mapped.forEach((q, i) => { const dd = Math.hypot(q[0] - c0[0], q[1] - c0[1]); if (dd < best && !used.has(i)) { best = dd; bi = i; } });
    const c = bi >= 0 ? mapped[bi] : c0;
    if (bi >= 0) { used.add(bi); nm++; }
    column(c, top, colH, 'then', bi >= 0 ? cert : SURE.similar, colR, e[0]);
    if (bi >= 0 || (now === 'stumps' && rand() < 0.6)) stump(c, top, colR, e[0]);
  }
  // The cella: its walls, stuccoed, a tall door in the front one; low ruins today.
  const ca = peripteral ? aB + 0.9 * s : -hl + 0.6, cw = peripteral ? bw - 0.9 * s : bw;
  const cTop = top + colH;
  const cr = [P(ca, -cw), P(cb, -cw), P(cb, cw), P(ca, cw)];
  const dw = Math.min(3.2, cw * 0.55);
  for (let i = 0; i < 4; i++) {
    const [a, b] = stretch(cr[i], cr[(i + 1) % 4], 0.3);
    const ops = i === 1 ? [{ t0: 0.3 + cw - dw / 2, t1: 0.3 + cw + dw / 2, sill: top, head: top + Math.min(colH * 0.62, 6.5) }] : [];
    wall(M, a, b, { t: 0.6, base: top, top: () => cTop, openings: ops, mats: ['plaster-in', 'plaster-out'], faces: [1, 0], seed: e[0], cert: SURE.similar, layer: 'then', caps: false, noTop: true, step: 4, trim: [0.1, 0] });
  }
  const dh = Math.min(colH * 0.62, 6.5), d0 = P(cb, -dw / 2), d1 = P(cb, dw / 2);
  quad(M, 'wood', 'then', [[...d0, top], [...d1, top], [...d1, top + dh], [...d0, top + dh]], [U[0], U[1], 0], [[0, 0], [dw, 0], [dw, dh], [0, dh]], es);
  rim(M, rectMP(P, ca, cb, -cw, cw), top, top + 1.2 + rand() * 1.5, 'ruin', 'now', [e[0], 0, SURE.survives, 0], true);
  // Over the columns: the beam (architrave and frieze), the cornice, the roof and its pediments.
  const fa0 = (peripteral ? aB : ca - 0.3) - colR - 0.25, fa1 = aF + colR + 0.25, fb = bw + colR + 0.25;
  const frz = rectMP(P, fa0, fa1, -fb, fb), cor = rectMP(P, fa0 - 0.35, fa1 + 0.35, -fb - 0.35, fb + 0.35);
  rim(M, frz, cTop, cTop + 1.2, 'marble', 'then', [e[0], 0, SURE.similar, 0], true);
  floor(M, frz, cTop, 'marble', 'then', es, undefined, true);
  rim(M, cor, cTop + 1.2, cTop + 1.5, 'marble', 'then', [e[0], 0, SURE.similar, 0], true);
  floor(M, cor, cTop + 1.2, 'marble', 'then', es, undefined, true);
  gable(P, fa0 - 0.35, fa1 + 0.35, fb + 0.35, cTop + 1.5, Math.min(3.8, (fb + 0.35) * 0.4), 'then', es, 0.25);
  return nm;
}
/** A roofed hall over an outline (the basilica, the market, the granaries): walls, a hipped roof. */
function hall(lm, { eave = FLOOR + 9, cert = SURE.recorded, slope = 0.32, courts = [], courtMat = 'garden' } = {}) {
  const e = [Math.floor(rand() * 255), 2, cert, 0];
  M.at(...lm.at);
  const cmp = courts.length ? union(...courts) : [];
  const zone = cmp.length ? diff(lm.mp, cmp) : lm.mp;
  roof(M, zone, { eave, slope, cap: 9, cell: 2, over: 0.5, mat: 'roof', layer: 'then', seed: e[0], cert: SURE.similar });
  rim(M, lm.mp, FLOOR, eave, 'plaster-out', 'then', [e[0], 0, cert, 0], true);
  floor(M, lm.mp, FLOOR, 'floor', 'then', e);
  for (const c of courts) { rim(M, c, FLOOR, eave, 'plaster-out', 'then', [e[0], 0, cert, 0], false); if (courtMat) floor(M, c, FLOOR + 0.01, courtMat, 'then', e); }
  return zone;
}
/** The Macellum, the market (v0.85.0): round its court a colonnade; at the end away from the forum three rooms behind
 * it: in the middle the shrine of the emperors (sacellum) up its steps, with their statues; to the south the room where
 * fish and meat were sold over marble counters; to the north a hall. Shops along the south side open on to the
 * colonnade; in the court's middle the round kiosk over a basin. */
function macellum(lm) {
  const R = mbr(lm.rings[0]);
  // Its front is towards the forum: the way along or across it nearest to the way to the forum's nearest edge.
  let fp = R.c, fd = Infinity;
  for (const [a, b] of edges(FORUM_MP)) { const sd = segDist(R.c, a, b); if (sd.d < fd) { fd = sd.d; fp = [a[0] + (b[0] - a[0]) * sd.t, a[1] + (b[1] - a[1]) * sd.t]; } }
  const toF = [fp[0] - R.c[0], fp[1] - R.c[1]];
  const axes = [[R.u, R.L / 2, R.W / 2], [[-R.u[0], -R.u[1]], R.L / 2, R.W / 2], [R.v, R.W / 2, R.L / 2], [[-R.v[0], -R.v[1]], R.W / 2, R.L / 2]];
  const [U, hA, hB] = axes.reduce((x, y) => (y[0][0] * toF[0] + y[0][1] * toF[1] > x[0][0] * toF[0] + x[0][1] * toF[1] ? y : x));
  const V = [-U[1], U[0]], P = (a, b) => [R.c[0] + U[0] * a + V[0] * b, R.c[1] + U[1] * a + V[1] * b];
  const sb = V[1] < 0 ? 1 : -1; // b's sign towards the south
  const ang = Math.atan2(U[1], U[0]), es = [13, 2, SURE.similar, 0], er = [13, 2, SURE.recorded, 0], hW = FLOOR + 6.9;
  const aE = -hA + 8, aC0 = -hA + 12, aC1 = hA - 7, bS = sb * (hB - 6), bN = -sb * (hB - 7), bCS = sb * (hB - 9.5);
  const court = rectMP(P, aC0, aC1, Math.min(bN, bCS), Math.max(bN, bCS));
  porticus(lm, court, { eave: FLOOR + 7, courtMat: 'slabs', nowCourt: 'ruinfloor', step: 3, stumps: 0.3 });
  M.at(...R.c);
  const iw = (a, b, ops = []) => wall(M, a, b, { t: 0.45, base: FLOOR, top: () => hW, openings: ops, mats: ['plaster-in', 'plaster-in'], faces: [1, 1], seed: 13, cert: SURE.similar, layer: 'then', reveal: 'plaster-in', lintel: 'wood', noTop: true, step: 4 });
  // The three rooms at the east end: their front, the walls between them.
  const t3 = hB / 3, wide = (b0, b1, m) => ({ t0: b0 + hB + m, t1: b1 + hB - m, sill: FLOOR, head: FLOOR + 5 });
  iw(P(aE, -hB), P(aE, hB), [wide(-t3, t3, 0.6), { t0: hB - 2 * t3 - 1.6, t1: hB - 2 * t3 + 1.6, sill: FLOOR, head: FLOOR + 3.4 }, { t0: hB + 2 * t3 - 1.6, t1: hB + 2 * t3 + 1.6, sill: FLOOR, head: FLOOR + 3.4 }]);
  for (const sg of [-1, 1]) iw(P(-hA, sg * t3), P(aE, sg * t3));
  // The sacellum: a floor 1.1 m up, steps across its front, the statues of the emperors' family on their bases.
  box(M, 'ashlar', 'then', P((-hA + aE - 1.9) / 2, 0), FLOOR, aE - 1.9 + hA, 2 * t3 - 0.45, 1.1, ang, es, 'top');
  for (let k = 0; k < 5; k++) box(M, 'marble', 'then', P(aE - 1.9 + 0.19 + k * 0.38, 0), FLOOR, 0.38, 2 * t3 - 1.2, 1.1 - k * 0.22, ang, es, 'top');
  for (const b of [-t3 * 0.5, 0, t3 * 0.5]) {
    box(M, 'marble', 'then', P(-hA + 1.2, b), FLOOR + 1.1, 1.0, 1.2, 1.1, ang, er);
    lathe(M, 'marble', 'then', P(-hA + 1.2, b), FLOOR + 2.2, [[0.001, 0], [0.26, 0], [0.24, 0.9], [0.3, 1.25], [0.32, 1.55], [0.2, 1.72], [0.12, 1.78], [0.14, 1.9], [0.13, 2.05], [0.001, 2.12]], 10, es);
  }
  // The fish and meat room: marble counters round its walls.
  const bf0 = sb > 0 ? t3 : -hB, bf1 = sb > 0 ? hB : -t3;
  box(M, 'marble', 'then', P(-hA + 0.8, (bf0 + bf1) / 2), FLOOR, 0.9, bf1 - bf0 - 0.6, 0.85, ang, es);
  for (const b of [bf0 + 0.75, bf1 - 0.75]) box(M, 'marble', 'then', P((-hA + aE) / 2 - 0.4, b), FLOOR, aE + hA - 3.4, 0.8, 0.85, ang, es);
  // The shops along the south side, open on to the colonnade.
  const bF = bS, nSh = Math.max(1, Math.round((aC1 - aC0) / 4)), sw = (aC1 - aC0) / nSh;
  iw(P(aC0, bF), P(aC1, bF), Array.from({ length: nSh }, (_, k) => ({ t0: k * sw + 0.6, t1: (k + 1) * sw - 0.6, sill: FLOOR, head: FLOOR + 3 })));
  for (let k = 0; k <= nSh; k++) iw(P(aC0 + k * sw, bF), P(aC0 + k * sw, sb * hB));
  // The round kiosk in the court's middle, over its basin.
  const c = centroid(court[0][0]);
  for (let k = 0; k < 12; k++) { const th = (Math.PI * 2 * k) / 12; column([c[0] + Math.cos(th) * 4.2, c[1] + Math.sin(th) * 4.2], FLOOR + 0.6, 4.5, 'then', SURE.similar, 0.3); }
  lathe(M, 'ashlar', 'both', c, FLOOR, [[4.8, 0], [4.8, 0.6], [0.01, 0.6]], 12, [0, 2, SURE.survives, 0]);
  lathe(M, 'roof', 'then', c, FLOOR + 5.1, [[5.4, 0], [0.01, 2.6]], 12, [0, 2, SURE.similar, 0]);
  lmLog.push(`Macellum: rooms at the end ${(Math.atan2(-U[1], -U[0]) * 180 / Math.PI).toFixed(0)}° from east, ${nSh} shops`);
}
/** The way out of a polygon from its edge a→b. */
const outOf = (mp, a, b) => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
  return inMP([m[0] + n[0] * 0.3, m[1] + n[1] * 0.3], mp) ? [-n[0], -n[1]] : n;
};
/** The round cold room of a bath: where the halls are widest, its drum over the roofs (which rise 0.32 m a metre in
 * from the eaves, up to 9 m in), a cone of tiles with an opening. Returns its radius, or 0 if no room fits. */
function roundRoom(zone, eave, e, es) {
  let rc = null, rd = 0;
  const [x0, y0, x1, y1] = bboxOf(zone);
  const zE = edges(zone);
  for (let x = x0 + 2; x < x1; x += 1.5) for (let y = y0 + 2; y < y1; y += 1.5) {
    if (!inMP([x, y], zone)) continue;
    const dd = Math.min(...zE.map(([a, b]) => segDist([x, y], a, b).d));
    if (dd > rd) { rd = dd; rc = [x, y]; }
  }
  if (!rc || rd <= 4) return 0;
  const r = Math.min(5.5, rd - 1.5), top = eave + Math.min(rd - r, 9) * 0.32 + 1.8, rise = (r - 0.4) * 0.42;
  lathe(M, 'plaster-out', 'then', rc, eave - 1, [[r, 0], [r, top - eave + 1]], 16, [e[0], 0, SURE.similar, 0]);
  lathe(M, 'roof', 'then', rc, top, [[r + 0.35, 0], [0.75, rise]], 16, es);
  lathe(M, 'plaster-out', 'then', rc, top + rise, [[0.75, 0], [0.75, 0.25]], 10, es);
  return r;
}
/** Baths (v0.85.0): the exercise yard (palaestra) sanded, a colonnade round it where the building goes on beyond it;
 * the bath halls round it under their roofs, and over them the round cold room (frigidarium) with its conical roof and
 * the opening at its top. (The Stabian Baths, with their pool, are the crossroads' model's: build.mjs.) */
function thermae(lm, opens) {
  const e = [Math.floor(rand() * 255), 2, SURE.recorded, 0], es = [e[0], 2, SURE.similar, 0];
  M.at(...lm.at);
  const C = opens.length ? union(...opens) : inset(lm.mp, 13);
  if (!C.length) { hall(lm, { eave: FLOOR + 8.5 }); return; }
  // The colonnade's walk: 4 m round the yard, inside the building.
  const walk = diff(inter(grow(C, 4.2), grow(lm.mp, -0.6)), C);
  const zone = hall(lm, { eave: FLOOR + 8.5, courts: [union(C, walk)], courtMat: null });
  porticus(lm, C, {
    band: walk, walls: false, eave: FLOOR + 5.2, courtMat: 'sand', nowCourt: 'ruinfloor', step: 3.1, colR: 0.3, stumps: 0.4, cert: SURE.similar,
    skip: (a, b) => { const n = outOf(C, a, b), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return !inMP([m[0] + n[0] * 2, m[1] + n[1] * 2], walk); },
  });
  const rr = roundRoom(zone, FLOOR + 8.5, e, es);
  lmLog.push(`${lm.name}: yard ${mpArea(C).toFixed(0)} m²${rr ? `, round room r ${rr.toFixed(1)}` : ''}`);
}
/** Rows of seats rising round a middle: a theatre's half circle or an amphitheatre's ellipse. v0.84.0: aisles, the
 * stairs up through the seats (a half step on every row); parapet: a wall round the top. */
function seats({ c, U, V, a0, b0, a1, b1, from, to, steps, h0, h1, layer, cert, m = 40, outer = 'ashlar', aisles = 0, parapet = 0 }) {
  const e = [Math.floor(rand() * 255), 2, cert, 0];
  M.at(...c);
  const pt = (k, j) => { const t = k / steps, th = from + ((to - from) * j) / m; const A = a0 + (a1 - a0) * t, B = b0 + (b1 - b0) * t; return [c[0] + U[0] * Math.cos(th) * A + V[0] * Math.sin(th) * B, c[1] + U[1] * Math.cos(th) * A + V[1] * Math.sin(th) * B]; };
  const hk = (k) => h0 + ((h1 - h0) * k) / steps;
  for (let k = 0; k < steps; k++) for (let j = 0; j < m; j++) {
    const p00 = pt(k, j), p01 = pt(k, j + 1), p10 = pt(k + 1, j), p11 = pt(k + 1, j + 1);
    const hr = hk(k + 1), hb = k === 0 ? FLOOR : hk(k);
    // The riser, facing the middle, and the tread above it.
    // v0.84.0: laid in courses of blocks, each row of seats one course seen from above (its joints at the edges).
    const Lj = Math.hypot(p01[0] - p00[0], p01[1] - p00[1]), u0 = j * Lj, v0 = 0.62 * k + 0.34, ec = [e[0], 0, cert, 0];
    // (Facing the middle, v0.87.1: worked out from the corners, it faced outwards on one way round the bowl, was not
    // drawn from the seats across it, and the rows looked hollow.)
    const rn = nrmOf([...p00, hb], [...p01, hb], [...p01, hr]).map((x, i) => (i === 2 ? 0 : x));
    const rin = (c[0] - (p00[0] + p01[0]) / 2) * rn[0] + (c[1] - (p00[1] + p01[1]) / 2) * rn[1] < 0 ? rn.map((x) => -x) : rn;
    quad(M, 'ashlar', layer, [[...p00, hb], [...p01, hb], [...p01, hr], [...p00, hr]], rin, [[u0, hb], [u0 + Lj, hb], [u0 + Lj, hr], [u0, hr]], ec);
    quad(M, 'ashlar', layer, [[...p00, hr], [...p01, hr], [...p11, hr], [...p10, hr]], [0, 0, 1], [[u0, v0], [u0 + Lj, v0], [u0 + Lj, v0 + 0.56], [u0, v0 + 0.56]], ec);
  }
  // The stairs: on each row, a half step against the next riser.
  for (let i = 0; i < aisles; i++) {
    const js = (m * (i + 0.5)) / aisles;
    for (let k = 0; k < steps - 1; k++) {
      const q0 = pt(k, js), q1 = pt(k + 1, js), dir = [q1[0] - q0[0], q1[1] - q0[1]], dep = Math.hypot(dir[0], dir[1]);
      box(M, 'ashlar', layer, pt(k + 0.75, js), hk(k + 1), dep / 2, 1.1, (hk(k + 2) - hk(k + 1)) / 2, Math.atan2(dir[1], dir[0]), e, 'top');
    }
  }
  // The outer wall (up to the parapet's top).
  const hTop = h1 + parapet;
  for (let j = 0; j < m; j++) {
    const p0 = pt(steps, j), p1 = pt(steps, j + 1), mid = pt(steps, j + 0.5), q = pt(steps - 1, j + 0.5);
    const o = [mid[0] - q[0], mid[1] - q[1]];
    const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    quad(M, outer, layer, [[...p0, FLOOR - 0.3], [...p1, FLOOR - 0.3], [...p1, hTop], [...p0, hTop]], [o[0], o[1], 0], [[j * L, FLOOR - 0.3], [(j + 1) * L, FLOOR - 0.3], [(j + 1) * L, hTop], [j * L, hTop]], [e[0], 0, cert, 0]);
    if (parapet) {
      // Its inner face, half a row in, and its top.
      const i0 = pt(steps - 0.5, j), i1 = pt(steps - 0.5, j + 1);
      quad(M, outer, layer, [[...i0, h1], [...i1, h1], [...i1, hTop], [...i0, hTop]], [-o[0], -o[1], 0], [[0, h1], [L, h1], [L, hTop], [0, hTop]], [e[0], 1, cert, 0]);
      quad(M, outer, layer, [[...i0, hTop], [...i1, hTop], [...p1, hTop], [...p0, hTop]], [0, 0, 1], [[0, 0], [L, 0], [L, 0.5], [0, 0.5]], [e[0], 2, cert, 0]);
    }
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
// Pools and basins sunk in a landmark's floor (v0.85.0): the floor under the landmarks leaves them out.
const POOLS = [], inCross = [];
const lmBy = (re) => landmarks.find((l) => re.test(l.name));
const lmDone = new Set();
const lmLog = [];
// The forum: travertine paving; on three sides a colonnade in two storeys, Doric below and a gallery above, on
// OpenStreetMap's outline of the square (its columns where it maps them, the rest at their spacing), the porticoes
// out to the fronts behind; the Temple of Jupiter closes the north end. The Triangular Forum: a colonnade round a lawn.
for (const lm of landmarks.filter((l) => l.kind === 'forum')) {
  lmDone.add(lm);
  const R = mbr(lm.rings[0]);
  if (/Triangolare/.test(lm.name)) {
    const court = inset(lm.mp, 6);
    if (!court.length) continue;
    porticus(lm, court, { eave: FLOOR + 5.5, courtMat: 'garden', nowCourt: 'garden', step: 3, stumps: 0.35, colR: 0.34 });
  } else {
    const others = union(...landmarks.filter((l) => l.kind !== 'forum').map((l) => l.osmMP));
    const walksBuf = union(...porticoWalks.map((s) => bufferLine(s.pts, s.f)));
    const jup = lmBy(/Giove/);
    const dJ = (a, b) => (jup ? Math.hypot((a[0] + b[0]) / 2 - jup.at[0], (a[1] + b[1]) / 2 - jup.at[1]) : Infinity);
    const E = edges(lm.mp), north = Math.min(...E.map(([a, b]) => dJ(a, b)));
    const coln = E.map(([a, b]) => !(north < 30 && dJ(a, b) === north));
    // The porticoes: out from the colonnaded edges only (round the corners between two of them).
    const outward = union(...E.flatMap(([a, b], i) => {
      if (!coln[i]) return [];
      const [p, q] = [stretch(a, b, coln[(i + E.length - 1) % E.length] ? 9 : 0)[0], stretch(a, b, coln[(i + 1) % E.length] ? 9 : 0)[1]];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L];
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], o = inMP([m[0] + n[0] * 0.5, m[1] + n[1] * 0.5], lm.mp) ? -9 : 9;
      return [[[[p, q, [q[0] + n[0] * o, q[1] + n[1] * o], [p[0] + n[0] * o, p[1] + n[1] * o], p]]]];
    }));
    const band = walksBuf.length ? diff(inter(walksBuf, outward), union(lm.mp, others, carriage)).filter((p) => mpArea([p]) > 4) : [];
    const n = porticus(lm, lm.mp, { band, walls: false, osm: true, eave: FLOOR + 10, upper: { at: FLOOR + 6, r: 0.27 }, step: 2.9, colR: 0.36, courtMat: 'slabs', nowCourt: 'slabs', stumps: 0.3, skip: (a, b) => north < 30 && dJ(a, b) === north });
    if (band.length) { floor(M, band, FLOOR, 'ruinfloor', 'now', [0, 2, SURE.survives, 0]); nowOwn.push(band); }
    // The open paving round the Temple of Jupiter.
    const open = diff(FORUM_OPEN, others);
    if (open.length) { floor(M, open, FLOOR + 0.01, 'slabs', 'then', [0, 2, SURE.recorded, 0]); floor(M, open, FLOOR + 0.01, 'slabs', 'now', [0, 2, SURE.survives, 0]); nowOwn.push(open); }
    // The forum's card takes in its porticoes and the paving round the temple.
    lm.cardMP = union(lm.mp, band, open);
    lmLog.push(`forum porticoes ${mpArea(band).toFixed(0)} m², ${n} of OpenStreetMap's columns`);
  }
  lmLog.push(`${lm.name} ${R.L.toFixed(0)}×${R.W.toFixed(0)}`);
}
// Temples: on the outline (a small temple), or in the middle of its walled court (a sanctuary). Fronts: south for
// Jupiter and Apollo, west to the forum for Vespasian's, east for Isis; else the end towards the nearest street.
const FRONT = { Giove: [0, -1], Apollo: [0, -1], Vespasiano: [-1, 0], Iside: [1, 0], Dorico: [0, -1], Fortuna: [-1, -0.4] };
const frontOf = (R, name) => { const k = Object.keys(FRONT).find((x) => name.includes(x)); const want = k ? FRONT[k] : [0, -1]; return R.u[0] * want[0] + R.u[1] * want[1] >= 0 ? 1 : -1; };
for (const lm of landmarks.filter((l) => l.kind === 'temple')) {
  lmDone.add(lm);
  if (/Lari/.test(lm.name)) { // the Sanctuary of the Public Lares: an open court with a great niche, no temple
    const court = inset(lm.mp, 2.5);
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
    const inCols = colsIn(lm.mp);
    if (inCols.length >= 12) {
      // OpenStreetMap maps its columns (the Temple of Apollo): the colonnade round the court is the outermost of them,
      // the temple's stand within.
      const Rc = mbr(hull(inCols));
      const fr = frameOf(Rc, frontOf(Rc, lm.name));
      const court = rectMP(fr.P, -Rc.L / 2, Rc.L / 2, -Rc.W / 2, Rc.W / 2);
      const edgeD = (p) => Math.min(...edges(court).map(([a, b]) => segDist(p, a, b).d));
      const tCols = inCols.filter((p) => edgeD(p) > 2.4);
      const n = porticus(lm, court, { eave: FLOOR + 5.8, courtMat: 'slabs', nowCourt: 'ruinfloor', step: 2.9, stumps: 0.45, colR: 0.3, osm: true });
      let nt = 0;
      if (tCols.length >= 4) {
        const A = tCols.map((p) => (p[0] - Rc.c[0]) * fr.U[0] + (p[1] - Rc.c[1]) * fr.U[1]), B = tCols.map((p) => (p[0] - Rc.c[0]) * fr.V[0] + (p[1] - Rc.c[1]) * fr.V[1]);
        const qa0 = Math.min(...A), qa1 = Math.max(...A), qb0 = Math.min(...B), qb1 = Math.max(...B);
        const podium = 2.4, run = Math.max(4, Math.round(podium / 0.24)) * 0.34, mg = 1.1;
        const nF = Math.max(4, Math.min(8, tCols.filter((_, i) => A[i] > qa1 - 1).length));
        nt = temple({ c: fr.P((qa0 - mg + qa1 + mg + run) / 2, (qb0 + qb1) / 2), u: fr.U, v: fr.V, L: qa1 - qa0 + 2 * mg + run, W: qb1 - qb0 + 2 * mg }, 1, { podium, colH: 8, nFront: nF, peripteral: true, mapped: tCols, colR: 0.4 });
      }
      lmLog.push(`${lm.name}: colonnade ${n}, temple ${nt} of OpenStreetMap's ${inCols.length} columns`);
      continue;
    }
    // A sanctuary: a walled court with a colonnade; the temple in it, towards the back.
    const court = inset(lm.mp, 4.5);
    const Rc = mbr(court[0]?.[0] ?? lm.rings[0]);
    const fr = frameOf(Rc, frontOf(Rc, lm.name));
    const isis = /Iside/.test(lm.name);
    // The Temple of Isis (v0.85.0): in the court's corner towards the front, the purgatorium, a little roofless
    // shrine with a gabled front over the steps down to its basin of Nile water; the great altar before the temple.
    const pu = isis ? { a0: Rc.L / 2 - 5.6, a1: Rc.L / 2 - 1.4, b0: -Rc.W / 2 + 1.4, b1: -Rc.W / 2 + 5 } : null;
    const basin = pu ? rectMP(fr.P, pu.a0 + 0.9, pu.a1 - 1.5, pu.b0 + 0.8, pu.b1 - 0.8) : null;
    porticus(lm, court, { eave: FLOOR + 5.5, courtMat: 'slabs', nowCourt: 'ruinfloor', step: 2.9, stumps: 0.45, colR: 0.3, hole: basin });
    const Lt = Math.min(Rc.L * 0.62, 30), Wt = Math.min(Rc.W * 0.5, 17);
    const back = -Rc.L / 2 + Lt / 2 + Rc.L * 0.12;
    const cT = fr.P(back, 0);
    temple({ c: cT, u: fr.U, v: fr.V, L: Lt, W: Wt }, 1, { podium: /Apollo/.test(lm.name) ? 2.4 : 2, colH: /Apollo/.test(lm.name) ? 8 : 6.5, nFront: /Apollo/.test(lm.name) ? 6 : 4, peripteral: /Apollo/.test(lm.name) });
    if (pu) {
      const ang = Math.atan2(fr.U[1], fr.U[0]), er = [11, 2, SURE.recorded, 0], es = [11, 2, SURE.similar, 0];
      M.at(...Rc.c);
      // The altar, halfway from the temple's steps to the court's front.
      box(M, 'marble', 'both', fr.P((back + Lt / 2 + Rc.L / 2) / 2, 0), FLOOR, 1.5, 2.6, 1.05, ang, er);
      // The purgatorium: four walls 3.4 m high, the door in the side facing the temple's axis, a pediment over it.
      const hP = FLOOR + 3.4, cr = [fr.P(pu.a0, pu.b0), fr.P(pu.a1, pu.b0), fr.P(pu.a1, pu.b1), fr.P(pu.a0, pu.b1)];
      const ccw = ringArea([...cr, cr[0]]) > 0;
      for (let i = 0; i < 4; i++) {
        const [a, b] = stretch(cr[i], cr[(i + 1) % 4], 0.17), L = Math.hypot(b[0] - a[0], b[1] - a[1]); // to the outer corner (v0.87.1)
        const door = i === 2 ? [{ t0: L / 2 - 0.65, t1: L / 2 + 0.65, sill: FLOOR, head: FLOOR + 2.3 }] : [];
        wall(M, a, b, { t: 0.35, base: FLOOR, top: () => hP, openings: door, mats: ccw ? ['plaster-in', 'plaster-out'] : ['plaster-out', 'plaster-in'], faces: ccw ? [1, 0] : [0, 1], seed: 11, cert: SURE.recorded, layer: 'then', reveal: 'plaster-out', step: 4, trim: ccw ? [0.05, 0] : [0, 0.05] });
      }
      const am = (pu.a0 + pu.a1) / 2, hw = (pu.a1 - pu.a0) / 2;
      tri(M, 'marble', 'then', [[...fr.P(am - hw, pu.b1 + 0.18), hP], [...fr.P(am + hw, pu.b1 + 0.18), hP], [...fr.P(am, pu.b1 + 0.18), hP + 1.3]], [fr.V[0], fr.V[1], 0], [[0, 0], [1, 0], [0.5, 1]], es);
      box(M, 'marble', 'then', fr.P(am, pu.b1 + 0.1), hP - 0.05, pu.a1 - pu.a0 + 0.3, 0.45, 0.2, ang, es);
      // Inside: a marble floor and the stair down to the basin (its water under the floor of the court).
      floor(M, diff(rectMP(fr.P, pu.a0 + 0.18, pu.a1 - 0.18, pu.b0 + 0.18, pu.b1 - 0.18), basin), FLOOR + 0.03, 'marble', 'then', es);
      rim(M, basin, FLOOR - 2.2, FLOOR + 0.03, 'marble', 'both', [11, 1, SURE.survives, 0], false);
      floor(M, basin, FLOOR - 1.6, 'water', 'then', [0, 2, SURE.similar, 0]);
      floor(M, basin, FLOOR - 2.2, 'ruinfloor', 'now', [0, 2, SURE.survives, 0]);
      for (let k = 0; k < 6; k++) box(M, 'marble', 'both', fr.P(pu.a1 - 1.5 - 0.22 - k * 0.3, (pu.b0 + pu.b1) / 2), FLOOR - 0.3 * (k + 1), 0.3, pu.b1 - pu.b0 - 1.6, 0.3, ang, er, 'top');
      POOLS.push(basin);
      lmLog.push('Isis: altar and purgatorium');
    }
  } else temple(R, f, { podium: /Giove/.test(lm.name) ? 3 : 2.2, colH: /Giove/.test(lm.name) ? 10 : 7, nFront: R.W > 12 ? 6 : 4, peripteral: /Dorico/.test(lm.name), porch: /Giove/.test(lm.name) ? 4 : 0, stairW: /Giove/.test(lm.name) ? 0.85 : 0.7 });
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
  seats({ c, U: Ub, V: Vb, a0: r0, b0: r0, a1: R, b1: R, from: -span, to: span, steps: Math.round((R - r0) / 0.8), h0: FLOOR + 0.9, h1: FLOOR + hTop, layer, cert: SURE.recorded, m: 30, aisles: roofed ? 4 : 6, parapet: roofed ? 0 : 1.1 });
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
  if (!roofed) {
    // v0.84.0: the stage front (scaenae frons) faced in marble, its three doors (the middle one the largest), two
    // storeys of columns before it with their beams.
    const B = R * 0.88, st = FLOOR + 1.4, hS = FLOOR + hTop + 1.5, es = [3, 2, SURE.similar, 0];
    const doors = [[0, 3.2, 5.6], [-0.36 * R, 2.4, 4.4], [0.36 * R, 2.4, 4.4]]; // across, width, height
    wall(M, P(6.65, -B), P(6.65, B), { t: 0.7, base: FLOOR, top: () => hS, openings: doors.map(([b, w, h]) => ({ t0: B + b - w / 2, t1: B + b + w / 2, sill: st, head: st + h })), mats: ['marble', 'plaster-in'], faces: [0, 1], seed: 3, cert: SURE.similar, layer: 'then', caps: false, noTop: true, step: 4 });
    for (const [b, w, h] of doors) quad(M, 'wood', 'then', [[...P(6.99, b - w / 2), st], [...P(6.99, b + w / 2), st], [...P(6.99, b + w / 2), st + h], [...P(6.99, b - w / 2), st + h]], [-U[0], -U[1], 0], [[0, 0], [w, 0], [w, h], [0, h]], es);
    const lo = 5, up = 4;
    for (let b = -B + 1.4; b <= B - 1.4 + 1e-6; b += (2 * B - 2.8) / 14) {
      if (doors.some(([db, w]) => Math.abs(b - db) < w / 2 + 0.5)) continue;
      column(P(5.4, b), st, lo, 'then', SURE.similar, 0.36, 3);
      lathe(M, 'column', 'then', P(5.4, b), st + lo + 0.75, colLathe(up, 0.28), 6, es);
    }
    beam(P(5.55, -B + 0.6), P(5.55, B - 0.6), st + lo, 0.75, 1.5, 'then', es);
    beam(P(5.65, -B + 0.6), P(5.65, B - 0.6), st + lo + 0.75 + up, 0.55, 1.3, 'then', es);
  }
  if (roofed) {
    // The Small Theatre had a roof: walls round the half circle and the stage, a hipped roof over all. v0.85.0: the
    // walls painted inside, a wooden ceiling, the two side entrances on to the orchestra (the parodoi), windows high
    // in the walls; the stage building's front with its three doors.
    const box_ = rectMP(P, -R - 0.6, 10, -R - 0.6, R + 0.6), eave = FLOOR + hTop + 2.5, es = [5, 2, SURE.similar, 0];
    roof(M, box_, { eave, slope: 0.3, cap: 12, cell: 2.5, over: 0.5, mat: 'roof', layer: 'then', seed: 5, cert: SURE.similar });
    floor(M, box_, eave - 0.05, 'wood', 'then', es, undefined, true);
    const cr = box_[0][0].slice(0, 4), ccw = ringArea(box_[0][0]) > 0;
    for (let i = 0; i < 4; i++) {
      const [a, b] = stretch(cr[i], cr[(i + 1) % 4], 0.3), L = Math.hypot(b[0] - a[0], b[1] - a[1]); // to the outer corner (v0.87.1)
      // Along U (the sides): the entrance just in front of the stage, windows above the top seats; across (the back
      // and the stage end): windows only at the back.
      const alongU = Math.abs((b[0] - a[0]) * U[0] + (b[1] - a[1]) * U[1]) > L * 0.7;
      const ops = [];
      if (alongU) {
        const t = (q) => Math.abs((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / L; // how far from a
        const tD = t(P(-1.2, 0)), tS = t(P(0.5, 0));
        ops.push({ t0: Math.min(tD, tS) - 0.4, t1: Math.max(tD, tS) + 0.6, sill: FLOOR, head: FLOOR + 3.2 });
        for (let k = 1; k * 3.6 < L - 1; k++) { const tw = k * 3.6; if (tw < ops[0].t0 - 1.2 || tw > ops[0].t1 + 1.2) ops.push({ t0: tw - 0.5, t1: tw + 0.5, sill: eave - 2.0, head: eave - 0.8 }); }
      } else if ((a[0] - c[0]) * U[0] + (a[1] - c[1]) * U[1] < 0) for (let k = 1; k * 3.6 < L - 1; k++) ops.push({ t0: k * 3.6 - 0.5, t1: k * 3.6 + 0.5, sill: eave - 2.0, head: eave - 0.8 });
      wall(M, a, b, { t: 0.6, base: FLOOR, top: () => eave, openings: ops, mats: ccw ? ['plaster-in', 'plaster-out'] : ['plaster-out', 'plaster-in'], faces: ccw ? [1, 0] : [0, 1], seed: 5, cert: SURE.recorded, layer: 'then', reveal: 'plaster-out', lintel: 'wood', caps: false, noTop: true, step: 4, trim: ccw ? [0.1, 0] : [0, 0.1] });
    }
    const st = FLOOR + 1.4;
    for (const [b, w, h] of [[0, 2.2, 3.4], [-0.4 * R, 1.6, 2.8], [0.4 * R, 1.6, 2.8]]) quad(M, 'wood', 'then', [[...P(6.98, b - w / 2), st], [...P(6.98, b + w / 2), st], [...P(6.98, b + w / 2), st + h], [...P(6.98, b - w / 2), st + h]], [-U[0], -U[1], 0], [[0, 0], [w, 0], [w, h], [0, h]], es);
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
    seats({ c: R.c, U: R.u, V: R.v, a0, b0, a1, b1, from: 0, to: Math.PI * 2, steps: 26, h0: FLOOR + 2.2, h1: FLOOR + 13, layer: 'both', cert: SURE.recorded, m: 56, aisles: 20, parapet: 1.1 });
    const ell = (A, B) => [[Array.from({ length: 49 }, (_, j) => { const th = (Math.PI * 2 * j) / 48; return [R.c[0] + R.u[0] * Math.cos(th) * A + R.v[0] * Math.sin(th) * B, R.c[1] + R.u[1] * Math.cos(th) * A + R.v[1] * Math.sin(th) * B]; })]];
    M.at(...R.c);
    floor(M, ell(a0, b0), FLOOR, 'sand', 'then', [0, 2, SURE.recorded, 0]);
    floor(M, ell(a0, b0), FLOOR, 'sand', 'now', [0, 2, SURE.survives, 0]);
    nowOwn.push(ell(a1, b1));
    // Outside (v0.84.0): blind arches round the outer wall with a cornice over them, a parapet round the top, two
    // double stairs on the side towards the town up to the top, the gates at the ends of the long axis.
    {
      const ev = [0, 2, SURE.survives, 0], ER = [0, 0, SURE.recorded, 0];
      const NM = 56, hs = FLOOR + 4.6, ht = FLOOR + 8.3, h1 = FLOOR + 13;
      const ON = (th, off) => {
        const x = Math.cos(th), y = Math.sin(th), nu = x / a1, nv = y / b1, l = Math.hypot(nu, nv);
        const n = [(R.u[0] * nu + R.v[0] * nv) / l, (R.u[1] * nu + R.v[1] * nv) / l];
        return [R.c[0] + R.u[0] * x * a1 + R.v[0] * y * b1 + n[0] * off, R.c[1] + R.u[1] * x * a1 + R.v[1] * y * b1 + n[1] * off];
      };
      // Arc length round the outer wall, to place the stairs along it.
      const TAB = [0];
      for (let i = 1; i <= 2000; i++) { const p = ON((Math.PI * 2 * (i - 1)) / 2000, 0), q = ON((Math.PI * 2 * i) / 2000, 0); TAB.push(TAB[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
      const PER = TAB[2000];
      const thOf = (s) => { s = ((s % PER) + PER) % PER; let lo = 0, hi = 2000; while (hi - lo > 1) { const mi = (lo + hi) >> 1; if (TAB[mi] <= s) lo = mi; else hi = mi; } return ((lo + (s - TAB[lo]) / (TAB[hi] - TAB[lo] || 1)) / 2000) * Math.PI * 2; };
      const sOf = (th) => TAB[Math.round((((th / (Math.PI * 2)) % 1 + 1) % 1) * 2000)];
      // The stairs: where the wall faces most to the west, 22 m either side of it.
      let thW = 0, best = -2;
      for (let i = 0; i < 360; i++) { const th = (Math.PI * 2 * i) / 360, p = ON(th, 1), q = ON(th, 0); const w = q[0] - p[0]; if (w > best) { best = w; thW = th; } }
      const rise = 0.28, tread = 0.34, nSt = Math.round((h1 - FLOOR) / rise), run = nSt * tread, land = 1.6;
      const stairC = [-22, 22].map((ds) => sOf(thW) + ds);
      const onStair = (s) => stairC.some((c) => { const d = Math.abs(((s - c + PER / 2) % PER + PER) % PER - PER / 2); return d < land + run + 0.8; });
      for (let j = 0; j < NM; j++) {
        const t0 = (Math.PI * 2 * j) / NM, t1 = (Math.PI * 2 * (j + 1)) / NM;
        const P0 = ON(t0, 0), P1 = ON(t1, 0), L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]);
        const d = [(P1[0] - P0[0]) / L, (P1[1] - P0[1]) / L];
        const mid = [(P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2];
        let no = [d[1], -d[0]];
        if (no[0] * (mid[0] - R.c[0]) + no[1] * (mid[1] - R.c[1]) < 0) no = [-no[0], -no[1]];
        const at = (s, off) => [P0[0] + d[0] * s + no[0] * off, P0[1] + d[1] * s + no[1] * off];
        if (onStair(sOf((t0 + t1) / 2))) continue;
        // The cornice and its underside, except behind the stairs.
        quad(M, 'ashlar', 'both', [[...at(0, 1.2), ht], [...at(L, 1.2), ht], [...at(L, 1.2), ht + 0.5], [...at(0, 1.2), ht + 0.5]], [no[0], no[1], 0], [[0, 0], [L, 0], [L, 0.5], [0, 0.5]], ER);
        quad(M, 'ashlar', 'both', [[...at(0, 0), ht], [...at(L, 0), ht], [...at(L, 1.2), ht], [...at(0, 1.2), ht]], [0, 0, -1], [[0, 0], [L, 0], [L, 1.2], [0, 1.2]], ER);
        quad(M, 'ashlar', 'both', [[...at(0, 0), ht + 0.5], [...at(L, 0), ht + 0.5], [...at(L, 1.2), ht + 0.5], [...at(0, 1.2), ht + 0.5]], [0, 0, 1], [[0, 0], [L, 0], [L, 1.2], [0, 1.2]], ER);
        // A pier at the bay's start, the arch over the bay: the face round it flush with the piers, its underside.
        box(M, 'ashlar', 'both', at(0, 0.5), FLOOR - 0.3, 1.5, 1.0, ht - FLOOR + 0.3, Math.atan2(d[1], d[0]), ER, 'top');
        const w = L - 1.5, sc = L / 2, K = 6;
        const arc = (i) => { const ph = (Math.PI * i) / K; return [sc - (w / 2) * Math.cos(ph), hs + (w / 2) * Math.sin(ph)]; };
        for (let i = 0; i < K; i++) {
          const [x0, z0] = arc(i), [x1, z1] = arc(i + 1);
          quad(M, 'ashlar', 'both', [[...at(x0, 1), z0], [...at(x1, 1), z1], [...at(x1, 1), ht], [...at(x0, 1), ht]], [no[0], no[1], 0], [[x0, z0], [x1, z1], [x1, ht], [x0, ht]], ER);
          const mx = (x0 + x1) / 2 - sc, mz = (z0 + z1) / 2 - hs, ml = Math.hypot(mx, mz) || 1;
          quad(M, 'stone', 'both', [[...at(x0, 0), z0], [...at(x1, 0), z1], [...at(x1, 1), z1], [...at(x0, 1), z0]], [(-d[0] * mx) / ml, (-d[1] * mx) / ml, -mz / ml], [[x0, 0], [x1, 0], [x1, 1], [x0, 1]], ER);
        }
        // The gates at the two ends of the long axis: the way in, dark, under the arch.
        if (j === 0 || j === NM / 2) quad(M, 'wood', 'both', [[...at(sc - w / 2 + 0.2, 0.03), FLOOR], [...at(sc + w / 2 - 0.2, 0.03), FLOOR], [...at(sc + w / 2 - 0.2, 0.03), hs + 0.8], [...at(sc - w / 2 + 0.2, 0.03), hs + 0.8]], [no[0], no[1], 0], [[0, 0], [w, 0], [w, 5], [0, 5]], ev);
      }
      // The arena's gates, at the same ends.
      for (const th of [Math.PI / NM, Math.PI + Math.PI / NM]) {
        const x = Math.cos(th), y = Math.sin(th), q = [R.c[0] + R.u[0] * x * a0 + R.v[0] * y * b0, R.c[1] + R.u[1] * x * a0 + R.v[1] * y * b0];
        const tg = [-R.u[0] * y * a0 + R.v[0] * x * b0, -R.u[1] * y * a0 + R.v[1] * x * b0], tl = Math.hypot(...tg), t = [tg[0] / tl, tg[1] / tl];
        const inw = [R.c[0] - q[0], R.c[1] - q[1]], il = Math.hypot(...inw), iw = [(inw[0] / il) * 0.15, (inw[1] / il) * 0.15];
        const g0 = [q[0] - t[0] * 1.8 + iw[0], q[1] - t[1] * 1.8 + iw[1]], g1 = [q[0] + t[0] * 1.8 + iw[0], q[1] + t[1] * 1.8 + iw[1]];
        quad(M, 'wood', 'both', [[...g0, FLOOR], [...g1, FLOOR], [...g1, FLOOR + 2.6], [...g0, FLOOR + 2.6]], [inw[0] / il, inw[1] / il, 0], [[0, 0], [3.6, 0], [3.6, 2.6], [0, 2.6]], ev);
      }
      // The double stairs: two flights rising towards each other along the wall to a landing at the top.
      for (const c of stairC) {
        for (const sg of [-1, 1]) for (let k = 1; k <= nSt; k++) {
          const sa = c + sg * (land + (nSt - k) * tread), sb = c + sg * (land + (nSt - k + 1) * tread);
          const h = FLOOR + k * rise, hp = h - rise;
          const A0 = ON(thOf(sa), 0.05), B0 = ON(thOf(sb), 0.05), A1 = ON(thOf(sa), 2.6), B1 = ON(thOf(sb), 2.6);
          const tg = [B0[0] - A0[0], B0[1] - A0[1]], tl = Math.hypot(...tg) || 1;
          quad(M, 'ashlar', 'both', [[...A0, h], [...B0, h], [...B1, h], [...A1, h]], [0, 0, 1], [[0, 0], [tread, 0], [tread, 2.4], [0, 2.4]], ev);
          quad(M, 'ashlar', 'both', [[...B0, hp], [...B1, hp], [...B1, h], [...B0, h]], [tg[0] / tl, tg[1] / tl, 0], [[0, hp], [2.4, hp], [2.4, h], [0, h]], ev);
          const on = ON(thOf((sa + sb) / 2), 1), oo = ON(thOf((sa + sb) / 2), 0);
          quad(M, 'ashlar', 'both', [[...A1, FLOOR - 0.3], [...B1, FLOOR - 0.3], [...B1, h], [...A1, h]], [on[0] - oo[0], on[1] - oo[1], 0], [[0, FLOOR], [tread, FLOOR], [tread, h], [0, h]], ev);
        }
        // The landing between them.
        const L0 = ON(thOf(c - land), 0.05), L1 = ON(thOf(c + land), 0.05), L2 = ON(thOf(c + land), 2.4), L3 = ON(thOf(c - land), 2.4);
        const on = ON(thOf(c), 1), oo = ON(thOf(c), 0);
        quad(M, 'ashlar', 'both', [[...L0, h1], [...L1, h1], [...L2, h1], [...L3, h1]], [0, 0, 1], [[0, 0], [2 * land, 0], [2 * land, 2.4], [0, 2.4]], ev);
        quad(M, 'ashlar', 'both', [[...L3, FLOOR - 0.3], [...L2, FLOOR - 0.3], [...L2, h1], [...L3, h1]], [on[0] - oo[0], on[1] - oo[1], 0], [[0, FLOOR], [2 * land, FLOOR], [2 * land, h1], [0, h1]], ev);
      }
    }
    lmLog.push(`amphitheatre ${R.L.toFixed(0)}×${R.W.toFixed(0)}, arena ${Ri.L.toFixed(0)}×${Ri.W.toFixed(0)}`);
  }
}
// The Large Palaestra and the Quadriporticus: lawns inside colonnades; the palaestra's pool and its plane trees.
for (const lm of landmarks.filter((l) => l.court)) {
  lmDone.add(lm);
  // v0.85.0: the pool sunk in the lawn (the lawn was drawn over it), a marble kerb round it.
  const kerb = lm.pool ? inter(grow(lm.pool.mp, 0.6), lm.court) : null;
  porticus(lm, lm.court, { eave: FLOOR + 6, courtMat: 'garden', nowCourt: 'garden', step: 3.6, stumps: 0.8, colR: 0.36, outerH: lm.kind === 'palaestra-large' ? FLOOR + 6.5 : null, hole: kerb });
  if (lm.pool) {
    M.at(...lm.pool.at);
    POOLS.push(lm.pool.mp);
    rim(M, lm.pool.mp, FLOOR - 1.2, FLOOR + 0.2, 'marble', 'both', [0, 1, SURE.survives, 0], false);
    floor(M, diff(kerb, lm.pool.mp), FLOOR + 0.2, 'marble', 'both', [0, 2, SURE.survives, 0]);
    rim(M, kerb, FLOOR, FLOOR + 0.2, 'marble', 'both', [0, 1, SURE.survives, 0], true);
    floor(M, lm.pool.mp, FLOOR - 0.4, 'water', 'then', [0, 2, SURE.recorded, 0]);
    floor(M, lm.pool.mp, FLOOR - 1.2, 'ruinfloor', 'now', [0, 2, SURE.survives, 0]);
    // Two rows of plane trees round the lawn.
    for (const [a, b] of edges(grow(lm.court, -6))) for (const p of along(a, b, 9).slice(0, -1)) tree(p, FLOOR, 'both', SURE.recorded, 'round');
  }
}
// Baths, the basilica, the market, the granaries, the Eumachia building and the rest: halls, with a court where the
// building is big (the baths' exercise yard, the market's court with its round kiosk).
for (const lm of landmarks.filter((l) => !lmDone.has(l))) {
  // Wholly inside the crossroads' square, the Stabian Baths are its model's (build.mjs), in detail: there is nothing
  // to add here, or it would stand over that model (v0.85.0).
  if (mpArea(inter(lm.mp, CROSS)) > 0.95 * lm.area) { inCross.push(lm.mp); lmDone.add(lm); continue; }
  if (lm.kind === 'arch') {
    const R = mbr(lm.rings[0]);
    M.at(...R.c);
    // v0.84.0: a passage through it, a round arch over the passage, an attic on top; its two piers today.
    const { P, U, V } = frameOf(R, 1), ang = Math.atan2(U[1], U[0]), es = [0, 2, SURE.similar, 0];
    const w = Math.min(3.6, R.L * 0.5), pl = (R.L - w) / 2, hs = FLOOR + Math.min(4.6, 1.2 * w + 0.4), zc = hs + w / 2, K = 6;
    for (const sg of [-1, 1]) {
      box(M, 'marble', 'then', P(sg * (w / 2 + pl / 2), 0), FLOOR, pl, R.W, zc - FLOOR, ang, es, 'top');
      box(M, 'ruin', 'now', P(sg * (w / 2 + pl / 2), 0), FLOOR, pl, R.W, 3.5 + rand() * 1.5, ang, [0, 2, SURE.survives, 0], 'top');
    }
    box(M, 'marble', 'then', R.c, zc, R.L + 0.3, R.W + 0.3, 8.5 - zc + FLOOR + 1.4, ang, es);
    for (let i = 0; i < K; i++) {
      const ph0 = (Math.PI * i) / K, ph1 = (Math.PI * (i + 1)) / K;
      const x0 = -(w / 2) * Math.cos(ph0), z0 = hs + (w / 2) * Math.sin(ph0), x1 = -(w / 2) * Math.cos(ph1), z1 = hs + (w / 2) * Math.sin(ph1);
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2 - hs, ml = Math.hypot(mx, mz) || 1;
      quad(M, 'marble', 'then', [[...P(x0, -R.W / 2), z0], [...P(x1, -R.W / 2), z1], [...P(x1, R.W / 2), z1], [...P(x0, R.W / 2), z0]], [(-U[0] * mx) / ml, (-U[1] * mx) / ml, -mz / ml], [[0, 0], [1, 0], [1, 1], [0, 1]], es);
      for (const sg of [-1, 1]) quad(M, 'marble', 'then', [[...P(x0, (sg * R.W) / 2), z0], [...P(x1, (sg * R.W) / 2), z1], [...P(x1, (sg * R.W) / 2), zc], [...P(x0, (sg * R.W) / 2), zc]], [V[0] * sg, V[1] * sg, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], es);
    }
    continue;
  }
  const opens = D.opens.filter((o) => inPoly(centroid(close(o.poly)), lm.mp[0])).map((o) => inter([[close(o.poly)]], grow(lm.mp, -2))).filter((m) => m.length && mpArea(m) > 60);
  if (lm.kind === 'basilica') {
    // v0.84.0: the walls inside and out, five doors at the end towards the forum and one in each long side; inside,
    // the ring of great columns (OpenStreetMap's), half columns in two storeys along the long walls, the judges'
    // platform (tribunal) at the far end; a coffered ceiling under the gabled roof.
    const R = mbr(lm.rings[0]);
    const fc = FORUM_MP.length ? centroid(FORUM_MP[0][0]) : R.c;
    const { P, U, V } = frameOf(R, (fc[0] - R.c[0]) * R.u[0] + (fc[1] - R.c[1]) * R.u[1] >= 0 ? 1 : -1);
    const hl = R.L / 2, hw = R.W / 2, H = FLOOR + 11, es = [7, 2, SURE.similar, 0], er = [7, 2, SURE.recorded, 0];
    M.at(...R.c);
    const cr = [P(-hl, -hw), P(hl, -hw), P(hl, hw), P(-hl, hw)];
    for (let i = 0; i < 4; i++) {
      const [a, b] = stretch(cr[i], cr[(i + 1) % 4], 0.35);
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const door = (c, w, h) => ({ t0: c - w / 2, t1: c + w / 2, sill: 0, head: FLOOR + h });
      const ops = i === 1 ? [0, 1, 2, 3, 4].map((k) => door(0.35 + ((L - 0.7) * (k + 0.5)) / 5, 2.8, 5.2)) : i === 0 ? [door(L - 12, 2.6, 4.6)] : i === 2 ? [door(12, 2.6, 4.6)] : [];
      wall(M, a, b, { t: 0.7, base: 0, top: () => H, openings: ops, mats: ['plaster-in', 'plaster-out'], faces: [1, 0], seed: 7, cert: SURE.recorded, layer: 'then', caps: false, noTop: true, step: 4, trim: [0.1, 0] });
    }
    gable(P, -hl - 0.35, hl + 0.35, hw + 0.35, H, 4.2, 'then', es, 0.4);
    floor(M, rectMP(P, -hl, hl, -hw, hw), H - 0.05, 'wood', 'then', es, undefined, true);
    floor(M, lm.mp, FLOOR, 'marble', 'both', er);
    nowOwn.push(lm.mp);
    // The great columns, standing today as stumps of brick; a beam over each row.
    const pil = colsIn(lm.mp);
    const Rp = pil.length >= 8 ? mbr(hull(pil)) : null;
    const ring = Rp ? (() => { const f = frameOf(Rp, 1); return rectMP(f.P, -Rp.L / 2, Rp.L / 2, -Rp.W / 2, Rp.W / 2); })() : rectMP(P, -hl + 6, hl - 6, -hw + 6, hw - 6);
    let nm = 0;
    const placed = [];
    for (const [a, b] of edges(ring)) {
      const row = Rp ? colRow(a, b, 4.1, { pool: pil, tol: 1.5 }) : along(a, b, 4.1).slice(0, -1).map((p) => ({ p, mapped: false }));
      for (const { p, mapped } of row) {
        if (placed.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.5)) continue;
        placed.push(p);
        column(p, FLOOR, H - FLOOR - 0.75, 'then', mapped ? SURE.recorded : SURE.similar, 0.55, 7);
        stump(p, FLOOR, 0.55, 7);
        if (mapped) nm++;
      }
      const [p0, p1] = stretch(a, b, 0.8);
      beam(p0, p1, H - 0.75, 0.7, 1.4, 'then', es);
    }
    // Half columns along the long walls, in two storeys, a string course between them.
    for (const sg of [-1, 1]) {
      const b = sg * (hw - 0.35);
      for (let a = -hl + 3; a <= hl - 2.5; a += 4.1) {
        if (Math.abs(a - (hl - 12)) < 2) continue; // the side doors
        column(P(a, b), FLOOR, 5.9, 'then', SURE.recorded, 0.42, 7);
        lathe(M, 'column', 'then', P(a, b), FLOOR + 6.3, colLathe(H - FLOOR - 6.4, 0.3), 6, es);
      }
      beam(P(-hl, sg * (hw - 0.45)), P(hl, sg * (hw - 0.45)), FLOOR + 5.9, 0.4, 0.5, 'then', es);
    }
    // The tribunal: a platform 2.2 m high across the far end, a row of columns along its front.
    const tb = Math.min(7.5, hw - 2.5);
    box(M, 'ashlar', 'both', P(-hl + 3.35, 0), FLOOR, 6, 2 * tb, 2.2, Math.atan2(U[1], U[0]), er, 'top');
    for (let k = 0; k < 6; k++) column(P(-hl + 6, -tb + 0.6 + ((2 * tb - 1.2) * k) / 5), FLOOR + 2.2, 5.6, 'then', SURE.recorded, 0.4, 7);
    beam(P(-hl + 6, -tb), P(-hl + 6, tb), FLOOR + 7.8, 0.7, 1.1, 'then', es);
    void V;
    lmLog.push(`basilica: ${nm} of OpenStreetMap's ${pil.length} columns`);
  } else if (lm.kind === 'palaestra' && colsIn(lm.mp).length >= 8) {
    // The Samnite Palaestra (v0.84.0): a sanded court with a colonnade on the sides OpenStreetMap maps columns on.
    const pc = colsIn(lm.mp), Rp = mbr(hull(pc)), f = frameOf(Rp, 1);
    const court = rectMP(f.P, -Rp.L / 2, Rp.L / 2, -Rp.W / 2, Rp.W / 2);
    const n = porticus(lm, court, { eave: FLOOR + 5, courtMat: 'sand', nowCourt: 'ruinfloor', step: 2.6, colR: 0.24, stumps: 0.3, osm: true, mappedOnly: true });
    lmLog.push(`${lm.name}: ${n} of OpenStreetMap's ${pc.length} columns`);
  } else if (lm.kind === 'public' && lm.area > 1400 && /Macellum/.test(lm.name)) {
    macellum(lm);
  } else if (lm.kind === 'public' && lm.area > 1400) {
    const court = inset(lm.mp, 7);
    porticus(lm, court, { eave: FLOOR + 7, courtMat: /Macellum/.test(lm.name) ? 'slabs' : 'marble', nowCourt: 'ruinfloor', step: 3, stumps: 0.3 });
    if (/Macellum/.test(lm.name)) {
      // The round kiosk in the market's middle, with its pool for the fish.
      const c = centroid(court[0][0]);
      for (let k = 0; k < 12; k++) { const th = (Math.PI * 2 * k) / 12; column([c[0] + Math.cos(th) * 4.2, c[1] + Math.sin(th) * 4.2], FLOOR + 0.6, 4.5, 'then', SURE.similar, 0.3); }
      lathe(M, 'ashlar', 'both', c, FLOOR, [[4.8, 0], [4.8, 0.6], [0.01, 0.6]], 12, [0, 2, SURE.survives, 0]);
      lathe(M, 'roof', 'then', c, FLOOR + 5.1, [[5.4, 0], [0.01, 2.6]], 12, [0, 2, SURE.similar, 0]);
    }
  } else if (lm.kind === 'baths' && lm.area > 1000) thermae(lm, opens);
  else {
    // (The water's house is a building of its own, gate.mjs; as a hall it is drawn to nowhere, for chance's sake.)
    if (lm.kind === 'water') { M = SCRAP; castellum(TOWN_M, waterHouse.P, { SURE, w: waterHouse.w, d: waterHouse.d, base: FLOOR }); }
    const zone = hall(lm, { eave: FLOOR + (lm.kind === 'water' ? 5 : lm.kind === 'palaestra' ? 6 : 8), courts: opens });
    if (lm.kind === 'baths') {
      // Smaller baths (the Forum Baths are only partly mapped): the round cold room still shows over the roofs.
      const e = [Math.floor(rand() * 255), 2, SURE.recorded, 0], r = roundRoom(zone, FLOOR + 8, e, [e[0], 2, SURE.similar, 0]);
      if (r) lmLog.push(`${lm.name}: round room r ${r.toFixed(1)}`);
    }
    M = TOWN_M;
  }
  lmDone.add(lm);
}
console.log(`landmarks ${lmDone.size}: ${lmLog.join('; ')}`);
// Under the landmarks in AD 79: their floors (the forum's are made with it).
perTile(diff(landmarkMP, union(...landmarks.filter((l) => l.kind === 'forum').map((l) => l.mp), ...POOLS, ...inCross)), (part) => floor(M, part, FLOOR - 0.02, 'floor', 'then', [0, 2, SURE.similar, 0]));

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
  if (/Ercolano/.test(g.name)) { gateRects.push({ g, q: ercolano.q, d: ercolano.d, n: ercolano.n, w: GATE.half * 2, P: ercolano.P, mp: rectMP(ercolano.P, -GATE.half, GATE.half, -3, GATE.deep), own: true }); continue; }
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
    wall(M, ca, cb, { t: WALL_W, base: -0.4, top: (s) => 1.5 + 5.5 * noise1((u0 + s) / 14, 5) + 0.6 * noise1((u0 + s) / 2.5, 6), cert: SURE.survives, mats: ['ashlar', 'ashlar'], faces: [0, 0], seed, layer: 'now', u0: u0 % 200, step: 3, caps: false }); // (The texture's coordinates end at 512 m: past that the stones smeared.)
    u0 += L;
  }
}
// The gates: the vault over the passage, the paving through it.
for (const r of gateRects) {
  M.at(...r.q);
  if (r.own) {
    herculaneumGate(M, r.P, { SURE, street: 0.02, walk: FLOOR, noise: noise1 });
    floor(M, rectMP(r.P, -2.2, 2.2, -1, WALL_W + 3), 0.02, 'paving', 'both', [0, 2, SURE.survives, 0], streetUV);
    continue;
  }
  const ang = Math.atan2(r.d[1], r.d[0]);
  const c = r.P(0, WALL_W / 2);
  box(M, 'ashlar', 'then', c, 5.6, r.w + 0.2, WALL_W, WALL_TOP - 5.6, ang, [0, 2, SURE.similar, 0], 'all');
  if (/Marina|Nola/.test(r.g.name)) box(M, 'ashlar', 'now', c, 4.6, r.w + 0.2, WALL_W, 2.2, ang, [0, 2, SURE.survives, 0], 'all');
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
// (The replanted vineyards are gardens too.)
const ogToday = inter(union(gardenOpens, VINES), ruinGround);
perTile(diff(ruinGround, ogToday), (part) => floor(M, part, FLOOR, 'ruinfloor', 'now', [0, 2, SURE.survives, 0]));
perTile(ogToday, (part) => floor(M, part, FLOOR, 'garden', 'now', [0, 2, SURE.survives, 0]));
const survives = (seed, front) => (s) => FLOOR + (front ? 2.2 : 0.8) + noise1(s / 2.7, seed) * (front ? 2.4 : 2.4) + (noise1(s * 1.7, seed + 9) - 0.5) * 0.35;
let ruinLen = 0;
// (The walls of the water's house, which stands whole; it had to be moved by a step or two.)
const waterGround = union(waterHouse.clear, grow(waterHouse.lm.osmMP, 1.1));
D.walls.forEach((w, k) => {
  const seed = Math.floor(hash(k, 7) * 255);
  for (const l0 of clipLine(w.pts, AREA)) {
    const l = l0.length > 2 ? simplifyLine(l0, 0.25) : l0;
    let u0 = hash(k, 3) * 30;
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.2) continue;
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (inMP(m, road) || inMP(m, waterGround)) { u0 += L; continue; }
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
    ...(c?.note ? { note: loc(c.note) } : {}),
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
  addCard(`o${p.id}`, p.kind === 'gate' ? 'gate' : p.kind, p.name, lm?.cardMP ? lm.cardMP.map((q) => q[0]) : lm && lm.kind === 'amphitheatre' ? [p.rings[0]] : p.rings, p.at, p.kind === 'gate' ? TT.gates[p.name] : curatedFor(p.name, p.kind));
}
for (const l of landmarks.filter((q) => q.court)) addCard(l.id, l.kind, l.name, l.rings, l.at, curatedFor(l.name, l.kind));
// OpenStreetMap's points: the card takes the plot the point falls in (unless an outline already has it).
for (const q of D.points) {
  if (q.kind === 'quadriporticus') continue;
  const c = curatedFor(q.name, q.kind);
  if (cards.some((k) => k.poly.some((r) => inRing(q.at, r)))) continue;
  const lot = lots.find((l) => !l.gone && inMP(q.at, l.mp));
  const ring = lot ? lot.mp[0][0] : square(q.at[0], q.at[1], 6, 0);
  addCard(`p${cards.length}`, q.kind === 'arch' ? 'house' : q.kind, q.name, [ring], q.at, c);
}
// The gates (OpenStreetMap maps them as points on the wall) and the towers.
for (const r of gateRects) {
  if (cards.some((k) => k.kind === 'gate' && k.poly.some((ring) => inRing(r.q, ring)))) { const k = cards.find((x) => x.kind === 'gate' && x.poly.some((ring) => inRing(r.q, ring))); k.poly = [cardRing(r.mp[0][0])]; continue; }
  const g = TT.gates[r.g.name];
  addCard(`g${cards.length}`, 'gate', r.g.name, [r.own ? ercolano.mp[0][0] : r.mp[0][0]], r.P(0, r.own ? GATE.deep / 2 : WALL_W / 2), g ? { ...g } : null);
}
for (const c of cards.filter((k) => k.kind === 'gate')) labels.push({ text: c.name, at: c.at, h: 11, far: 1300 });
for (const t of D.towers) {
  const num = (t.name.match(/[IVX]+$/) ?? [''])[0];
  const name = /Mercurio/.test(t.name) ? TT.tower.mercury : Object.fromEntries(LG.map((k) => [k, TT.tower.name[k].replace('{0}', num)]));
  cards.push({ id: `t${t.id ?? cards.length}`, kind: 'tower', name, at: centroid(close(t.poly)).map(r2), poly: [cardRing(t.poly)] });
}
// The street level (v0.84.0): the fountains and the street shrines, each with its card.
const FOUNTAIN_NAMES = { 'Fountain of Mercury': { en: 'Fountain of Mercury', es: 'Fuente de Mercurio', pt: 'Fonte de Mercúrio', fr: 'Fontaine de Mercure', de: 'Merkurbrunnen' } };
for (const f of fountainsOut) {
  const osm = (D.fountains ?? []).find((q) => q.id === f.id);
  cards.push({ id: osm ? `f${f.id}` : `fi${cards.length}`, kind: 'fountain', name: (osm?.name && FOUNTAIN_NAMES[osm.name]) || loc(TT.kinds.fountain.name), at: f.at, poly: [f.poly] });
}
for (const [i, sh] of shrinesOut.entries()) cards.push({ id: `s${i}`, kind: 'shrine', name: loc(TT.kinds.shrine.name), at: sh.at, poly: [sh.poly] });
// The ground farmed inside the walls (Phase 4, step 2), and how it is planted, for land.mjs: the direction of its rows (degrees,
// anticlockwise from east), how far apart they stand and the plants in them.
const farmed = [];
{
  const along = (ring) => { let best = 0, a = 0; const r = simplify(ring, 0.5); for (let i = 1; i < r.length; i++) { const L = Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); if (L > best) { best = L; a = Math.atan2(r[i][1] - r[i - 1][1], r[i][0] - r[i - 1][0]); } } return Math.round((a * 180) / Math.PI); };
  for (const { def, mp } of plots) {
    const rings = mp.map((p) => cardRing(p[0])), at = centroid([...mp].sort((a, b) => mpArea([b]) - mpArea([a]))[0][0]).map(r2);
    cards.push({ id: `plot-${def.id}`, kind: def.crop, name: def.name, ...(/^[IVX]+\./.test(def.id) ? { addr: def.id } : {}), text: def.text, today: def.today, note: def.note, at, poly: rings });
    if (def.label) labels.push({ text: def.name, at, h: 6, far: def.label });
    if (def.spot) spots.push({ id: `plot-${def.id}`, name: def.name, at, dist: def.spot.dist, stand: def.spot.stand, rank: TT.places.length + farmed.length });
    farmed.push({ id: def.id, crop: def.crop, ang: def.ang ?? along(rings[0]), gap: def.gap ?? 0, step: def.step ?? 0, ...(def.trees ? { trees: def.trees } : {}), ...(def.beds ? { beds: def.beds } : {}), ...(def.vines ? { now: 1 } : {}),
      ...(def.paths ? { arbours: def.paths.filter((p) => p.arbour).map((p) => ({ line: p.line, half: p.half })) } : {}), ...(def.couches ? { couches: def.couches.map(({ at: p, face, pergola, shade }) => ({ at: p, face, ...(pergola ? { pergola: 1 } : {}), ...(shade ? { shade: 1 } : {}) })) } : {}), poly: rings });
  }
  for (const c of cores) {
    const { crop } = c;
    if (!crop || !c.mp.length) continue;
    const rings = c.mp.map((p) => cardRing(p[0])), at = centroid(c.mp[0][0]).map(r2);
    cards.push({ id: `core${farmed.length}`, kind: crop, name: FARMED[crop].name, note: CORE_NOTE, at, poly: rings });
    farmed.push({ id: `core${farmed.length}`, crop, ang: along(rings[0]), gap: crop === 'vines' ? 1.5 : crop === 'orchard' ? 4.2 : 1.7, step: crop === 'vines' ? 1.3 : crop === 'orchard' ? 4 : 2.4, poly: rings });
  }
}
// In town.json's order (the forum first, the houses last), the crossroads' detailed model before them all.
spots.sort((a, b) => a.rank - b.rank);
for (const sp of spots) delete sp.rank;
spots.unshift({ id: 'crossroads', name: TT.crossroads, at: [0, 0], dist: 110 });
const kinds = Object.fromEntries([...Object.entries(P0.kinds), ...Object.entries(TT.kinds), ...Object.entries(FARMED)].map(([k, v]) => [k, { name: loc(v.name), text: loc(v.text), today: loc(v.today) }]));
console.log(`cards ${cards.length} (${cards.filter((c) => c.text).length} with their own text), labels ${labels.length}, spots ${spots.length}`);

// Some fronts have a neighbour's wall or the town's right across them, where the outlines overlap: no shop there for
// anyone to go to (Phase 3, step 2). Looked for along a line from where a customer stands to the boards' groove.
function walledUp(s) {
  const dx = Math.cos(s.face), dy = Math.sin(s.face), h = FLOOR + 1.3;
  for (const list of M.parts.values()) for (const b of list) {
    if (b.layer === 'now' || (b.mat !== 'plaster-out' && b.mat !== 'ashlar') || Math.abs(b.ox - s.at[0]) > 200 || Math.abs(b.oy - s.at[1]) > 200) continue;
    const P = (i) => [b.pos[i * 3] + b.ox - s.at[0], b.oy - b.pos[i * 3 + 2] - s.at[1], b.pos[i * 3 + 1] - h];
    for (let t = 0; t < b.idx.length; t += 3) {
      const A = P(b.idx[t]), B = P(b.idx[t + 1]), C = P(b.idx[t + 2]);
      if (Math.min(A[2], B[2], C[2]) > 0 || Math.max(A[2], B[2], C[2]) < 0 || Math.min(A[0], B[0], C[0]) > 1.5 || Math.max(A[0], B[0], C[0]) < -1.5 || Math.min(A[1], B[1], C[1]) > 1.5 || Math.max(A[1], B[1], C[1]) < -1.5) continue;
      // Where the wall's plane is met along the way in, and whether that is on the triangle.
      const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], k = n[0] * dx + n[1] * dy;
      if (Math.abs(k) < 1e-9) continue;
      const far = (n[0] * A[0] + n[1] * A[1] + n[2] * A[2]) / k;
      if (far < 0 || far > s.in + 0.05) continue;
      const Q = [dx * far, dy * far, 0], on = (p, q) => ((q[0] - p[0]) * n[1] - (q[1] - p[1]) * n[0]) * (Q[2] - p[2]) + ((q[1] - p[1]) * n[2] - (q[2] - p[2]) * n[1]) * (Q[0] - p[0]) + ((q[2] - p[2]) * n[0] - (q[0] - p[0]) * n[2]) * (Q[1] - p[1]);
      const a = on(A, B), c = on(B, C), e = on(C, A);
      if ((a >= 0 && c >= 0 && e >= 0) || (a <= 0 && c <= 0 && e <= 0)) return true;
    }
  }
  return false;
}
const shopsOpen = shopsOut.filter((s) => !walledUp(s));
console.log(`shops ${shopsOpen.length} (${shopsOut.length - shopsOpen.length} walled up)`);

// ---- The plan and the meshes ------------------------------------------------------------------------------------------
const plan = {
  about: "Pompeii inside its walls in AD 79 and today, made by scripts/data/city3d/pompeii/build-city.mjs from OpenStreetMap (© OpenStreetMap contributors, ODbL) and rules. Metres east (x) and north (y) of the crossroads of Via dell'Abbondanza and Via Stabiana, which build.mjs makes apart.",
  licence: 'ODbL 1.0 (derived from OpenStreetMap)',
  origin: XR.origin, floor: FLOOR,
  bounds: bboxOf(TOWN).map(r2),
  ring: ring2(RING),
  // Every street, named or not, for the people walking the town (v0.84.0): its line and the middle of its pavements.
  walks: [...streets, ...porticoWalks].map((s) => ({ w: r2((s.c + s.f) / 2), line: ring2(simplifyLine(s.pts, 0.4)) })),
  streets: Object.values(streets.filter((s) => s.name && s.src === 'osm').reduce((a, s) => { (a[s.name] ??= { name: s.name, cls: s.cls, c: s.c, f: s.f, lines: [] }).lines.push(ring2(s.pts)); return a; }, {})),
  places: cards, kinds, labels, spots,
  // The plots farmed inside the walls, for land.mjs; what the cards of the open fields say of how sure they are.
  // And the vineyards replanted today.
  plots: farmed, fieldNote: FIELD_NOTE, replanted: D.green.filter((g) => g.kind === 'vineyard').map((g) => { const r = close(g.poly), e = edges([[r]]).map(([a, b]) => [Math.hypot(b[0] - a[0], b[1] - a[1]), a, b]).sort((p, q) => q[0] - p[0])[0]; return { ang: Math.round((Math.atan2(e[2][1] - e[1][1], e[2][0] - e[1][0]) * 180) / Math.PI), poly: [ring2(r)] }; }),
  // The houses to walk into (v0.85.0): each in its own frame (o: on its front, f: inwards, l: along the front), its
  // street doors (along l) and its rooms as [kind, d0, d1, q0, q1, 1 if OpenStreetMap maps it] (kinds: ROOM_KINDS),
  // for the rooms' cards.
  rooms: ROOM_KINDS,
  houses: lots.filter((lot) => lot.domus && !lot.gone).map((lot) => {
    const { R, DQ, doors } = lot.domus, r1 = (v) => Math.round(v * 10) / 10;
    const rows = R.map((r) => {
      if (!r.mp) return [ROOM_KINDS.indexOf(r.k), r1(r.d0), r1(r.d1), r1(r.q0), r1(r.q1)];
      const pts = r.mp.flatMap((poly) => poly[0]).map(DQ);
      return [ROOM_KINDS.indexOf(r.k), r1(Math.min(...pts.map((x) => x[0]))), r1(Math.max(...pts.map((x) => x[0]))), r1(Math.min(...pts.map((x) => x[1]))), r1(Math.max(...pts.map((x) => x[1]))), ...(r.osm ? [1] : [])];
    });
    return { ...(lot.place ? { h: `o${lot.place.id}` } : {}), o: lot.o.map(r2), f: lot.f.map((v) => Math.round(v * 1e4) / 1e4), l: lot.l.map((v) => Math.round(v * 1e4) / 1e4), doors: doors.map((p) => p.map(r2)), r: rows };
  }),
  dug: DUG.map((poly) => ring2(simplify(poly[0], 1))),
  // The open shops and the doors of the houses that stay shut (Phase 3, step 2), for the people and their day: where one
  // stands before each, which way is in; a shop's opening (w, h), how far in its boards stood, when it opens and closes.
  shops: shopsOpen, mills: millsOut, stones: stonesOut, doors: doorsOut,
  meshes: null, bin: 'city.bin',
};
const NO_UV = new Set(['roof', 'floor', 'garden', 'marble', 'ruinfloor', 'sidewalk', 'meadow', 'water', 'tree', 'slabs', 'sand']);
const { buf, index } = pack(M, NO_UV);
plan.meshes = index;
const inside = pack(MI, NO_UV);
plan.inside = { meshes: inside.index, bin: 'city-in.bin' };
mkdirSync(OUT, { recursive: true });
const gz = gzipSync(buf, { level: 9 }), gzIn = gzipSync(inside.buf, { level: 9 });
// The header's OS byte as on Unix, so a build on Windows writes the same files as one on Linux (v0.87.0).
gz[9] = gzIn[9] = 3;
writeFileSync(`${OUT}/city.bin`, gz);
writeFileSync(`${OUT}/city-in.bin`, gzIn);
writeFileSync(`${OUT}/city.json`, JSON.stringify(plan) + '\n');
const tris = index.reduce((s, m) => s + m.ni / 3, 0), verts = index.reduce((s, m) => s + m.n, 0);
const byMat = {}; for (const m of index) byMat[`${m.mat}|${m.layer}`] = (byMat[`${m.mat}|${m.layer}`] ?? 0) + m.ni / 3;
console.log(`meshes ${index.length}, vertices ${verts}, triangles ${Math.round(tris)}; bin ${(buf.byteLength / 1e6).toFixed(2)} MB, gzipped ${(gz.byteLength / 1e6).toFixed(2)} MB; the houses' insides ${inside.index.reduce((s, m) => s + m.ni / 3, 0)} triangles, gzipped ${(gzIn.byteLength / 1e6).toFixed(2)} MB; plan ${(JSON.stringify(plan).length / 1e3).toFixed(0)} kB`);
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
