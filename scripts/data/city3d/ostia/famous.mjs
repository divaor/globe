// Ostia in 3D, step 2 (Phase 6, docs/pompeii-3d-plan.md): the famous buildings of about AD 200, each drawn from what excavators found
// and published: sizes in metres where one is recorded, else read off the mapped walls; heights mostly estimates by those who
// studied them. What each rests on is said beside it and on its card (texts.mjs). Used by build-plan.mjs.
import { box, lathe, tri } from '../mesh.mjs';
import { ringArea, segDist } from '../geom.mjs';
import { FLOOR_H, GRANITE, GROUND_H, GUESS, LIKE, MARBLE, RECORDED, TRAVERTINE, seedOf, shrink } from './houses.mjs';
import { boxOf, hull, middle, open, shut } from './plots.mjs';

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
};
export const GARDENS = G.gardens;
/** The ground none of the ordinary houses may stand on: each building's, as a multipolygon, closed and counter-clockwise. */
export const footprint = (k) => shut(ccw(G[k]));
export const footprints = () => Object.values(G).map((r) => [[shut(ccw(r))]]);

export function drawFamous(M, B) {
  const { q, side, flat, level, band, archHead, porch, front, roof, fan, tree, column } = B;
  const on = (r) => { const c = middle(r); M.at(...c); return c; };
  /** A solid on a ring: its sides, and its top. */
  const prism = (ring, h0, h1, mat, e, top = mat) => { const r = ccw(ring); r.forEach((a, i) => { const F = side(a, r[(i + 1) % r.length]); if (F.L > 0.05) flat(F, mat, 0, F.L, h0, h1, [e[0], 0, e[2], e[3] ?? 0]); }); if (top) fan(r, h1, top, [e[0], 2, e[2], 0]); };
  const ceiling = (ring, h, mat, e, dim = 0.3) => { const r = ccw(ring).toReversed(); for (let k = 1; k + 1 < r.length; k += 2) q(mat, [r[0], r[k], r[k + 1], r[Math.min(k + 2, r.length - 1)]].map((p) => [...p, h]), [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]], e, dim); };
  /** Steps down from the front F at height H, out from it. */
  const stairs = (F, s0, s1, H, run, e, mat = 'marble') => {
    const n = Math.max(2, Math.round(H / 0.22)), td = run / n;
    for (let k = 0; k < n; k++) { const top = H * (1 - k / n), low = H * (1 - (k + 1) / n); flat(F, mat, s0, s1, low, top, [e[0], 0, e[2], 0], k * td); if (k < n - 1) level(F, mat, s0, s1, k * td, (k + 1) * td, low, [e[0], 2, e[2], 0]); }
    for (const [a, b] of [[s0 - 0.6, s0], [s1, s1 + 0.6]]) prism([F.P(a, 0), F.P(b, 0), F.P(b, run), F.P(a, run)], 0, Math.min(H, 1.1), mat, e);
  };

  /** A temple on its base. edge: the base's front, left to right as one looks out of it; D: how deep the base is; H: how high;
   * n: columns across, more: how many more on each side behind the corner ones; col: their height, r: how thick; cella: where its
   * walls begin; sure: of the base and walls, high: of columns and roof. */
  function temple({ edge: [a, b], D, H, run = H * 1.35, n = 4, more = 1, col = 6, r = 0.34, cella, in: cut = 0.6, mat = 'marble', wall = 'plaster-out', sure = RECORDED, high = LIKE, steps = true, stairIn = 0.9, seed = 128, seg = 9, stone = MARBLE }) {
    const F = side(a, b), W = F.L, P = (s, y) => F.P(s, -y), e = [seed, 0, sure, 0], eh = [seed, 0, high, 0], gap = (W - 1.8) / (n - 1), y0 = cella ?? 0.9 + gap * (more + 0.6), es = [seed, 0, high, stone];
    on([P(0, 0), P(W, 0), P(W, D), P(0, D)]);
    prism([P(0, 0), P(W, 0), P(W, D), P(0, D)], -0.4, H, mat, e, 'slabs');
    if (steps && H > 0.3) stairs(F, stairIn, W - stairIn, H, run, e, mat);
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
  /** A covered walk along a line a → b, open on its right: columns under a beam, the roof rising to the wall behind it. */
  function walkway(a, b, depth, { h = 4.6, r = 0.26, gap = 3.2, rows = 1, mat = 'column', sure = LIKE, high = LIKE, slope = 0.3, wallH = 0, floorMat = 'slabs', seed = 60, ends = true, piers = false, wallMat = 'plaster-out', step = 0.12, stone = 0 } = {}) {
    const F = side(a, b), n = Math.max(1, Math.round(F.L / gap)), up = h + 0.5, back = up + depth * slope, e = [seed, 2, sure, 0], eh = [seed, 0, high, 0];
    M.at(...F.P(F.L / 2, -depth / 2));
    fan(ccw([F.P(0, 0.3), F.P(F.L, 0.3), F.P(F.L, -depth), F.P(0, -depth)]), step, floorMat, e); flat(F, 'marble', 0, F.L, 0, step, [seed, 0, sure, 0], 0.3);
    for (let j = 0; j < rows; j++) for (let k = 0; k <= n; k++) { const s = Math.min(F.L - 0.35, Math.max(0.35, (F.L * k) / n)), p = F.P(s, -0.35 - (j * depth) / rows); if (piers) box(M, 'brick', T, p, step, 0.62, 0.62, h - step, F.ang, [seed, 0, sure, 120], 'top'); else column(p, step, h - step + (j * depth * slope) / rows, r, [seed, 0, sure, stone], 7); }
    flat(F, piers ? 'brick' : 'plaster-out', 0, F.L, h, up, [seed, 0, high, piers ? 120 : 0], -0.02);
    q(piers ? 'brick' : 'plaster-out', [[...F.P(0, -0.65), h], [...F.P(F.L, -0.65), h], [...F.P(F.L, -0.02), h], [...F.P(0, -0.02), h]].reverse(), [0, 0, -1], [[0, 0], [F.L, 0], [F.L, 0.6], [0, 0.6]], eh, 0.4);
    q('roof', [[...F.P(0, 0.45), up - 0.45 * slope], [...F.P(F.L, 0.45), up - 0.45 * slope], [...F.P(F.L, -depth), back], [...F.P(0, -depth), back]], [F.n[0] * slope, F.n[1] * slope, 1], [[0, 0], [F.L, 0], [F.L, depth], [0, depth]], [seed, 2, high, 0]);
    flat(F, 'wood', 0, F.L, up - 0.45 * slope - 0.14, up - 0.45 * slope, [seed, 2, high, 0], 0.44);
    // The wall behind it, seen between the columns, and its ends.
    if (wallH !== null) { const W = side(F.P(0, -depth), F.P(F.L, -depth)); flat(W, wallMat, 0, W.L, step, back, [57, 0, high, 0], 0.02, 0.34); if (wallH > back) flat(W, 'plaster-out', 0, W.L, back, wallH, [seed, 0, high, 0], 0.02); const O = side(F.P(F.L, -depth), F.P(0, -depth)); flat(O, 'brick', 0, O.L, 0, Math.max(back, wallH), [seed, 0, high, 100]); }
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
  /** A block of n storeys round a court. kinds: by edge 'main' | 'lane' | 'court' | '' (a plain wall). walk: arcades on the court. */
  function block(ring, court, { n = 3, mat = 'brick', tone = 110, seed = 70, kinds = [], ground = GROUND_H, floors = FLOOR_H, base = RECORDED, high = LIKE, balcony = false, walk = 0, courtMat = 'sidewalk', sparse = false, slope = 0.32, most, eave: top } = {}) {
    const r = ccw(ring), eave = top ?? ground + (n - 1) * floors + 0.3, look = { mat, tone: mat === 'brick' ? tone : 0, seed }; on(r);
    r.forEach((a, i) => { const F = side(a, r[(i + 1) % r.length]), k = kinds[i] ?? 'lane'; if (F.L < 0.1 || k === 'none') return; if (!k) flat(F, mat, 0, F.L, 0, eave, [seed, 0, high, look.tone]); else front(F, { n, ...look, sure: high, base, eave, ground, kind: k, balcony, sparse }); });
    if (!court) { roof(r, { eave, slope, most: most ?? 5, e: [seed, 2, high, 0], gable: mat, tone }); return eave; }
    const C = ccw(court);
    C.forEach((a, i) => {
      const F = side(C[(i + 1) % C.length], a); if (F.L < 0.1) return;
      if (walk) arcade(F, { n: Math.min(n, 2), ground, floors, eave, storeys: n, mat, tone, seed, high, depth: walk }); else front(F, { n, ...look, sure: high, base, eave, ground, kind: 'court', sparse });
    });
    fan(C, 0.04, courtMat, [seed, 2, base, 0]);
    roof(r, { eave, slope, court: C, most: 99, e: [seed, 2, high, 0], gable: mat, tone });
    return eave;
  }
  /** A front of round arches on piers, one or two rows, windows above. */
  function arcade(F, { n = 1, ground = GROUND_H, floors = FLOOR_H, eave, storeys = n, mat = 'brick', tone = 110, seed = 70, high = LIKE, depth = 1.2, bay = 4.2, pier = 1, bays, fill = 'dark' }) {
    const m = bays ?? Math.max(1, Math.round(F.L / bay)), w = F.L / m, a = w - pier, e = [seed, 0, high, tone];
    for (let f = 0; f < storeys; f++) {
      const h0 = f ? ground + (f - 1) * floors : 0, h1 = f === storeys - 1 ? eave : ground + f * floors, l = [];
      const up = f < n, ww = up ? a : 1.1, sill = up ? h0 + (f ? 0.9 : 0) : h0 + 1, head = up ? Math.min(h1 - 0.35, h0 + (f ? 0 : 0.2) + (h1 - h0) * 0.92) : h0 + 2.5;
      for (let k = 0; k < m; k++) l.push({ s0: w * (k + 0.5) - ww / 2, s1: w * (k + 0.5) + ww / 2, h0: sill, h1: head, r: up ? depth : 0.3, fill });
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
  walkway(G.forumNE[3], G.forumNE[0], 7.2, { h: 6.4, r: 0.36, gap: 3.6, sure: RECORDED, floorMat: 'marble', step: 0.5, slope: 0.26, stone: GRANITE });
  walkway(G.forumNW[0], G.forumNW[1], 7, { h: 6.4, r: 0.36, gap: 3.6, sure: RECORDED, floorMat: 'marble', step: 0.5, slope: 0.26, stone: GRANITE });
  walkway(G.forumSE[0], G.forumSE[1], 7.2, { h: 6.4, r: 0.36, gap: 3.6, sure: RECORDED, floorMat: 'marble', step: 0.5, slope: 0.26, stone: GRANITE });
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

  // ================================================================== the theatre and the square behind it
  {
    const at = (r, k, h) => { const f = Math.PI + (k / BAYS) * Math.PI; return h === undefined ? th(r * Math.cos(f), r * Math.sin(f)) : [...th(r * Math.cos(f), r * Math.sin(f)), h]; }, seed = 70, tone = 130, e = [seed, 0, LIKE, tone], TOP = 16.2;
    M.group('theatre', ...TH, 0);
    for (let k = 0; k < BAYS; k++) {
      // Three rows, by what is left and what was built like it: arches with shops, arches, windows; pilasters of brick between.
      const F = side(at(OUT, k), at(OUT, k + 1)), w = F.L, o = (h0, h1, a) => [{ s0: w / 2 - a / 2, s1: w / 2 + a / 2, h0, h1, r: 1.6, fill: 'dark' }];
      band(F, 'brick', 0, 6.4, o(0, 5.4, 3.7), [seed, 0, RECORDED, tone]); archHead(F, 'brick', w / 2 - 1.85, w / 2 + 1.85, 5.4 - 1.85, e, 0.01);
      band(F, 'brick', 6.4, 11.8, o(7.3, 10.9, 3.2), e); archHead(F, 'brick', w / 2 - 1.6, w / 2 + 1.6, 10.9 - 1.6, e, 0.01);
      band(F, 'brick', 11.8, TOP, o(13.2, 14.9, 1.3).map((x) => ({ ...x, r: 0.5 })), e);
      for (const h of [6.4, 11.8, TOP]) B.ledge(F, 'brick', 0, w, h - 0.35, h, 0.28, [seed, 0, LIKE, 60]);
      box(M, 'brick', T, F.P(0, 0.05), 0, 0.8, 0.4, TOP - 0.3, F.ang, [seed, 0, LIKE, 70], 'top');
      // The seats: a walk half way up, stairs between the wedges, a covered walk along the top.
      let r = 13, h = 1.1;
      const wedge = k % 4 === 1, ring = (r0, r1, h0, h1, mat) => { const [a, b] = [at(r0, k), at(r0, k + 1)], S = side(b, a); flat(S, mat, 0, S.L, h0, h1, [seed, 0, LIKE, 0]); q(mat, [at(r0, k, h1), at(r0, k + 1, h1), at(r1, k + 1, h1), at(r1, k, h1)].reverse(), [0, 0, 1], [[0, 0], [2, 0], [2, 1], [0, 1]], [seed, 2, LIKE, 0]); };
      ring(11, 13, 0, 1.1, 'ashlar');
      for (let j = 0; j < 27; j++) { const walk = j === 13, r1 = r + (walk ? 1.5 : 0.76), h1 = h + (walk ? 0.95 : 0.42); ring(r, r1, h, h1, j < 3 ? 'marble' : 'ashlar'); r = r1; h = h1; }
      ring(r, OUT - 0.5, h, h + 0.5, 'slabs');
      if (wedge) { const c = at(12, k + 0.5), d = unit(TH, c), n = [-d[1], d[0]]; for (let j = 0; j < 54; j++) { const rr = 13 + (j * (r - 13)) / 54, hh = 1.1 + ((j + 1) * (h - 1.1)) / 54 + 0.06, p = add(TH, d, rr), s = 0.55; q('slabs', [add(p, n, -s), add(p, n, s), add(add(p, d, 0.42), n, s), add(add(p, d, 0.42), n, -s)].map((x) => [...x, hh]), [0, 0, 1], [[0, 0], [1, 0], [1, 0.4], [0, 0.4]], [seed, 2, LIKE, 0]); } }
      const inner = OUT - 4, hi = h + 0.5; column(at(inner, k + 0.5), hi, TOP - 1.2 - hi, 0.24, [seed, 0, GUESS, MARBLE], 6);
      { const S = side(at(inner, k + 1), at(inner, k)); flat(S, 'plaster-out', 0, S.L, TOP - 1.2, TOP - 0.7, [seed, 0, GUESS, 0]); const W = side(at(OUT - 0.5, k + 1), at(OUT - 0.5, k)); flat(W, 'plaster-in', 0, W.L, hi, TOP, [40, 1, GUESS, 0], 0, 0.35); }
      q('roof', [at(inner - 0.4, k, TOP - 0.8), at(inner - 0.4, k + 1, TOP - 0.8), at(OUT + 0.3, k + 1, TOP + 0.3), at(OUT + 0.3, k, TOP + 0.3)].reverse(), [0, 0, 1], [[0, 0], [5, 0], [5, 4], [0, 4]], [seed, 2, GUESS, 0]);
    }
    fan(ccw([...Array.from({ length: BAYS + 1 }, (_, k) => at(11.1, k)), th(11.1, 0.6), th(-11.1, 0.6)]), 0.08, 'marble', [seed, 2, RECORDED, 0]);
    // The ends of the seats, and the passages to the orchestra.
    for (const sg of [1, -1]) { const S = sg > 0 ? side(th(OUT, 0), th(11, 0)) : side(th(-11, 0), th(-OUT, 0)), X = (r) => (sg > 0 ? OUT - r : r - 11); let r = 13, h = 1.1; flat(S, 'brick', Math.min(X(11), X(13)), Math.max(X(11), X(13)), 0, 1.1, e); for (let j = 0; j < 27; j++) { const walk = j === 13, r1 = r + (walk ? 1.5 : 0.76), h1 = h + (walk ? 0.95 : 0.42); flat(S, 'brick', Math.min(X(r), X(r1)), Math.max(X(r), X(r1)), 0, h1, e); r = r1; h = h1; } flat(S, 'brick', Math.min(X(r), X(OUT)), Math.max(X(r), X(OUT)), 0, TOP, e); }
    // The stage, and the building behind it: two orders of columns on its front.
    prism([th(-20, 1.2), th(20, 1.2), th(20, 5), th(-20, 5)], 0, 1.3, 'marble', [seed, 0, LIKE, 0], 'wood');
    const S = [th(-24, 5), th(24, 5), th(24, 10.6), th(-24, 10.6)], Sf = side(S[0], S[1]), es = [90, 0, GUESS, 0];
    for (const i of [1, 2, 3]) flat(side(S[i], S[(i + 1) % 4]), 'brick', 0, side(S[i], S[(i + 1) % 4]).L, 0, 13.4, [seed, 0, LIKE, tone]);
    band(Sf, 'marble', 0, 13.4, [[-9, 2.2, 4.6], [0, 3, 5.4], [9, 2.2, 4.6]].map(([c, w, h1]) => ({ s0: 24 + c - w / 2, s1: 24 + c + w / 2, h0: 1.3, h1: 1.3 + h1, r: 1, fill: 'dark' })), es);
    for (const [h0, h, r] of [[1.3, 5.4, 0.3], [7.4, 4.4, 0.25]]) { for (let k = 0; k < 14; k++) if (h0 > 5 || Math.abs(-18.2 + 2.8 * k) > 0) column(Sf.P(24 - 18.2 + 2.8 * k + (k % 2 ? -0.5 : 0.5), 1), h0, h, r, [90, 0, GUESS, MARBLE], 7); prism([Sf.P(4.6, 1.5), Sf.P(4.6, 0), Sf.P(43.4, 0), Sf.P(43.4, 1.5)], h0 + h, h0 + h + 0.65, 'marble', es); }
    roof(S, { eave: 13.4, slope: 0.3, most: 9, e: [seed, 2, GUESS, 0], over: 0.4 });
  }
  {
    // The Square of the Guilds: rooms on three sides behind a double walk of plastered brick columns, a single one behind the stage,
    // in the middle a temple on a base of 25.5 by 11.3 m, 2.2 m high, among plants.
    const seed = 60, X0 = -41.5, X1 = 43, Y0 = 16.2, Y1 = 123, room = 4.4, D = 8.6, wall = 6.2;
    M.at(...th(0, 70)); fan([th(X0 + room + D, Y0), th(X1 - room - D, Y0), th(X1 - room - D, Y1 - room - D), th(X0 + room + D, Y1 - room - D)], 0.03, 'garden', [seed, 2, LIKE, 0]);
    const o = { h: 5, r: 0.3, gap: 3.4, rows: 2, sure: RECORDED, floorMat: 'slabs', slope: 0.2, wallH: null, ends: false, step: 0.25, seed };
    const i0 = X0 + room + D, i1 = X1 - room - D, j1 = Y1 - room - D;
    walkway(th(i0, j1), th(i0, Y0), D, o); walkway(th(i1, Y0), th(i1, j1), D, o); walkway(th(i1 + D, j1), th(i0 - D, j1), D, o);
    walkway(th(i1 + D + room, Y0), th(i0 - D - room, Y0), Y0 - 11.4, { ...o, rows: 1, h: 5.6, r: 0.32, gap: 3.4, wallH: 7, ends: true, stone: MARBLE });
    // (The rooms: open to the walk, a plain wall to the street.)
    for (const r of [[X0, Y0 - 4.8, X0 + room, Y1], [X1 - room, Y0 - 4.8, X1, Y1], [X0 + room, Y1 - room, X1 - room, Y1]]) {
      const c = [th(r[0], r[1]), th(r[2], r[1]), th(r[2], r[3]), th(r[0], r[3])]; on(c);
      c.forEach((a, i) => { const F = side(a, c[(i + 1) % 4]), inner = (r[0] === X0 && i === 1) || (r[0] === X1 - room && i === 3) || (r[0] === X0 + room && i === 0), m = Math.round(F.L / 4.6), w = F.L / m; band(F, 'brick', 0, wall + 1.2, inner ? Array.from({ length: m }, (_, k) => ({ s0: w * k + 0.35, s1: w * (k + 1) - 0.35, h0: 0.25, h1: 4.2, r: 0.8, fill: k % 5 === 2 ? 'boards' : 'dark' })) : [], [seed, 0, LIKE, 120]); });
      roof(c, { eave: wall + 1.2, slope: 0.3, e: [seed, 2, LIKE, 0], over: 0.3 });
    }
    const u = unit([227, 239.5], [216.5, 257]), w = [u[1], -u[0]], f = add([231.8, 242.7], u, -3.4);
    temple({ edge: [add(f, w, -5.65), add(f, w, 5.65)], D: 25.5, H: 2.2, n: 4, more: 1, col: 7.2, r: 0.4, cella: 6.6, seed: 150 });
    for (let k = 0; k < 9; k++) for (const x of [i0 + 5, i1 - 5]) { const p = th(x + (k % 2 ? 1.2 : -1.2), Y0 + 9 + k * 9.4); M.at(...p); if (k % 3 === 1) { box(M, 'marble', T, p, 0, 0.8, 0.8, 1.3, TOWN, [20, 0, LIKE, 0], 'top'); lathe(M, 'marble', T, p, 1.3, [[0.24, 0], [0.2, 0.9], [0.3, 1.3], [0.1, 1.5], [0.13, 1.7], [0.01, 1.85]], 6, [20, 2, GUESS, 0]); } else tree(p, k % 2 ? 'fruit' : 'cypress', GUESS); }
  }

  // ================================================================== the baths of Neptune and the firemen's barracks
  {
    const Q = four(...G.neptune), seed = 80, tone = 120;
    block(G.neptuneShops, null, { n: 4, tone: 90, seed: 74, kinds: ['main', 'lane', '', 'lane'], balcony: true });
    block(Q.part(0, 0.02, 0.13, 1), null, { n: 2, tone, seed, kinds: ['', '', '', 'lane'] });
    // The exercise yard, marble columns on three sides; the halls in a row along its east, the cold one the highest.
    const yard = Q.part(0.13, 0.02, 0.56, 1); on(yard); fan(yard, 0.03, 'sand', [seed, 2, RECORDED, 0]);
    const o = { h: 5, r: 0.28, gap: 3.3, sure: RECORDED, floorMat: 'marble', seed, wallH: 6.6, stone: MARBLE };
    walkway(Q.P(0.2, 0.93), Q.P(0.2, 0.09), 4.2, o); walkway(Q.P(0.2, 0.09), Q.P(0.56, 0.09), 4.2, o); walkway(Q.P(0.56, 0.93), Q.P(0.2, 0.93), 4.2, o);
    for (const [s0, t0, s1, t1, h, w] of [[0.56, 0.02, 1, 0.2, 8.5, 1.8], [0.56, 0.2, 0.78, 0.44, 13.2, 3], [0.78, 0.2, 1, 0.44, 9.4, 2.4], [0.56, 0.44, 0.8, 0.62, 10.4, 2.4], [0.8, 0.44, 1, 0.72, 11.4, 2.8], [0.56, 0.62, 0.8, 0.82, 10.8, 2.6], [0.56, 0.82, 0.8, 1, 8.6, 2], [0.8, 0.72, 1, 1, 7.4, 1.8]]) hall(Q.part(s0, t0, s1, t1), h, { win: { w, h0: h * 0.45, h1: h * 0.86 }, seed, tone });
  }
  {
    // Three floors by the thickness of its walls; arches on piers round the court; at its west end the emperors' shrine.
    const Q = four(...G.barracks), court = Q.part(0.21, 0.24, 0.78, 0.76), w = Q.part(0.13, 0.36, 0.2, 0.64); void w;
    block(G.barracks, court, { n: 3, tone: 150, seed: 84, kinds: ['lane', 'lane', 'lane', 'lane'], walk: 1.4 });
    const S = side(Q.P(0.215, 0.36), Q.P(0.215, 0.64)); M.at(...S.P(2)); for (const s of [2.4, S.L - 2.4]) column(S.P(s, -1.2), 0.3, 5, 0.32, [84, 0, RECORDED, MARBLE], 9);
    const c = Q.P(0.6, 0.5); box(M, 'marble', T, c, 0, 3, 2, 1.1, TOWN, [84, 0, LIKE, 0], 'top');
  }

  // ================================================================== warehouses
  {
    // The Great Warehouse: rooms on all sides, one upper floor added under Commodus; tufa columns round the yard, more rooms in it.
    const yard = shrink(ccw(G.greatHorrea), 17), seed = 88;
    block(G.greatHorrea, yard, { n: 2, tone: 170, seed, ground: 5.6, kinds: ccw(G.greatHorrea).map(() => 'court'), sparse: true });
    const y = ccw(yard), c = [98.5, 143.2], ang = Math.atan2(129 - 165.3, 116.5 - 94.5), mid = rect(c, 42.5, 16.2, ang); block(mid, null, { n: 2, tone: 170, seed, ground: 5, floors: 3, kinds: ['court', 'court', 'court', 'court'], most: 9 });
    cloister(y, 4, { h: 4.4, back: 5.6, gap: 3.8, r: 0.32, seed, stone: TRAVERTINE });
  }
  {
    // Of Epagathus and Epaphroditus: a square court with arches in two rows, the finest brick doorway in the town on its street.
    const court = [[-102.5, 29.6], [-108.8, 40], [-118, 34.5], [-111.7, 24.1]], seed = 92;
    block(G.epagathiana, court, { n: 3, tone: 60, seed, kinds: ['main', 'lane', 'lane', 'lane'], walk: 1.6 });
    const r = ccw(G.epagathianaGate), door = (v) => r.map((_, i) => (i === k ? v : '')); let k = 0, far = Infinity;
    for (const [i, a] of r.entries()) { const m = lerp(a, r[(i + 1) % 4], 0.5), d = segDist(m, [-171.7, 80.2], [-132.8, 17.3]).d; if (d < far) { far = d; k = i; } }
    block(r, null, { n: 1, tone: 60, seed, ground: 6.2, eave: 6.6, kinds: door('none') });
    const F = side(r[k], r[(k + 1) % 4]), e = [seed, 0, RECORDED, 40], c = F.L / 2; M.at(...F.P(c));
    band(F, 'brick', 0, 3.6, [{ s0: c - 1.3, s1: c + 1.3, h0: 0, h1: 3.6, r: 0.5, fill: 'dark' }], e, 0, F.L); band(F, 'brick', 3.6, 6.6, [], e); for (const s of [c - 1.9, c + 1.9]) column(F.P(s, 0.42), 0, 4.2, 0.28, [seed, 0, RECORDED, TRAVERTINE], 9);
    B.ledge(F, 'brick', c - 2.5, c + 2.5, 4.2, 4.8, 0.8, e); tri(M, 'brick', T, [[...F.P(c - 2.5, 0.8), 4.8], [...F.P(c + 2.5, 0.8), 4.8], [...F.P(c, 0.8), 6]], [F.n[0], F.n[1], 0], [[0, 0], [5, 0], [2.5, 1.2]], e);
    for (const [a, b, h0, h1] of [[c - 2.6, c, 4.8, 6.02], [c, c + 2.6, 6.02, 4.8]]) q('roof', [[...F.P(a, 0), h0], [...F.P(b, 0), h1], [...F.P(b, 0.95), h1], [...F.P(a, 0.95), h0]].reverse(), [0, 0, 1], [[0, 0], [2.6, 0], [2.6, 1], [0, 1]], [seed, 2, RECORDED, 0]);
  }
  {
    // Of Hortensius: one floor of rooms round a long yard, tufa columns before them.
    const ring = ccw(G.hortensius), yard = shrink(ring, 12.4), seed = 96;
    block(ring, yard, { n: 1, tone: 190, seed, eave: 5.6, kinds: ring.map(() => ''), courtMat: 'sidewalk' });
    cloister(yard, 4.2, { h: 4, back: 5.4, gap: 3.6, r: 0.3, seed, stone: TRAVERTINE });
  }

  // ================================================================== the Forum Baths
  {
    // The cold hall 15 to 17 m high and vaulted; along the south, to catch the sun, an octagon, an oval room for sweating and the
    // warm ones, with windows as big as walls; their heights are estimates, and those of the smaller rooms ours.
    const seed = 86, tone = 120, yard = [[74, -44], [68, -60], [80, -69.5], [101, -77.5], [128, -83], [141, -66], [140.2, -38]]; on(yard); fan(hull(yard), 0.02, 'sand', [seed, 2, LIKE, 0]);
    hall(rect([97.5, -20.5], 25, 13, TOWN), 14.6, { win: { w: 5, h0: 7.4, h1: 13.2, gap: 8 }, seed, tone, slope: 0.3 });
    hall([[64.7, -21.3], [80.8, -12.4], [90, -28], [73.9, -42.5]], 7.6, { win: { w: 1.8, h0: 3.6, h1: 6.2, gap: 5 }, seed, tone });
    hall([[104, -16.5], [117, 0.8], [130, -19.5], [116, -28.5]], 8.4, { win: { w: 2, h0: 4, h1: 7, gap: 5 }, seed, tone });
    { const c = [83.8, -11.6]; hall(Array.from({ length: 12 }, (_, k) => [c[0] + 6.4 * Math.cos((k * Math.PI) / 6), c[1] + 6.4 * Math.sin((k * Math.PI) / 6)]), 8.6, { seed, tone, slope: 0.5 }); }
    const big = (h) => ({ w: 3.2, h0: 2, h1: h - 1.4, gap: 4.6 });
    hall(Array.from({ length: 8 }, (_, k) => [87.2 + 7.6 * Math.cos(TOWN + ((k + 0.5) * Math.PI) / 4), -42.6 + 7.6 * Math.sin(TOWN + ((k + 0.5) * Math.PI) / 4)]), 11, { win: big(10), seed, tone, slope: 0.42 });
    hall(Array.from({ length: 14 }, (_, k) => { const f = (k / 14) * Math.PI * 2, x = 8.6 * Math.cos(f), y = 6.6 * Math.sin(f); return [100 + R[0] * x + A[0] * y, -36.6 + R[1] * x + A[1] * y]; }), 9.4, { seed, tone, slope: 0.42 });
    hall(rect([112.4, -35.4], 13.6, 14, TOWN), 10.6, { win: big(10.6), seed, tone, slope: 0.34 });
    hall(rect([127, -33.4], 15.5, 21, TOWN), 12.6, { win: big(12.6), seed, tone, slope: 0.34 });
    hall(Array.from({ length: 10 }, (_, k) => [131.4 + 6.4 * Math.cos((k * Math.PI) / 5), -44 + 6.4 * Math.sin((k * Math.PI) / 5)]), 10.4, { win: { w: 2.4, h0: 2, h1: 8.4, gap: 3.6 }, seed, tone, slope: 0.42 });
    const o = { h: 4.6, gap: 3.8, piers: true, sure: RECORDED, seed, wallH: 6, ends: false }, g = shrink(hull(yard), 4.6), h = hull(yard);
    void h; const line = g.filter((p) => p[1] < -52).sort((a, b) => a[0] - b[0]); for (let k = 1; k < line.length; k++) walkway(line[k], line[k - 1], 4.4, o);
    // The public lavatory by the way in, twenty seats: a low room.
    hall([[52, -36], [62, -30], [66, -37], [56, -43]].map((p) => add(p, R, 0)), 5, { seed, tone: 100, slope: 0.3 });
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

  // ================================================================== the gates
  // The Porta Romana: two square towers of tufa, 6 m wide (measured), one passage between them; the Laurentina like it. The
  // Porta Marina had been pulled down long before. How high they were nobody knows.
  for (const [c, ang, seed, w, d] of [[[619, 366.5], TOWN, 146, 5.4, 6], [[275, -154.6], -0.37, 148, 4.6, 5]]) {
    M.at(...c); const u = [Math.cos(ang), Math.sin(ang)], v = [-u[1], u[0]], e = [seed, 0, RECORDED, 0], g = [seed, 0, GUESS, 0], at = (x, y) => [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y];
    for (const s of [-1, 1]) { const t = ccw([at(-d / 2, s * w / 2), at(d / 2, s * w / 2), at(d / 2, s * (w / 2 + d)), at(-d / 2, s * (w / 2 + d))]); prism(t, -0.4, 3, 'ashlar', e, null); prism(t, 3, 9.4, 'ashlar', g); for (let i = 0; i < 4; i++) { const F = side(t[i], t[(i + 1) % 4]); for (let k = 0; k < 3; k++) box(M, 'ashlar', T, F.P(F.L * (k + 0.25) / 2.5, -0.25), 9.4, 1.1, 0.5, 0.9, F.ang, g, 'top'); } }
    const l = ccw([at(-1.6, -w / 2), at(1.6, -w / 2), at(1.6, w / 2), at(-1.6, w / 2)]);
    l.forEach((p, i) => { const F = side(p, l[(i + 1) % 4]); if (F.L < 4) return; band(F, 'ashlar', 0, 8, [{ s0: 0.5, s1: F.L - 0.5, h0: 0, h1: 5.6 }], g); archHead(F, 'ashlar', 0.5, F.L - 0.5, 5.6 - (F.L - 1) / 2, g, 0, 1.6); }); fan(l, 8, 'ashlar', [seed, 2, GUESS, 0]); ceiling(l, 5.6, 'ashlar', g);
  }
}
