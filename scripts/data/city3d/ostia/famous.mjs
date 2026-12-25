// Ostia in 3D, step 2 (Phase 6, docs/pompeii-3d-plan.md): the famous buildings of about AD 200, each drawn from what excavators found
// and published: sizes in metres where one is recorded, else read off the mapped walls; heights mostly estimates by those who
// studied them. What each rests on is said beside it and on its card (texts.mjs). Those one can go into are places.mjs's. Used by
// build-plan.mjs.
import { box, tri } from '../mesh.mjs';
import { ringArea } from '../geom.mjs';
import { FLOOR_H, GRANITE, GROUND_H, GUESS, LIKE, MARBLE, RECORDED, TRAVERTINE, seedOf, shrink } from './houses.mjs';
import { boxOf, hull, middle, open, shut } from './plots.mjs';
import { GROUND, drawPlaces } from './places.mjs';

const T = 'then', add = (p, d, t) => [p[0] + d[0] * t, p[1] + d[1] * t], unit = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
const ccw = (r) => (ringArea(shut(r)) > 0 ? open(r) : open(r).toReversed()), lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Ground between four corners (south-west, south-east, north-east, north-west): a point, a piece of it. */
const four = (sw, se, ne, nw) => { const P = (s, t) => lerp(lerp(sw, se, s), lerp(nw, ne, s), t); return { P, part: (s0, t0, s1, t1) => ccw([P(s0, t0), P(s1, t0), P(s1, t1), P(s0, t1)]) }; };
/** A box about c, its long way along `ang`. */
const rect = (c, w, d, ang) => { const u = [Math.cos(ang), Math.sin(ang)], v = [-u[1], u[0]]; return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, y]) => [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y]); };

/** The town's own direction: the Decumanus and what stands square to it (east-north-east). */
const R = [0.8615, 0.5078], A = [-0.5078, 0.8615], TOWN = Math.atan2(R[1], R[0]);
/** The theatre: the middle of its orchestra; x along the stage to the east, y towards the river. */
const TH = [254.5, 205], th = (x, y) => [TH[0] + R[0] * x + A[0] * y, TH[1] + R[1] * x + A[1] * y], OUT = 40.2, BAYS = 23;

// ================================================================== the ground each stands on
const G = {
  capitolium: [[-23.5, 55.2], [-37.1, 47.3], [-18.6, 15.9], [-5, 23.8]],
  // The forum's porticoes: what lies between the open square and the houses.
  forumNE: [[3.9, 14.4], [10.6, 18.5], [-15.3, 61.4], [-22, 57.3]], forumNW: [[-20.6, 16.3], [-41.6, 51.1], [-47.9, 47.4], [-26.9, 12.5]], forumSE: [[16.6, 3.9], [37.5, -33.6], [43.9, -29.8], [23, 7.7]],
  basilica: [[-34.2, -25.6], [-13, -61.5], [12.8, -46.3], [-8.4, -10.4]], west: [[-63.6, -42], [-35, -25], [-10.2, -67.2], [-38.8, -84.8]], curia: [[-20.8, -7], [-32, -13.6], [-42.2, 3.6], [-31, 10.2]], roma: [[33.5, -37.7], [17.7, -46.6], [29.8, -67.6], [45.6, -58.7]],
  theatre: [...Array.from({ length: BAYS + 1 }, (_, k) => { const f = Math.PI + (k / BAYS) * Math.PI; return th((OUT + 0.5) * Math.cos(f), (OUT + 0.5) * Math.sin(f)); }), th(OUT + 0.5, 11), th(-OUT - 0.5, 11)],
  guilds: [th(-41.5, 11), th(43, 11), th(43, 123), th(-41.5, 123)],
  neptune: [[326, 227.3], [386, 264.5], [354.1, 315.9], [291.5, 279.7]], neptuneShops: [[333.8, 217], [395.9, 253], [388, 265.6], [327.8, 228.1]],
  barracks: [[289.6, 284.6], [353.2, 322.5], [331.1, 359.1], [267.5, 321.3]],
  greatHorrea: [[78.3, 106.4], [94.6, 98.6], [143, 126.4], [140.9, 137.7], [105.6, 207.3], [64.4, 196.1], [34.8, 179.1]],
  epagathiana: [[-110.9, 6.6], [-86.8, 20.6], [-105.4, 52.1], [-129.7, 38]], epagathianaGate: [[-128, 18.7], [-120.6, 23.1], [-124.6, 29.3], [-131.8, 25.1]],
  hortensius: [[297, 157.5], [348, 106.5], [378.5, 84.5], [417, 115.5], [358.5, 180.5], [350, 190]],
  forumBaths: [[64, -21.5], [79, -13], [84, -4.5], [90, -7], [94, -12.5], [117, 1.2], [140.2, -38], [146, -55], [141, -66], [128, -83], [101, -77.5], [80, -69.5], [68, -60], [74, -44]],
  gardens: [[-350, -211], [-256.5, -219], [-264, -286], [-357, -273]],
  schola: [[-152.8, -177.5], [-139.4, -150.5], [-96.2, -174.2], [-69.4, -199.5], [-89.2, -220.4], [-113, -201.4], [-134.4, -194.2]],
  cybele: [[156, -221.5], [165.5, -218.8], [268, -165.8], [271, -159], [191, -139.5], [183.5, -150]],
  marina: [[-227.5, -340.5], [-183.2, -346], [-181, -358], [-174.5, -362], [-176, -371.5], [-187, -371.5], [-189.7, -385.6], [-233, -379]],
  hercules: [[-192.3, -29.9], [-188.8, -43.1], [-158.4, -35.3], [-161.9, -22.1]], tetrastyle: [[-164.2, -4.5], [-169.9, -8], [-161.4, -23.6], [-154.8, -19.5]], serapeum: [[-359, -75], [-392, -80], [-391.5, -96.5], [-358.5, -93]],
  mensores: [[-264.3, -29.2], [-271.6, -31.2], [-269.3, -47.4], [-261.4, -48]], republican: [[97.5, 75.5], [104.1, 79.5], [112.8, 65], [106.2, 61]], collegiate: [[-36.3, -87.8], [-52.7, -98.3], [-46.1, -108.4], [-29.8, -98]],
  gateRoma: rect([619, 366.5], 7, 18, TOWN), gateLaurentina: rect([275, -154.6], 6, 16, -0.37),
  fabri: [[-151.5, -162.9], [-143, -146.7], [-207.5, -130.8], [-211.4, -148.6]], fourTemples: [[171.9, 172.5], [177.4, 162.9], [206.3, 179.6], [200.8, 189.1]], monument: [[-249.2, -347.4], [-265.1, -341.9], [-274.4, -357.3], [-255.3, -362.4]], poplicola: [[-239.9, -407.2], [-240.5, -411.9], [-235.2, -413], [-234.6, -407.8]],
  ...GROUND,
};
export const GARDENS = G.gardens;
/** The ground none of the ordinary houses may stand on: each building's, as a multipolygon, closed and counter-clockwise. */
export const footprint = (k) => shut(ccw(G[k]));
export const footprints = () => Object.values(G).map((r) => [[shut(ccw(r))]]);

export function drawFamous(M, B, rooms) {
  const climb = []; // the outlines of what can be climbed: a temple's stairs and base, the theatre's seats
  const { q, side, flat, level, band, archHead, porch, front, roof, fan, tree, column } = B;
  const on = (r) => { const c = middle(r); M.at(...c); return c; };
  /** A solid on a ring: its sides, and its top. */
  const prism = (ring, h0, h1, mat, e, top = mat) => { const r = ccw(ring); r.forEach((a, i) => { const F = side(a, r[(i + 1) % r.length]); if (F.L > 0.05) flat(F, mat, 0, F.L, h0, h1, [e[0], 0, e[2], e[3] ?? 0]); }); if (top) fan(r, h1, top, [e[0], 2, e[2], 0]); };
  const ceiling = (ring, h, mat, e, dim = 0.3) => { const r = ccw(ring).toReversed(); for (let k = 1; k + 1 < r.length; k += 2) q(mat, [r[0], r[k], r[k + 1], r[Math.min(k + 2, r.length - 1)]].map((p) => [...p, h]), [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]], e, dim); };
  /** Steps down from the front F at height H, out from it. */
  const stairs = (F, s0, s1, H, run, e, mat = 'marble') => {
    const n = Math.max(2, Math.round(H / 0.22)), td = run / n;
    for (let k = 0; k < n; k++) { const top = H * (1 - k / n), low = H * (1 - (k + 1) / n); flat(F, mat, s0, s1, low, top, [e[0], 0, e[2], 0], k * td); if (k < n - 1) level(F, mat === 'ashlar' ? 'slabs' : mat, s0, s1, k * td, (k + 1) * td, low, [e[0], 2, e[2], 0]); }
    for (const [a, b] of [[s0 - 0.6, s0], [s1, s1 + 0.6]]) prism([F.P(a, 0), F.P(b, 0), F.P(b, run), F.P(a, run)], 0, Math.min(H, 1.1), mat, e);
  };

  /** A temple on its base. edge: the base's front, left to right as one looks out of it; D: how deep the base is; H: how high;
   * n: columns across, more: how many more on each side behind the corner ones; col: their height, r: how thick; cella: where its
   * walls begin; sure: of the base and walls, high: of columns and roof. */
  function temple({ edge: [a, b], D, H, run = H * 1.35, n = 4, more = 1, col = 6, r = 0.34, cella, in: cut = 0.6, mat = 'marble', wall = 'plaster-out', sure = RECORDED, high = LIKE, steps = true, stairIn = 0.9, seed = 128, seg = 9, stone = MARBLE }) {
    const F = side(a, b), W = F.L, P = (s, y) => F.P(s, -y), e = [seed, 0, sure, 0], eh = [seed, 0, high, 0], gap = (W - 1.8) / (n - 1), y0 = cella ?? 0.9 + gap * (more + 0.6), es = [seed, 0, high, stone];
    on([P(0, 0), P(W, 0), P(W, D), P(0, D)]);
    prism([P(0, 0), P(W, 0), P(W, D), P(0, D)], -0.4, H, mat, e, 'slabs');
    if (steps && H > 0.3) { stairs(F, stairIn, W - stairIn, H, run, e, mat); climb.push([[stairIn, -run], [W - stairIn, -run], [W - stairIn, 0], [W, 0], [W, D], [0, D], [0, 0], [stairIn, 0]].map(([s, y]) => P(s, y))); }
    const top = H + col, beam = Math.max(0.7, col * 0.16);
    for (let k = 0; k < n; k++) column(P(0.9 + gap * k, 0.9), H, col, r, es, seg);
    for (let k = 1; k <= more; k++) for (const s of [0.9, W - 0.9]) if (0.9 + gap * k < y0 - 0.4) column(P(s, 0.9 + gap * k), H, col, r, es, seg);
    const cell = [P(cut, y0), P(W - cut, y0), P(W - cut, D - cut), P(cut, D - cut)], C = cell.map((p, i) => side(p, cell[(i + 1) % 4]));
    band(C[0], wall, H, top, [{ s0: C[0].L / 2 - Math.min(1.7, W * 0.13), s1: C[0].L / 2 + Math.min(1.7, W * 0.13), h0: H, h1: H + col * 0.66, r: 0.7, fill: 'dark' }], [seed, 0, sure, 0]);
    for (const k of [1, 2, 3]) flat(C[k], wall, 0, C[k].L, H, top, [seed, 0, high, 0]);
    const beamRing = [P(0.35, 0.35), P(W - 0.35, 0.35), P(W - 0.35, D - 0.35), P(0.35, D - 0.35)];
    prism(beamRing, top, top + beam, mat, eh, null); ceiling(beamRing, top, 'plaster-in', [230, 1, high, 0]);
    roof(beamRing, { eave: top + beam, slope: 0.42, most: 99, free: [false, true, false, true], gable: mat === 'marble' ? 'marble' : wall, e: [seed, 2, high, 0], over: 0.5 });
    // The gable's upper edges, a hand's breadth out.
    const rise = ((W - 0.7) / 2) * 0.42;
    for (const [k, edge] of [[0, side(beamRing[0], beamRing[1])], [2, side(beamRing[2], beamRing[3])]]) { void k; const L = edge.L, h = top + beam; for (const [s0, s1, ha, hb] of [[0, L / 2, h, h + rise], [L / 2, L, h + rise, h]]) q(mat, [[...edge.P(s0, 0.3), ha - 0.28], [...edge.P(s1, 0.3), hb - 0.28], [...edge.P(s1, 0.3), hb + 0.06], [...edge.P(s0, 0.3), ha + 0.06]], [edge.n[0], edge.n[1], 0], [[0, 0], [L / 2, 0], [L / 2, 0.3], [0, 0.3]], eh); }
    return P;
  }
  /** A covered walk along a line a → b, open on its right: columns under a beam (cols: where, along it), the roof rising to the
   * wall behind it; doors: ways through that wall {s0, s1, h1}. */
  function walkway(a, b, depth, { h = 4.6, r = 0.26, gap = 3.2, rows = 1, mat = 'column', sure = LIKE, high = LIKE, slope = 0.3, wallH = 0, floorMat = 'slabs', seed = 60, ends = true, piers = false, wallMat = 'plaster-out', step = 0.12, stone = 0, cols, doors = [] } = {}) {
    const F = side(a, b), n = Math.max(1, Math.round(F.L / gap)), up = h + 0.5, back = up + depth * slope, e = [seed, 2, sure, 0], eh = [seed, 0, high, 0];
    M.at(...F.P(F.L / 2, -depth / 2));
    fan(ccw([F.P(0, 0.3), F.P(F.L, 0.3), F.P(F.L, -depth), F.P(0, -depth)]), step, floorMat, e); flat(F, 'marble', 0, F.L, 0, step, [seed, 0, sure, 0], 0.3);
    for (let j = 0; j < rows; j++) for (const s0 of cols ?? Array.from({ length: n + 1 }, (_, k) => (F.L * k) / n)) { const s = Math.min(F.L - 0.35, Math.max(0.35, s0)), p = F.P(s, -0.35 - (j * depth) / rows); if (piers) box(M, 'brick', T, p, step, 0.62, 0.62, h - step, F.ang, [seed, 0, sure, 120], 'top'); else column(p, step, h - step + (j * depth * slope) / rows, r, [seed, 0, sure, stone], 7); }
    flat(F, piers ? 'brick' : 'plaster-out', 0, F.L, h, up, [seed, 0, high, piers ? 120 : 0], -0.02);
    q(piers ? 'brick' : 'plaster-out', [[...F.P(0, -0.65), h], [...F.P(F.L, -0.65), h], [...F.P(F.L, -0.02), h], [...F.P(0, -0.02), h]].reverse(), [0, 0, -1], [[0, 0], [F.L, 0], [F.L, 0.6], [0, 0.6]], eh, 0.4);
    q('roof', [[...F.P(0, 0.45), up - 0.45 * slope], [...F.P(F.L, 0.45), up - 0.45 * slope], [...F.P(F.L, -depth), back], [...F.P(0, -depth), back]], [F.n[0] * slope, F.n[1] * slope, 1], [[0, 0], [F.L, 0], [F.L, depth], [0, depth]], [seed, 2, high, 0]);
    flat(F, 'wood', 0, F.L, up - 0.45 * slope - 0.14, up - 0.45 * slope, [seed, 2, high, 0], 0.44);
    // The wall behind it, seen between the columns, and its ends.
    if (wallH !== null) { const W = side(F.P(0, -depth), F.P(F.L, -depth)), in0 = M.buf(wallMat, T, 0).n; band(W, wallMat, step, back, doors.map((o) => ({ s0: o.s0, s1: o.s1, h0: step, h1: o.h1, r: 0.3, fill: 'pass', walk: 1 })), [57, 0, high, 0]); { const b = M.buf(wallMat, T, 0); if (b.n > in0) (b.dim ??= []).push([in0, b.n, 0.34]); } if (wallH > back) flat(W, 'plaster-out', 0, W.L, back, wallH, [seed, 0, high, 0]); const O = side(F.P(F.L, -depth - 0.3), F.P(0, -depth - 0.3)); band(O, 'brick', 0, Math.max(back, wallH), doors.map((o) => ({ s0: F.L - o.s1, s1: F.L - o.s0, h0: 0, h1: o.h1 })), [seed, 0, high, 100]); }
    if (ends) for (const s of [0, F.L]) { const [p, r2] = [F.P(s, -0.02), F.P(s, -depth)], sg = s ? 1 : -1, tri3 = [[...p, up], [...r2, up], [...r2, back]]; tri(M, 'plaster-out', T, tri3, [F.d[0] * sg, F.d[1] * sg, 0], [[0, 0], [depth, 0], [depth, back - up]], eh); }
    return back;
  }
  /** Columns round a yard, `depth` in from its walls, under a roof that leans on them. */
  function cloister(yard, depth, { h, back, gap, r, seed, stone, sure = RECORDED }) {
    const y = ccw(yard), o = shrink(y, depth), dir = (l, i) => unit(l[i], l[(i + 1) % l.length]);
    o.forEach((a, i) => {
      const b = o[(i + 1) % o.length], u = dir(o, i), k = y.findIndex((_, j) => { const w = dir(y, j); return u[0] * w[0] + u[1] * w[1] > 0.9999; }), F = side(a, b), n = Math.max(1, Math.round(F.L / gap));
      if (k < 0) return;
      M.at(...F.P(F.L / 2));
      for (let j = 0; j < n; j++) column(F.P((F.L * j) / n), 0.05, h - 0.05, r, [seed, 0, sure, stone], 7);
      for (const S of [F, side(b, a)]) flat(S, 'plaster-out', 0, S.L, h, h + 0.5, [57, 0, Math.max(sure, LIKE), 0], 0.2);
      q('roof', [[...a, h + 0.45], [...b, h + 0.45], [...y[(k + 1) % y.length], back], [...y[k], back]].reverse(), [0, 0, 1], [[0, 0], [9, 0], [9, 4], [0, 4]], [seed, 2, Math.max(sure, LIKE), 0]);
    });
  }
  /** Four walls (or more) under a roof, with arched windows high up: a tall hall. win: {w, h0, h1, gap, skip: edges without}. */
  function hall(ring, eave, { win, tone = 110, seed = 70, sure = RECORDED, high = LIKE, slope = 0.28, mat = 'brick', free, foot = -0.3, door } = {}) {
    const r = ccw(ring), e = [seed, 0, high, tone]; on(r);
    r.forEach((a, i) => {
      const F = side(a, r[(i + 1) % r.length]); if (F.L < 0.1) return;
      const l = [], w = win?.w ?? 2.4;
      if (win && !(win.skip ?? []).includes(i) && F.L > w + 1.6) for (let k = 0, m = Math.max(1, Math.floor(F.L / (win.gap ?? w * 1.9))); k < m; k++) { const c = (F.L * (k + 0.5)) / m; l.push({ s0: c - w / 2, s1: c + w / 2, h0: win.h0, h1: win.h1, r: 0.6, fill: 'dark' }); }
      flat(F, mat, 0, F.L, foot, 0, [seed, 0, sure, tone]); band(F, mat, 0, eave, l, e);
      for (const o of l) archHead(F, mat, o.s0, o.s1, o.h1 - w / 2, e, 0.01);
      if (door === i) porch(F, F.L / 2, 2.2, 3.4, e, 1.4);
      B.ledge(F, mat, 0, F.L, eave - 0.5, eave - 0.18, 0.2, e);
    });
    roof(r, { eave, slope, most: 6, free, gable: mat, tone, e: [seed, 2, high, 0], over: 0.4 });
  }
  /** A block of n storeys round a court. kinds: by edge 'main' | 'lane' | 'court' | '' (a plain wall). walk: arcades on the court.
   * gate: a way in, {i: through which edge, at: where along it (0 to 1), w, h, host}. */
  function block(ring, court, { n = 3, mat = 'brick', tone = 110, seed = 70, kinds = [], ground = GROUND_H, floors = FLOOR_H, base = RECORDED, high = LIKE, balcony = false, walk = 0, courtMat = 'sidewalk', sparse = false, slope = 0.32, most, eave: top, gate } = {}) {
    const r = ccw(ring), eave = top ?? ground + (n - 1) * floors + 0.3, look = { mat, tone: mat === 'brick' ? tone : 0, seed }; on(r);
    const way = gate && court ? throughBlock(r, ccw(court), gate, { walk, high, n, seed }) : null;
    r.forEach((a, i) => { const F = side(a, r[(i + 1) % r.length]), k = kinds[i] ?? 'lane', pass = way && gate.i === i ? [way.out] : undefined; if (F.L < 0.1 || k === 'none') return; if (!k) band(F, mat, 0, eave, pass ?? [], [seed, 0, high, look.tone]); else front(F, { n, ...look, sure: high, base, eave, ground, kind: k, balcony, sparse, pass }); });
    if (!court) { roof(r, { eave, slope, most: most ?? 5, e: [seed, 2, high, 0], gable: mat, tone }); return eave; }
    const C = ccw(court);
    C.forEach((a, i) => {
      const F = side(C[(i + 1) % C.length], a); if (F.L < 0.1) return;
      if (walk) arcade(F, { n: Math.min(n, 2), ground, floors, eave, storeys: n, mat, tone, seed, high, depth: walk, low: way?.i === i ? (k) => (k === way.k ? 'pass' : null) : null }); else front(F, { n, ...look, sure: high, base, eave, ground, kind: 'court', sparse, pass: way?.i === i ? [way.in] : undefined });
    });
    fan(C, 0.04, courtMat, [seed, 2, base, 0]);
    roof(r, { eave, slope, court: C, most: 99, e: [seed, 2, high, 0], gable: mat, tone });
    return eave;
  }
  /** The way from the edge gate.i of a block to its court: the passage between them, and the opening at each end. */
  function throughBlock(r, C, { i, at = 0.5, w = 2.8, h = 3.6, host }, { walk, high, seed }) {
    const F = side(r[i], r[(i + 1) % r.length]), into = [-F.n[0], -F.n[1]];
    // Which side of the court lies behind it, seen from the court; how far along that a line straight in comes out.
    const hit = (s) => { let best = null; C.forEach((a, j) => { const S = side(C[(j + 1) % C.length], a), p = F.P(s), den = into[0] * S.n[0] + into[1] * S.n[1]; if (den < 0.2) return; const t = ((S.a[0] - p[0]) * S.n[0] + (S.a[1] - p[1]) * S.n[1]) / den, q = [p[0] + into[0] * t, p[1] + into[1] * t], l = (q[0] - S.a[0]) * S.d[0] + (q[1] - S.a[1]) * S.d[1]; if (t > 0 && l > 0 && l < S.L && (!best || t < best.t)) best = { j, S, t, l }; }); return best; };
    let s = F.L * at, B0 = hit(s), k = -1, w2 = w, h2 = h, deep = 0.4;
    if (walk) { const m = Math.max(1, Math.round(B0.S.L / 4.2)), b = B0.S.L / m; k = Math.min(m - 1, Math.floor(B0.l / b)); w2 = b - 1; h2 = 4.86; deep = walk; const c = B0.S.P(b * (k + 0.5)); s = (c[0] - F.a[0]) * F.d[0] + (c[1] - F.a[1]) * F.d[1]; B0 = hit(s); }
    const S = B0.S, l0 = B0.l - w2 / 2, l1 = B0.l + w2 / 2, foot = (p) => { const x = (p[0] - F.a[0]) * F.d[0] + (p[1] - F.a[1]) * F.d[1]; return F.P(x, -0.6); }, ring = ccw([foot(S.P(l0)), foot(S.P(l1)), S.P(l1, -deep), S.P(l0, -deep)]);
    const near = (p, G) => Math.abs((p[0] - G.a[0]) * G.n[0] + (p[1] - G.a[1]) * G.n[1] + deep) < 0.02, open2 = ring.findIndex((p, j) => near(p, S) && near(ring[(j + 1) % 4], S));
    rooms.chamber(ring, { h: h2, wall: { mat: 'plaster-in', e: [160, 1, high, 0] }, floor: { mat: 'slabs', e: [seed, 2, high, 0] }, ceil: { kind: 'flat' }, open: [open2], doors: [{ p: F.P(s, -0.3), w, h1: h }], kind: 'way', host });
    return { out: { s0: s - w / 2, s1: s + w / 2, h0: 0, h1: h, r: 0.3, fill: 'pass', walk: 1 }, i: B0.j, k, in: { s0: l0, s1: l1, h0: 0, h1: h2, r: deep } };
  }
  /** A front of round arches on piers, one or two rows, windows above. low: what is in the arches of the ground floor (one for
   * all, or by bay). */
  function arcade(F, { n = 1, ground = GROUND_H, floors = FLOOR_H, eave, storeys = n, mat = 'brick', tone = 110, seed = 70, high = LIKE, depth = 1.2, bay = 4.2, pier = 1, bays, fill = 'dark', low }) {
    const m = bays ?? Math.max(1, Math.round(F.L / bay)), w = F.L / m, a = w - pier, e = [seed, 0, high, tone];
    for (let f = 0; f < storeys; f++) {
      const h0 = f ? ground + (f - 1) * floors : 0, h1 = f === storeys - 1 ? eave : ground + f * floors, l = [];
      const up = f < n, ww = up ? a : 1.1, sill = up ? h0 + (f ? 0.9 : 0) : h0 + 1, head = up ? Math.min(h1 - 0.35, h0 + (f ? 0 : 0.2) + (h1 - h0) * 0.92) : h0 + 2.5;
      for (let k = 0; k < m; k++) l.push({ s0: w * (k + 0.5) - ww / 2, s1: w * (k + 0.5) + ww / 2, h0: sill, h1: head, r: up ? depth : 0.3, fill: (!f && (typeof low === 'function' ? low(k) : low)) || fill, walk: !f });
      band(F, mat, h0, h1, l, e);
      if (up) for (const o of l) { const k = Math.min(ww / 2, o.h1 - o.h0 - 0.4); if (ww / 2 <= k + 0.01) archHead(F, mat, o.s0, o.s1, o.h1 - ww / 2, e, 0.01); }
      B.ledge(F, mat, 0, F.L, h1 - 0.22, h1, 0.14, e);
    }
  }

  // ================================================================== the forum
  // The Capitolium: a base of 34.4 by 16.8 m (measured), its walls 17 m high still; six columns before it, about 11 m high, white
  // marble all over; in all over 20 m high, by those who measured it. Its base about 4.2 m high, by its twenty-one steps.
  {
    const [nw, , sw, se] = [G.capitolium[0], G.capitolium[1], G.capitolium[2], G.capitolium[3]], u = unit(nw, se), back = G.capitolium[1], run = 6.4, D = 36.4 - run;
    temple({ edge: [add(sw, u, -run), add(se, u, -run)], D, H: 4.2, run, n: 6, more: 2, col: 11, r: 0.62, cella: 9.6, cut: 1, wall: 'marble', seed: 90, seg: 12 }); void back;
  }
  // The temple of Rome and Augustus, over against it: a base of 24.5 by 14 m, almost 4 m high, six columns, stairs at its two sides.
  {
    const [ne, nw, sw, se] = G.roma, u = unit(ne, se), w = unit(nw, ne), a = add(add(nw, w, 2), u, 0.4), b = add(add(ne, w, -2), u, 0.4);
    const P = temple({ edge: [b, a], D: 23.6, H: 3.9, n: 6, more: 1, col: 8.6, r: 0.48, cella: 6, cut: 0.9, wall: 'marble', steps: false, seed: 140, seg: 11 }), L = Math.hypot(a[0] - b[0], a[1] - b[1]); void sw;
    for (const [s, sg] of [[0, -1], [L, 1]]) for (let k = 0; k < 12; k++) prism([P(s, 1 + k * 0.45), P(s + sg * 1.9, 1 + k * 0.45), P(s + sg * 1.9, 1.45 + k * 0.45), P(s, 1.45 + k * 0.45)], 0, (3.9 * (k + 1)) / 12, 'marble', [140, 0, LIKE, 0]);
  }
  // Covered walks with granite columns on both sides of the square, three steps up.
  walkway(G.forumNE[3], G.forumNE[0], 7.2, { h: 6.4, r: 0.36, gap: 3.6, sure: RECORDED, floorMat: 'marble', step: 0.4, slope: 0.26, stone: GRANITE });
  walkway(G.forumNW[0], G.forumNW[1], 7, { h: 6.4, r: 0.36, gap: 3.6, sure: RECORDED, floorMat: 'marble', step: 0.4, slope: 0.26, stone: GRANITE });
  walkway(G.forumSE[0], G.forumSE[1], 7.2, { h: 6.4, r: 0.36, gap: 3.6, sure: RECORDED, floorMat: 'marble', step: 0.4, slope: 0.26, stone: GRANITE });
  // The basilica: a raised middle with windows over walks all round, arches on columns towards the forum. Its height is ours.
  {
    const [nw, sw, se, ne] = G.basilica, Q = four(sw, se, ne, nw), low = Q.part(0, 0, 1, 1), high = Q.part(0.27, 0.16, 0.73, 0.84), e = [30, 0, LIKE, 0]; on(low);
    low.forEach((a, i) => { const F = side(a, low[(i + 1) % 4]); if (i === 1 || i === 2) arcade(F, { n: 1, ground: 7.6, eave: 8.4, storeys: 1, mat: 'marble', tone: 0, seed: 30, bay: 4.4, pier: 0.9, depth: 1 }); else flat(F, 'plaster-out', 0, F.L, 0, 8.4, e); });
    roof(low, { eave: 8.4, slope: 0.24, court: high, most: 99, e: [30, 2, LIKE, 0], over: 0.4 });
    hall(high, 15.2, { win: { w: 2, h0: 11.6, h1: 14.2, gap: 4.2 }, mat: 'plaster-out', tone: 0, seed: 30, slope: 0.34, foot: 8 });
  }
  // The curia: a hall of 12 by 12 m, six granite columns before it, seven steps.
  {
    // Where the Round Temple's court was made some thirty years later: perhaps an open square with columns. Imagined.
    const r = ccw(G.west), seed = 62, e = [seed, 0, GUESS, 0]; on(r); fan(r, 0.04, 'slabs', [seed, 2, GUESS, 0]);
    r.forEach((a, i) => { const F = side(a, r[(i + 1) % 4]), door = Math.hypot(F.P(F.L / 2)[0] + 49, F.P(F.L / 2)[1] + 33) < 6; band(F, 'plaster-out', 0, 6, door ? [{ s0: F.L / 2 - 2, s1: F.L / 2 + 2, h0: 0, h1: 4.2 }] : [], e); flat(side(r[(i + 1) % 4], a), 'plaster-in', 0, F.L, 0, 6, [57, 1, GUESS, 0], 0.05); });
    cloister(shrink(r, 0.1), 4.4, { h: 4.6, back: 5.9, gap: 3.4, r: 0.28, seed, stone: TRAVERTINE, sure: GUESS });
  }
  { const [se, sw] = G.curia; temple({ edge: [add(sw, A, 2.2), add(se, A, 2.2)], D: 17.6, H: 1.5, run: 2.1, n: 6, more: 1, col: 7, r: 0.36, cella: 4.4, seed: 60, stone: GRANITE }); }

  // ================================================================== the baths of Neptune and the firemen's barracks
  {
    const Q = four(...G.neptune), seed = 80, tone = 120;
    block(G.neptuneShops, null, { n: 4, tone: 90, seed: 74, kinds: ['main', 'lane', '', 'lane'], balcony: true });
    block(Q.part(0, 0.02, 0.13, 1), null, { n: 2, tone, seed, kinds: ['', '', '', 'lane'] });
    // The exercise yard, marble columns on three sides; the halls in a row along its east, the cold one the highest.
    const yard = Q.part(0.13, 0.02, 0.56, 1); on(yard); fan(yard, 0.03, 'sand', [seed, 2, RECORDED, 0]);
    const o = { h: 5, r: 0.28, gap: 3.3, sure: RECORDED, floorMat: 'marble', seed, wallH: 6.6, stone: MARBLE };
    walkway(Q.P(0.2, 0.09), Q.P(0.2, 0.93), 4.2, o); walkway(Q.P(0.56, 0.09), Q.P(0.2, 0.09), 4.2, o); walkway(Q.P(0.2, 0.93), Q.P(0.56, 0.93), 4.2, o);
    for (const [s0, t0, s1, t1, h, w] of [[0.56, 0.02, 1, 0.2, 8.5, 1.8], [0.56, 0.2, 0.78, 0.44, 13.2, 3], [0.78, 0.2, 1, 0.44, 9.4, 2.4], [0.56, 0.44, 0.8, 0.62, 10.4, 2.4], [0.8, 0.44, 1, 0.72, 11.4, 2.8], [0.56, 0.62, 0.8, 0.82, 10.8, 2.6], [0.56, 0.82, 0.8, 1, 8.6, 2], [0.8, 0.72, 1, 1, 7.4, 1.8]]) hall(Q.part(s0, t0, s1, t1), h, { win: { w, h0: h * 0.45, h1: h * 0.86 }, seed, tone });
  }
  {
    // Three floors by the thickness of its walls; arches on piers round the court; at its west end the emperors' shrine.
    const Q = four(...G.barracks), court = Q.part(0.21, 0.24, 0.78, 0.76), w = Q.part(0.13, 0.36, 0.2, 0.64); void w;
    block(G.barracks, court, { n: 3, tone: 150, seed: 84, kinds: ['lane', 'lane', 'lane', 'lane'], walk: 1.4, gate: { i: 1, w: 3, h: 3.8, host: 'vigiles' } });
    const S = side(Q.P(0.215, 0.36), Q.P(0.215, 0.64)); M.at(...S.P(2)); for (const s of [2.4, S.L - 2.4]) column(S.P(s, -1.2), 0.3, 5, 0.32, [84, 0, RECORDED, MARBLE], 9);
    const c = Q.P(0.6, 0.5); box(M, 'marble', T, c, 0, 3, 2, 1.1, TOWN, [84, 0, LIKE, 0], 'top');
  }

  // ================================================================== warehouses
  {
    // The Great Warehouse: rooms on all sides, one upper floor added under Commodus; tufa columns round the yard, more rooms in it.
    const yard = shrink(ccw(G.greatHorrea), 17), seed = 88;
    block(G.greatHorrea, yard, { n: 2, tone: 170, seed, ground: 5.6, kinds: ccw(G.greatHorrea).map(() => 'court'), sparse: true, gate: { i: 6, w: 3, h: 3.6, host: 'horrea' } });
    const y = ccw(yard), c = [98.5, 143.2], ang = Math.atan2(129 - 165.3, 116.5 - 94.5), mid = rect(c, 42.5, 16.2, ang); block(mid, null, { n: 2, tone: 170, seed, ground: 5, floors: 3, kinds: ['court', 'court', 'court', 'court'], most: 9 });
    cloister(y, 4, { h: 4.4, back: 5.6, gap: 3.8, r: 0.32, seed, stone: TRAVERTINE });
  }
  {
    // Of Hortensius: one floor of rooms round a long yard, tufa columns before them.
    const ring = ccw(G.hortensius), yard = shrink(ring, 12.4), seed = 96;
    block(ring, yard, { n: 1, tone: 190, seed, eave: 5.6, kinds: ring.map(() => ''), courtMat: 'sidewalk', gate: { i: 5, at: 0.49, w: 3, h: 3.6, host: 'hortensius' } });
    cloister(yard, 4.2, { h: 4, back: 5.4, gap: 3.6, r: 0.3, seed, stone: TRAVERTINE });
  }

  // ================================================================== the Forum Baths
  {
    // (The halls are in places.mjs.) The yard to the south, with its walk on brick piers.
    const seed = 86, h = hull([[74, -44], [68, -60], [80, -69.5], [101, -77.5], [128, -83], [141, -66], [140.2, -38]]), g = shrink(h, 4.6), line = g.filter((p) => p[1] < -52).sort((a, b) => a[0] - b[0]);
    for (let k = 1; k < line.length; k++) walkway(line[k], line[k - 1], 4.4, { h: 4.6, gap: 3.8, piers: true, sure: RECORDED, seed, wallH: 6, ends: false });
  }

  // ================================================================== the Garden Houses
  {
    // Two rows of flats in the middle of a garden, four floors, 17.7 m high by the thickness of the walls; six basins of water.
    const seed = 98, g = ccw(G.gardens); on(g); fan(g, 0.02, 'garden', [seed, 2, RECORDED, 0]);
    const rows = [[[-336, -236.4], [-271.1, -246.1], [-268.3, -228.1], [-333.3, -218.3]], [[-339.9, -266.7], [-276.4, -277.6], [-273.3, -259.3], [-337.2, -248.7]]];
    for (const r of rows) {
      block(r, null, { n: 4, tone: 70, seed, ground: 4.7, floors: 3.4, eave: 15.2, slope: 0.28, kinds: ['lane', 'lane', 'lane', 'lane'], most: 9, balcony: false });
      const Q = four(...r); for (const [t, d] of [[-0.2, -1], [1.2, 1]]) for (const s of [0.2, 0.5, 0.8]) { const p = Q.P(s, t), k = rect(p, 3.55, 2.93, Math.atan2(r[1][1] - r[0][1], r[1][0] - r[0][0])); void d; if (r === rows[0] ? t > 1 : t < 0) { M.at(...p); prism(k, 0, 0.55, 'marble', [seed, 0, RECORDED, 0], null); fan(k, 0.45, 'water', [seed, 2, RECORDED, 0]); } }
    }
    const b = boxOf(g), inR = (p) => rows.every((r) => { const s = ccw(r); return s.some((a, i) => { const F = side(a, s[(i + 1) % 4]); return (p[0] - a[0]) * F.n[0] + (p[1] - a[1]) * F.n[1] > 2.4; }); });
    const inner = shrink(g, 2.5); for (let x = -b.L / 2 + 3; x < b.L / 2; x += 7) for (let y = -b.W / 2 + 3; y < b.W / 2; y += 7) { const p = [b.c[0] + b.u[0] * x + b.v[0] * y, b.c[1] + b.u[1] * x + b.v[1] * y]; if (inR(p) && inner.every((a, i) => { const F = side(a, inner[(i + 1) % inner.length]); return (p[0] - a[0]) * F.n[0] + (p[1] - a[1]) * F.n[1] < 0; }) && seedOf(p, 61) < 150) { M.at(...p); tree(p, seedOf(p, 62) < 70 ? 'cypress' : 'fruit', GUESS); } }
  }

  // ================================================================== the Hall of Trajan (a guild's), the field of Cybele, the square outside the Porta Marina
  {
    // A way in 12 m wide with four marble columns, a court of 36 by 19.5 m with a long pool, a hall with an apse.
    const [a, b] = [G.schola[0], G.schola[1]], d = [0.8955, -0.445], P = (x, y) => add(lerp(a, b, x / 30.1), d, y), w = unit(a, b), seed = 104; void w;
    const F = side(P(0, 0), P(30.1, 0)).n[0] * d[0] < 0 ? side(P(0, 0), P(30.1, 0)) : side(P(30.1, 0), P(0, 0));
    on([P(0, 0), P(30, 0), P(30, 50)]);
    block([P(0, 3), P(9, 3), P(9, 13), P(0, 13)], null, { n: 2, tone: 100, seed, kinds: ['lane', 'lane', 'lane', 'lane'] }); block([P(21.1, 3), P(30.1, 3), P(30.1, 13), P(21.1, 13)], null, { n: 2, tone: 100, seed, kinds: ['lane', 'lane', 'lane', 'lane'] });
    temple({ edge: F.a === P(0, 0) || F.d[0] * w[0] + F.d[1] * w[1] > 0 ? [P(9, 1), P(21.1, 1)] : [P(21.1, 1), P(9, 1)], D: 12, H: 0.3, steps: false, n: 4, more: 1, col: 7.2, r: 0.42, cella: 5, seed });
    const c = [P(5.3, 14), P(24.8, 14), P(24.8, 50), P(5.3, 50)]; fan(ccw(c), 0.03, 'slabs', [seed, 2, RECORDED, 0]);
    const cc = ccw([P(8, 17), P(22.1, 17), P(22.1, 47), P(8, 47)]); cc.forEach((p, i) => walkway(cc[(i + 1) % 4], p, 2.7, { h: 4.6, r: 0.28, gap: 3.1, sure: RECORDED, seed, ends: false, wallH: 6 }));
    M.at(...P(15, 30)); const pool = [P(12.8, 20), P(17.4, 20), P(17.4, 44), P(12.8, 44)]; prism(pool, 0, 0.45, 'marble', [seed, 0, RECORDED, 0], null); fan(ccw(pool), 0.35, 'water', [seed, 2, RECORDED, 0]);
    for (const [x0, x1] of [[0, 5.2], [24.9, 30.1]]) hall([P(x0, 13), P(x1, 13), P(x1, 50), P(x0, 50)], 6.4, { seed, tone: 100 });
    hall([P(3, 50), P(27, 50), P(27, 66), P(3, 66)], 10.5, { win: { w: 2.2, h0: 5.6, h1: 9, gap: 4.6 }, seed, tone: 100 }); hall([P(6, 66), P(24, 66), P(24, 82), P(6, 82)], 7, { win: { w: 1.6, h0: 3.6, h1: 5.6 }, seed, tone: 100 });
  }
  {
    // A field with three corners inside the town wall: a covered walk of 23 brick columns along the south, the temple at the west.
    const seed = 108, r = ccw(G.cybele); on(r); fan(hull(r), 0.02, 'garden', [seed, 2, LIKE, 0]);
    walkway([240.5, -180], [186.5, -206.2], 4.5, { h: 4.4, gap: 3.7, sure: RECORDED, seed, wallH: 6 }); walkway([262, -169.5], [241.5, -179.5], 4.5, { h: 4.4, gap: 3.7, sure: LIKE, seed, wallH: 6 });
    const [a, , , dd] = [[171.4, -206.3], [158.8, -216.1], [164.6, -223.4], [177.2, -213.6]]; temple({ edge: [dd, a], D: 16, H: 2.2, n: 4, more: 1, col: 5.2, r: 0.3, cella: 4.8, seed });
    { const s = rect([240, -159.5], 6, 6.6, -0.28); hall(s, 4.8, { seed, tone: 120, slope: 0.34, door: 0 }); }
    for (const [x, y] of [[196, -160], [205, -172], [214, -160], [222, -171], [193, -176], [232, -166], [203, -186]]) { M.at(x, y); tree([x, y], 'pine', GUESS); }
  }
  {
    const seed = 112, [a, b, , , , , c, d] = G.marina, Q = four(d, c, b, a), yard = Q.part(0.13, 0.15, 0.87, 0.85), all = Q.part(0, 0, 1, 1); on(all); fan(all, 0.04, 'slabs', [seed, 2, RECORDED, 0]);
    yard.forEach((p, i) => walkway(yard[(i + 1) % 4], p, 5.2, { h: 5, r: 0.3, gap: 3.4, sure: RECORDED, seed, ends: false, wallH: 7 }));
    hall([[-187.4, -358.6], [-186.2, -370.6], [-176.4, -371.4], [-174.8, -366], [-177.6, -360]], 9, { win: { w: 1.8, h0: 5, h1: 7.8 }, seed, tone: 110, slope: 0.34 });
    const m = Q.P(0.5, 0.5); M.at(...m); box(M, 'marble', T, m, 0, 4.4, 4.4, 1.4, -0.13, [seed, 0, LIKE, 0], 'top');
  }

  // ================================================================== smaller temples; tombs outside the gate
  temple({ edge: [[-165.6, -37.2], [-169.1, -24]].map((p) => add(p, [0.968, 0.25], 0)), D: 23.2, H: 2, run: 3.4, n: 6, more: 2, col: 7.4, r: 0.4, cella: 7.2, wall: 'plaster-out', mat: 'ashlar', seed: 116, stone: TRAVERTINE });
  temple({ edge: [[-162.8, -21.2], [-156.2, -17.1]], D: 15.2, H: 1.4, run: 2.2, n: 4, more: 1, col: 5, r: 0.3, wall: 'plaster-out', mat: 'ashlar', seed: 118, stone: TRAVERTINE });
  temple({ edge: [[-374.4, -90.3], [-374.9, -83.3]], D: 12.4, H: 1.2, run: 1.7, n: 4, more: 1, col: 5.2, r: 0.3, cella: 4.2, seed: 120 });
  { const c = [[-359.8, -76.5], [-373, -78], [-372, -94.6], [-360, -91.5]], r = ccw(c); on(r); fan(r, 0.04, 'mosaic', [120, 2, RECORDED, 0]); const i = shrink(r, 2.6); for (const k of [0, 1, 2, 3]) { const F = side(i[(k + 1) % 4], i[k]); if (F.d[1] ** 2 < 0.6) walkway(i[(k + 1) % 4], i[k], 2.4, { h: 3.8, r: 0.22, gap: 2.6, seed: 120, sure: RECORDED, ends: true, wallH: 5 }); } }
  temple({ edge: [[-269.5, -43.8], [-261.8, -45]], D: 14.4, H: 1.6, run: 2.6, n: 4, more: 1, col: 5.4, r: 0.32, seed: 122 });
  temple({ edge: [[104.8, 63.4], [111.4, 67.3]], D: 14.2, H: 1.4, run: 2, n: 4, more: 1, col: 5, r: 0.3, mat: 'ashlar', seed: 124, stone: TRAVERTINE });
  temple({ edge: [[-52.7, -98.3], [-46.1, -108.4]].map((p) => add(p, [0.842, 0.539], 2.6)), D: 16.4, H: 1.7, run: 2.5, n: 4, more: 1, col: 6, r: 0.36, seed: 126 });
  {
    // Four alike side by side on one base of 33.5 by 11.6 m, facing the Decumanus.
    const [nw, sw, se] = G.fourTemples, u = unit(sw, se), v = unit(sw, nw), seed = 130; on(G.fourTemples); prism(G.fourTemples, -0.3, 1.2, 'ashlar', [seed, 0, RECORDED, 0], 'slabs');
    for (let k = 0; k < 4; k++) { const a = add(add(sw, u, 0.5 + k * 8.2), v, 0.2), b = add(a, u, 7.2), F = side(a, b), P = (s, y) => F.P(s, -y), e = [seed, 0, LIKE, 0], c = [P(0.3, 3), P(6.9, 3), P(6.9, 10.2), P(0.3, 10.2)]; for (const s of [0.6, 2.6, 4.6, 6.6]) column(P(s, 0.5), 1.2, 4, 0.24, [seed, 0, LIKE, TRAVERTINE], 7); band(side(c[0], c[1]), 'plaster-out', 1.2, 5.2, [{ s0: 2.4, s1: 4.2, h0: 1.2, h1: 4, r: 0.5, fill: 'dark' }], [seed, 0, RECORDED, 0]); for (const i of [1, 2, 3]) flat(side(c[i], c[(i + 1) % 4]), 'plaster-out', 0, side(c[i], c[(i + 1) % 4]).L, 1.2, 5.2, e); const t = [P(0.1, 0.1), P(7.1, 0.1), P(7.1, 10.4), P(0.1, 10.4)]; prism(t, 5.2, 5.9, 'plaster-out', e, null); ceiling(t, 5.2, 'plaster-in', [230, 1, LIKE, 0]); roof(t, { eave: 5.9, slope: 0.42, most: 99, free: [false, true, false, true], gable: 'plaster-out', e: [seed, 2, LIKE, 0], over: 0.4 }); }
    stairs(side(add(sw, u, 13), add(sw, u, 20.5)), 0, 7.5, 1.2, 1.8, [seed, 0, LIKE, 0], 'ashlar');
  }
  {
    // The shipbuilders' temple: a court with columns off the Decumanus, the temple at its far end.
    const seed = 134, [se, ne, nw, sw] = G.fabri, Q = four(sw, se, ne, nw), c = Q.part(0.4, 0.14, 0.93, 0.86); on(c); fan(Q.part(0, 0, 1, 1), 0.04, 'slabs', [seed, 2, RECORDED, 0]);
    c.forEach((p, i) => { const F = side(c[(i + 1) % 4], p); if (F.L > 20) walkway(c[(i + 1) % 4], p, 2.6, { h: 5, r: 0.3, gap: 3.3, sure: RECORDED, seed, wallH: 6.6 }); });
    temple({ edge: [Q.P(0.36, 0.2), Q.P(0.36, 0.8)], D: 18.5, H: 1.8, run: 2.6, n: 4, more: 1, col: 6.4, r: 0.4, cella: 5.6, seed });
    hall([Q.P(0.935, 0), Q.P(1, 0), Q.P(1, 1), Q.P(0.935, 1)], 6.4, { seed, tone: 100 });
  }
  for (const [r, h, seed, mat] of [[G.poplicola, 4.6, 138, 'marble'], [G.monument, 3.6, 142, 'ashlar']]) { on(r); prism(r, -0.4, h, mat, [seed, 0, RECORDED, 0]); for (const [d, a, b] of [[-0.25, h, h + 0.35], [0.9, h + 0.35, h + 1.5], [1.7, h + 1.5, h + 2.3]]) prism(shrink(ccw(r), d), a, b, mat, [seed, 0, LIKE, 0]); }

  // ================================================================== those one can go into
  drawPlaces(M, B, rooms, { walkway, arcade, temple, prism, climb });

  // ================================================================== the gates
  // The Porta Romana: two square towers of tufa, 6 m wide (measured), one passage between them; the Laurentina like it. The
  // Porta Marina had been pulled down long before. How high they were nobody knows.
  for (const [c, ang, seed, w, d] of [[[619, 366.5], TOWN, 146, 5.4, 6], [[275, -154.6], -0.37, 148, 4.6, 5]]) {
    M.at(...c); const u = [Math.cos(ang), Math.sin(ang)], v = [-u[1], u[0]], e = [seed, 0, RECORDED, 0], g = [seed, 0, GUESS, 0], at = (x, y) => [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y];
    for (const s of [-1, 1]) { const t = ccw([at(-d / 2, s * w / 2), at(d / 2, s * w / 2), at(d / 2, s * (w / 2 + d)), at(-d / 2, s * (w / 2 + d))]); prism(t, -0.4, 3, 'ashlar', e, null); prism(t, 3, 9.4, 'ashlar', g); for (let i = 0; i < 4; i++) { const F = side(t[i], t[(i + 1) % 4]); for (let k = 0; k < 3; k++) box(M, 'ashlar', T, F.P(F.L * (k + 0.25) / 2.5, -0.25), 9.4, 1.1, 0.5, 0.9, F.ang, g, 'top'); } }
    const l = ccw([at(-1.6, -w / 2), at(1.6, -w / 2), at(1.6, w / 2), at(-1.6, w / 2)]);
    l.forEach((p, i) => { const F = side(p, l[(i + 1) % 4]); if (F.L < 4) return; band(F, 'ashlar', 0, 8, [{ s0: 0.5, s1: F.L - 0.5, h0: 0, h1: 5.6 }], g); archHead(F, 'ashlar', 0.5, F.L - 0.5, 5.6 - (F.L - 1) / 2, g, 0, 1.6); }); fan(l, 8, 'ashlar', [seed, 2, GUESS, 0]); ceiling(l, 5.6, 'ashlar', g);
  }
  return { climb };
}
