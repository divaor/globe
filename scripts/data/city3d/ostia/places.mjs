// Ostia in 3D, step 3 (Phase 6, docs/pompeii-3d-plan.md): the places to go into, about AD 200: the bar on the Via di Diana, the House
// of Diana, the Warehouse of Epagathus and Epaphroditus, the Mithraeum of the Seven Spheres, the Forum Baths, the theatre and the
// offices of the Square of the Guilds. Their plans follow what the excavators published and what ostia-antica.org says of each
// room; where no measure is given the sizes are ours, and heights are estimates. A building is drawn twice over: its outside into
// the town's own file, its rooms into theirs (rooms.mjs); a door or a window is written down once, by its place in the plan, and
// opens both. Used by famous.mjs, build-plan.mjs.
import { box, floor, lathe, quad, tri, triangles } from '../mesh.mjs';
import { diff, hash, inRing, ringArea } from '../geom.mjs';
import { FLOOR_H, GRANITE, GROUND_H, GUESS, LIKE, MARBLE, RECORDED, TRAVERTINE, shrink } from './houses.mjs';
import { LEVEL } from './rooms.mjs';
import { hull, open, shut } from './plots.mjs';
import { MOSAICS, arches, figures, meander, picture, plain } from './mosaics.mjs';
import { DIANA_DARK, DIANA_ROWS, drawUpstairs } from './upstairs.mjs';

const T = 'then';
export const ccw = (r) => (ringArea(shut(r)) > 0 ? open(r) : open(r).toReversed());
/** A frame of its own for a building: metres along u and to the left of it, from o. */
export function frame(o, u) { const v = [-u[1], u[0]], P = (x, y) => [o[0] + u[0] * x + v[0] * y, o[1] + u[1] * x + v[1] * y]; return Object.assign(P, { u, v, ang: Math.atan2(u[1], u[0]), box: (x0, y0, x1, y1) => [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)] }); }
/** An outline without hollows, moved out by d metres, or by d[i] on the side i. */
export function grow(ring, d) {
  const n = ring.length, S = ring.map((a, i) => { const b = ring[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], t = Array.isArray(d) ? d[i] : d; return { u, p: [a[0] + u[1] * t, a[1] - u[0] * t] }; });
  return S.map((s, i) => { const r = S[(i + n - 1) % n], c = r.u[0] * s.u[1] - r.u[1] * s.u[0]; if (Math.abs(c) < 1e-3) return s.p; const t = ((s.p[0] - r.p[0]) * s.u[1] - (s.p[1] - r.p[1]) * s.u[0]) / c; return [r.p[0] + r.u[0] * t, r.p[1] + r.u[1] * t]; });
}
const unit = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };

// ================================================================== where they stand
const TOWN_U = [0.8615, 0.5078];
const BAR = frame([8.38 + 0.5319 * 17, 61.51 - 0.8468 * 17], [0.8468, 0.5319]), DIANA = frame([31.86, 79.25], [0.8661, 0.4998]), EPAG = frame([-110.25, 32.05], [0.8647, 0.5023]), MITH = frame([182.78, 181.93], [0.8657, 0.5006]), BATHS = frame([97.5, -20.5], TOWN_U), VOLTE = frame([-220.29, -229.43], [0.9055, -0.4244].map((v) => v / Math.hypot(0.9055, 0.4244)));
/** The theatre: the middle of its orchestra; x along the stage to the east, y towards the river. */
const TH = [254.5, 205], th = frame(TH, TOWN_U), OUT = 40.2, BAYS = 23;
export const GROUND = {
  bar: BAR.box(0, 0, 15, 14.4), diana: DIANA.box(0, 0, 29.6, 20), mithras: MITH.box(0, 0, 5.31, 11.81), volte: VOLTE.box(0, 0, 11.47, 19.02),
  fountainE: [[285.66, 178.9], [290.66, 186.25], [291.92, 185.41], [286.92, 178.05]], fountainW: [[247.03, 153.06], [240.79, 149.27], [239.79, 151.92], [240.23, 154.23], [241.34, 155.61], [242.73, 155.61], [244.59, 155.04]],
  lavatory: [[52, -36], [62, -30], [66, -37], [56, -43]],
};
/** Ground left open before them, down to the street: the paved place round the theatre (travertine was found there), the place
 * before the Four Temples; the rest are ways in as we think they ran. */
export const OPEN = [
  [[213.2, 193.4], [208.5, 190.5], [213.5, 182.5], [226, 165.5], [238, 148], [268, 161], [292, 176], [315, 191], [304, 210.5], [290.5, 234], [287, 232]],
  [[177.4, 162.9], [206.3, 179.6], [210.3, 172.7], [181.4, 156]], [[194, 163.3], [197.5, 165.3], [215.2, 134.7], [211.7, 132.7]],
  [[53.4, -28.4], [55, -27.4], [58, -32.4], [56.4, -33.4]], [[74, -10.5], [76, -14], [79.5, -13.2], [80.5, -9.5], [78, -7.5]],
  [[-233, -245.6], [-233, -249.1], [-262, -246], [-262, -242.5]], [[314.6, 186.8], [317.8, 188.7], [325.6, 175.2], [322.4, 173.3]], [[230, -141], [234, -142.5], [231, -153], [227, -152]],
  [[352.6, 322.2], [356.8, 324.6], [341.6, 349.8], [337.4, 347.4]],
  // The sacred ground before the Temple of Hercules, which lies at its west end, and a way to it from the street.
  [[-158.4, -35.3], [-161.9, -22.1], [-154.8, -19.5], [-147.5, -30], [-150.5, -36], [-152.5, -51.5], [-156.5, -51.5]],
  // Round the House of the Painted Vaults, which stood alone: paved with basalt up to its walls.
  VOLTE.box(-6.3, -3.4, 13.2, 23.6),
  // Where a street ends at the so-called Imperial Palace: a small square before its shops.
  [[-523, -10], [-521.72, -13.8], [-520.6, -17.1], [-514.6, -15], [-516.9, -7.9]],
];

/** X: what famous.mjs lends: walkway, arcade, temple, prism; climb: the outlines of what can be climbed. */
export function drawPlaces(M, B, R, X) {
  const { q, side, flat, level, hole, archHead, front, roof, fan, column, band } = B, { chamber, inWall, put, block, shelf, I } = R, IB = R.B;
  const at = (p, k) => hash(p[0], p[1], k), seedAt = R.seedAt;
  /** A door between two rooms or to the outside, or a window: in the middle of the wall's thickness, leading along `dir`. */
  const door = (p, dir, w, h1, o = {}) => ({ p, dir, w, h1, h0: 0, ...o });
  /** The openings of an outer face, as houses.mjs draws them. */
  const holes = (F, doors, reach = 1) => inWall(F, doors, reach).map((o) => ({ ...o, fill: o.shut ? 'boards' : o.open ? 'pass' : 'room', walk: 1 }));
  /** An outer wall with any openings, one over the other too. */
  function face(F, mat, h0, h1, list, e) {
    const cuts = [...new Set([0, F.L, ...list.flatMap((o) => [o.s0, o.s1])])].sort((a, b) => a - b), runs = [];
    for (let k = 1; k < cuts.length; k++) {
      const m = (cuts[k - 1] + cuts[k]) / 2, over = list.filter((o) => m > o.s0 && m < o.s1).sort((a, b) => a.h0 - b.h0), key = over.map((o) => list.indexOf(o)).join();
      if (cuts[k] - cuts[k - 1] < 0.004) continue;
      if (runs.at(-1)?.key === key) runs.at(-1).s1 = cuts[k]; else runs.push({ key, over, s0: cuts[k - 1], s1: cuts[k] });
    }
    for (const r of runs) { let h = h0; for (const o of r.over) { flat(F, mat, r.s0, r.s1, h, o.h0, e); h = o.h1; } flat(F, mat, r.s0, r.s1, h, h1, e); }
    for (const o of list) { if (o.r > 0.02) hole(F, mat, o, e); if (o.arch) archHead(F, mat, o.s0, o.s1, o.h1 - (o.s1 - o.s0) / 2, e, 0.01, Math.max(0.05, o.r)); }
  }
  /** A room with walls and a roof of its own. ring: its inner outline; o.out: the sides that are the building's own outside (60 cm
   * thick; the others go as far as the doors in them say). */
  function hall(ring, o) {
    const r = ccw(ring), { eave, seed = 86, tone = 120, sure = RECORDED, high = LIKE, doors = [], mat = 'brick' } = o, e = [seed, 0, high, mat === 'brick' ? tone : 0];
    const t = r.map((a, i) => { const b = r[(i + 1) % r.length]; return o.open?.includes(i) ? 0 : o.out === true || o.out?.includes(i) ? 0.6 : Math.max(0.28, ...inWall(side(b, a), doors, o.reach ?? 1.2).filter((d) => d.r < 0.95).map((d) => d.r)); }), outer = grow(r, t);
    M.at(...outer[0]);
    if (o.shell !== false) outer.forEach((a, i) => { const F = side(a, outer[(i + 1) % outer.length]); if (F.L < 0.05 || o.open?.includes(i)) return; face(F, mat, -0.3, eave, holes(F, doors, 0.62), e); B.ledge(F, mat, 0, F.L, eave - 0.45, eave - 0.18, 0.16, e); });
    if (o.roof !== false) roof(outer, { eave, slope: o.slope ?? 0.3, most: 7, gable: mat, tone, e: [seed, 2, high, 0], over: 0.4 });
    void sure;
    return chamber(r, { ...o, doors });
  }
  /** A window in the side i of an outline, `at` (0 to 1) along it. */
  const window = (ring, i, w, h0, h1, o = {}) => { const r = ccw(ring), a = r[i], b = r[(i + 1) % r.length], F = side(a, b); return door(F.P(F.L * (o.at ?? 0.5), 0.3), F.n, Math.min(w, F.L - 0.3), h1, { h0, ...o }); };
  /** Flat shapes laid on a floor: x along `d`, y along `n`, from p. */
  const laid = (mp, p, d, n, h, mat, e) => { M.at(...p); I.at(...p); floor(I, mp.map((r) => r.map((l) => l.map(([x, y]) => [p[0] + d[0] * x + n[0] * y, p[1] + d[1] * x + n[1] * y]))), h, mat, T, e); };
  const mosaic = (pic, p, d, n, h, sure = RECORDED) => { const m = picture(pic); laid(m.white, p, d, n, h, 'mosaic', [20, 2, sure, 0]); laid(m.black, p, d, n, h, 'mosaic', [90, 2, sure, 0]); };
  /** Flat shapes on a wall: s along it, h up. */
  const onWall = (F, s, h, mp, mat, e, t, k = 1) => { I.at(...F.P(s)); for (const poly of mp) { const { pts, tris } = triangles(poly), b = I.buf(mat, T, pts.length), ids = pts.map((p) => { const [x, y] = F.P(s + p.x * k, t); b.pos.push(x - b.ox, h + p.y * k, -(y - b.oy)); b.nrm.push(F.n[0], 0, -F.n[1]); b.uv.push(p.x * k, p.y * k); b.ext.push(...e); return b.n++; }); for (const [x, y, z] of tris) { const A = pts[x], C = pts[y], D = pts[z], up = (C.x - A.x) * (D.y - A.y) - (C.y - A.y) * (D.x - A.x) > 0; b.idx.push(ids[x], ids[up ? y : z], ids[up ? z : y]); } } };
  const paint = (seed, sure = LIKE) => ({ mat: 'plaster-in', e: [seed, 1, sure, 0] }), WHITE = 225, marbled = (seed, h, sure = LIKE) => ({ ...paint(seed, sure), dado: { h, mat: 'marble', e: [30, 0, sure, 0] } });
  const FLOOR = { mat: 'floor', e: [90, 2, LIKE, 0] }, SLABS = { mat: 'slabs', e: [60, 2, LIKE, 0] }, MARBLES = { mat: 'marble', e: [40, 2, RECORDED, 0] }, CHECK = { mat: 'mosaic', e: [230, 2, LIKE, 0] }, TESS = { mat: 'mosaic', e: [20, 2, RECORDED, 0] };
  const boards = (sure = GUESS) => ({ kind: 'flat', mat: 'wood', e: [90, 2, sure, 0] });
  /** A basin of masonry faced with marble: its rim, the water in it. */
  function basin(c, w, d, h, ang, sure = RECORDED, full = 0.12, mat = 'marble', z = 0) {
    const u = [Math.cos(ang), Math.sin(ang)], v = [-u[1], u[0]], P = (x, y) => [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y], t = 0.16, e = [seedAt(c), 0, sure, 0];
    I.at(...c);
    for (const [x, y, a, b] of [[0, -d / 2 + t / 2, w, t], [0, d / 2 - t / 2, w, t], [-w / 2 + t / 2, 0, t, d - 2 * t], [w / 2 - t / 2, 0, t, d - 2 * t]]) box(I, mat, T, P(x, y), z, a, b, h, ang, e, 'all');
    quad(I, 'water', T, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [...P((x * (w - 2 * t)) / 2, (y * (d - 2 * t)) / 2), z + h - full]), [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [e[0], 2, sure, 0]);
  }
  const icol = (p, h0, h, r, stone = MARBLE, sure = LIKE, seg = 10) => { I.at(...p); IB.column(p, h0, h, r, [90, 0, sure, stone], seg); };
  /** Goods in a store room: jars in rows, sacks in heaps, or bales, against the wall across from its door. */
  function goods(P, x0, y0, x1, y1, from) {
    const c = P((x0 + x1) / 2, (y0 + y1) / 2), die = at(c, 91), kind = die < 0.4 ? 'amphora' : die < 0.72 ? 'sack' : 'bale', X0 = x0 + (from === 'w' ? 1.5 : 0.35), X1 = x1 - (from === 'e' ? 1.5 : 0.35), Y0 = y0 + (from === 's' ? 1.5 : 0.35), Y1 = y1 - (from === 'n' ? 1.5 : 0.35), g = kind === 'amphora' ? 0.41 : kind === 'sack' ? 0.7 : 0.85;
    I.at(...c); let n = 0;
    for (let x = X0; x <= X1 + 0.01; x += g) for (let y = Y0; y <= Y1 + 0.01; y += g) {
      const p = P(x, y), far = from === 'w' ? x - X0 : from === 'e' ? X1 - x : from === 's' ? y - Y0 : Y1 - y;
      if (n > 26 || at(p, 92) < 0.18 + (far < 0.8 ? 0.35 : 0)) continue;
      n++;
      if (kind === 'amphora') put('amphora', p, LEVEL, seedAt(p)); else if (kind === 'sack') for (let k = 0; k < 1 + Math.floor(at(p, 93) * 3); k++) put('sack', [p[0] + 0.1 * (at(p, 94 + k) - 0.5), p[1]], LEVEL + k * 0.31, seedAt(p, 96 + k)); else for (let k = 0; k < 1 + Math.floor(at(p, 93) * 2.6); k++) block('cloth', p, 0.74, 0.6, LEVEL + k * 0.46, 0.45, P.ang + 0.12 * (at(p, 97 + k) - 0.5), seedAt(p, 98 + k));
    }
  }
  /** A bench of masonry; a table with a stool or two. */
  const bench = (c, w, d, ang, mat = 'stone', h = 0.45, sure = LIKE, z = 0) => { I.at(...c); box(I, mat, T, c, z, w, d, h, ang, [seedAt(c), 0, sure, 0], 'top'); };
  function table(c, ang, seats = 2, z = 0) { const u = [Math.cos(ang), Math.sin(ang)], P = (x, y) => [c[0] + u[0] * x - u[1] * y, c[1] + u[1] * x + u[0] * y]; I.at(...c); block('wood', c, 1.1, 0.65, z + 0.7, 0.06, ang, seedAt(c)); for (const [x, y] of [[-0.45, -0.24], [0.45, -0.24], [0.45, 0.24], [-0.45, 0.24]]) block('wood', P(x, y), 0.07, 0.07, z, 0.7, ang, 60); for (let k = 0; k < seats; k++) { const p = P(k % 2 ? 0.2 : -0.2, k % 2 ? 0.62 : -0.62); block('wood', p, 0.36, 0.36, z + 0.38, 0.05, ang, 70); for (const [x, y] of [[-0.13, -0.13], [0.13, -0.13], [0.13, 0.13], [-0.13, 0.13]]) block('wood', [p[0] + u[0] * x - u[1] * y, p[1] + u[1] * x + u[0] * y], 0.05, 0.05, z, 0.38, ang, 70); } put('pot', P(0.25, 0.08), z + 0.76, seedAt(c, 3), GUESS, 0.8); }
  /** A wall round a yard: both its sides and its top. */
  function yardWall(a, b, h, e, t = 0.4, mat = 'brick') { const F = side(a, b); M.at(...F.P(F.L / 2)); flat(F, mat, 0, F.L, 0, h, e); level(F, mat, 0, F.L, -t, 0, h, [e[0], 2, e[2], e[3]]); const G = side(F.P(F.L, -t), F.P(0, -t)); flat(G, mat, 0, G.L, 0, h, e); }

  // ================================================================== the bar on the Via di Diana
  {
    // Three rooms on the street, the middle one with its counter, a yard with basins behind. The rooms' order and what stands in
    // them are known; no measures were published where we looked: these fit the mapped ground.
    const P = BAR, seed = 58, tone = 96, n = 3, eave = GROUND_H + 2 * FLOOR_H + 0.3, Y = 7.5, X1 = 15, Y1 = 14.4, h = 3.5, sure = LIKE, host = 'bar';
    const doors = [door(P(2.65, 14.12), P.v, 2.6, 3.05), door(P(7.5, 14.12), P.v, 2.9, 3.05), door(P(12.35, 14.12), P.v, 2.6, 3.05), door(P(5.07, 9), P.u, 1.1, 2.3), door(P(9.92, 9), P.u, 1.1, 2.3), door(P(8.5, 7.72), P.v, 1.3, 2.4)];
    const S = [side(P(0, Y), P(X1, Y)), side(P(X1, Y), P(X1, Y1)), side(P(X1, Y1), P(0, Y1)), side(P(0, Y1), P(0, Y))], look = { n, mat: 'brick', tone, seed, sure: LIKE, base: RECORDED, eave };
    M.at(...P(7.5, 11));
    front(S[2], { ...look, kind: 'main', balcony: true, only: holes(S[2], doors) }); front(S[0], { ...look, kind: 'court', only: holes(S[0], doors) });
    for (const k of [1, 3]) flat(S[k], 'brick', 0, S[k].L, 0, eave, [seed, 0, LIKE, tone]);
    roof(P.box(0, Y, X1, Y1), { eave, slope: 0.34, free: [true, false, true, false], gable: 'brick', tone, e: [seed, 2, LIKE, 0] });
    for (const [x0, x1, kind, floorAs, wall] of [[0.45, 4.85, 'bar-kitchen', FLOOR, paint(WHITE)], [5.3, 9.7, 'bar-counter', { mat: 'mosaic', e: [230, 2, RECORDED, 0] }, paint(100)], [10.15, 14.55, 'bar-room', { mat: 'mosaic', e: [240, 2, LIKE, 0] }, paint(160)]]) chamber(P.box(x0, 7.95, x1, 13.95), { h, wall, floor: floorAs, ceil: boards(LIKE), doors, kind, host, cell: 1.2 });
    // The counter: an L of masonry faced with marble across half the doorway, a low basin before and behind it, three steps of
    // shelves for cups at its back.
    const m = (x, y, w, d, h0, hh, mat = 'marble', s = RECORDED) => { const c = P(x, y); I.at(...c); box(I, mat, T, c, h0, w, d, hh, P.ang, [seedAt(c), 0, s, 0], 'all'); };
    m(6.35, 13.55, 2.05, 0.62, 0, 0.98); m(7.06, 12.55, 0.62, 1.4, 0, 0.98); basin(P(6.4, 14.12), 1.7, 0.46, 0.46, P.ang); basin(P(6.05, 12.98), 1.2, 0.5, 0.46, P.ang);
    for (let k = 0; k < 3; k++) { m(5.42 + (2 - k) * 0.12, 11.6, 0.24 * (3 - k), 1.5, 0.9 + k * 0.26, 0.05); for (let j = 0; j < 5; j++) put('pot', P(5.42 + (2 - k) * 0.2, 11 + j * 0.3), 0.95 + k * 0.26, seedAt([k, j]), GUESS, 0.45); }
    m(5.55, 11.6, 0.5, 1.5, 0, 0.9, 'counter');
    m(9.4, 11.3, 0.56, 1.6, 0.82, 0.07); m(9.4, 10.62, 0.5, 0.1, 0, 0.82); m(9.4, 11.98, 0.5, 0.1, 0, 0.82); for (const y of [1.45, 1.8]) shelf(P(9.55, 11.3), 0.28, 1.5, y, P.ang, 40, LIKE, 'marble', 0.04); for (let j = 0; j < 4; j++) put('pot', P(9.5, 10.75 + j * 0.36), 0.89, 40 + j * 30, GUESS, 0.7);
    for (let j = 0; j < 3; j++) lathe(I, 'jar', T, P(5.75 + j * 0.55, 13.55), 0.98, [[0.12, 0], [0.13, 0.02], [0.1, 0.03]], 8, [60 + j * 40, 2, GUESS, 0]);
    // The kitchen: a stove against its east wall, a jar in the ground at the west; the other room: tables.
    m(4.45, 10.9, 0.75, 2.2, 0, 0.85, 'counter'); for (const y of [10.3, 11.4]) { put('pot', P(4.42, y), 0.85, 90, GUESS, 1.3); lathe(I, 'bronze', T, P(4.42, y + 0.4), 0.85, [[0.16, 0], [0.19, 0.09], [0.17, 0.09], [0.001, 0.02]], 10, [90, 2, GUESS, 0]); }
    lathe(I, 'jar', T, P(1.15, 11.2), 0, [[0.52, 0], [0.56, 0.1], [0.42, 0.12], [0.38, -0.2], [0.001, -0.2]].map(([a, b]) => [a, b + 0.02]), 14, [120, 2, RECORDED, 0]); for (let j = 0; j < 4; j++) put('amphora', P(0.75 + j * 0.36, 8.3), LEVEL, 40 + 30 * j);
    table(P(11.6, 9.6), P.ang); table(P(13.4, 11.9), P.ang + 0.1); bench(P(14.3, 9.9), 0.42, 2.6, P.ang, 'counter');
    R.life?.shop(S[2], [X1 - 7.5 - 1.45, X1 - 7.5 + 1.45, 3.05], 0.55, 'bar', P(6.1, 12.5));
    // Benches beside its doors, on the pavement.
    for (const [x, w] of [[4.98, 1.7], [10.02, 1.7]]) bench(P(x, Y1 + 0.24), w, 0.42, P.ang, 'stone', 0.45, RECORDED);
    // The yard.
    const e = [seed, 0, LIKE, tone]; yardWall(P(0, 0), P(X1, 0), 3.4, e); yardWall(P(X1, 0), P(X1, Y), 3.4, e); yardWall(P(0, Y), P(0, 0), 3.4, e);
    fan(P.box(0.4, 0.4, X1 - 0.4, Y), 0.04, 'sidewalk', [seed, 2, LIKE, 0]); basin(P(7.5, 3.6), 2.2, 2.2, 0.6, P.ang); lathe(I, 'marble', T, P(7.5, 3.6), 0.3, [[0.14, 0], [0.1, 0.7], [0.34, 0.86], [0.38, 0.95], [0.05, 0.9], [0.04, 1.15], [0.001, 1.2]], 12, [30, 2, LIKE, 0]);
    basin(P(2, 0.95), 2.4, 0.95, 0.8, P.ang); bench(P(14.2, 3.6), 0.5, 3.4, P.ang, 'stone', 0.45, RECORDED); put('amphora', P(4.2, 0.8), 0.04, 70); put('amphora', P(4.6, 0.85), 0.04, 120);
    B.tree(P(12.2, 1.9), 'fruit', GUESS); R.record('bar-yard', P.box(0.4, 0.4, X1 - 0.4, Y - 0.05), host);
  }

  // ================================================================== the House of Diana
  {
    // Shops on its two streets, the way in between them, at the south-east corner the stairs (upstairs.mjs), a court with a fountain, a vaulted walk behind three arches, painted rooms.
    // The order is the excavators'; the sizes fit its two streets and the blocks round it.
    const P = DIANA, W = 29.6, D = 20, seed = 66, tone = 118, n = 4, eave = GROUND_H + 3 * FLOOR_H + 0.3, host = 'diana', C = P.box(10.6, 7, 19.4, 13.6), look = { n, mat: 'brick', tone, seed, sure: LIKE, base: RECORDED, eave };
    const S = side(P(0, 0), P(W, 0)), Wf = side(P(0, D), P(0, 0)), E = side(P(W, 0), P(W, D)), N = side(P(W, D), P(0, D));
    const doors = [door(P(15.1, 6.7), P.v, 2, 3), ...[12.4, 15, 17.6].map((x) => door(P(x, 13.9), P.v, 2, 3.5, { arch: true })), door(P(19.7, 9), P.u, 1.3, 2.4), door(P(24.65, 10.6), P.u, 1.1, 2.3), door(P(19.7, 15.7), P.u, 1, 2.2)];
    const open3 = (s0, s1) => ({ s0, s1, h0: 0, h1: 3.05, r: 0.6, fill: 'room' }), south = [[0.6, 4.8], [5.3, 9.5], [10, 13.6], [16.6, 20.9], [21.4, 25.6]], west = [[D - 11.2, D - 7], [D - 15.9, D - 11.7], [0.6, D - 16.4]], mid = ([a, b]) => [(a + b) / 2 - Math.min(1.7, (b - a) / 2 - 0.3), (a + b) / 2 + Math.min(1.7, (b - a) / 2 - 0.3)];
    M.at(...P(W / 2, 3));
    front(S, { ...look, kind: 'main', only: [...south.map((x) => open3(...mid(x))), { s0: 14.1, s1: 16.1, h0: 0, h1: 3, r: 0.6, fill: 'pass', walk: 1 }, { s0: 26.2, s1: 27.3, h0: 0, h1: 2.7, r: 0.6, fill: 'room', walk: 1 }], row: DIANA_ROWS.south, win: (f, x) => (f === 1 || x > 26 || (f === 3 && x > 20) ? { fill: 'room', ...(f === 1 && x < 5 ? { lo: 0.2, hi: 1.25 } : {}) } : null) });
    front(Wf, { ...look, kind: 'main', balcony: true, step: true, row: DIANA_ROWS.west, win: (f, s) => (f === 1 && !DIANA_DARK.includes(s) ? { fill: 'room' } : null), only: west.map((x) => open3(...mid(x))) });
    south.forEach((x, k) => R.shop(S, x[0], x[1], [...mid(x), 3.05], 0.6, 5.6, LIKE, { h: 3.4, host, trade: ['food', 'pots', 'cloth', 'oil', 'craft'][k] }));
    west.forEach((x, k) => R.shop(Wf, x[0], x[1], [...mid(x), 3.05], 0.6, 5.2, LIKE, { h: 3.4, host, trade: ['bar', 'pots', 'oil'][k] }));
    R.passage([P(14.1, 0.6), P(16.1, 0.6), P(16.1, 6.7), P(14.1, 6.7)], 3, LIKE, { kind: 'way', host, seed: WHITE });
    for (const F of [E, N]) flat(F, 'brick', 0, F.L, 0, eave, [seed, 0, LIKE, tone]);
    C.forEach((a, i) => { const F = side(C[(i + 1) % 4], a); front(F, { ...look, kind: 'court', only: holes(F, doors), win: (f) => (f === 1 && i < 3 ? { fill: 'room' } : null) }); for (const o of holes(F, doors)) if (o.arch) archHead(F, 'brick', o.s0, o.s1, o.h1 - (o.s1 - o.s0) / 2, [seed, 0, LIKE, tone], 0.01, 0.3); });
    fan(C, 0.04, 'sidewalk', [seed, 2, RECORDED, 0]);
    roof(P.box(0, 0, W, D), { eave, slope: 0.32, court: C, most: 99, e: [seed, 2, LIKE, 0], gable: 'brick', tone });
    chamber(P.box(10.6, 14.2, 19.4, 17.2), { h: 3.6, wall: paint(WHITE, RECORDED), floor: FLOOR, ceil: { kind: 'barrel', rise: 0.9 }, doors, kind: 'diana-walk', host });
    chamber(P.box(20, 7.5, 24.4, 12.5), { h: 3.4, wall: paint(160, RECORDED), floor: CHECK, doors, kind: 'diana-room', host }); chamber(P.box(24.9, 7.5, 29, 12.5), { h: 3.4, wall: paint(100, RECORDED), floor: { mat: 'mosaic', e: [245, 2, LIKE, 0] }, doors, kind: 'diana-room', host });
    { const c = P(27.9, 11.2); I.at(...c); block('wood', c, 0.95, 2, 0.36, 0.1, P.ang, 60); block('cloth', c, 0.9, 1.9, 0.46, 0.14, P.ang, 110); for (const [x, y] of [[27.5, 10.3], [28.3, 10.3], [27.5, 12.1], [28.3, 12.1]]) block('wood', P(x, y), 0.08, 0.08, 0, 0.4, P.ang, 60); table(P(22.4, 11.3), P.ang); block('wood', P(24.05, 8.1), 0.5, 0.9, 0, 0.75, P.ang, 90); }
    latrine(P, 20, 13.1, 24.4, 17.2, doors, host, 'w');
    // The fountain in its court, of marble; on the west wall, 2.31 m up, the relief of baked clay that named the house: Diana with
    // her bow, a dog and a deer beside her (the relief is known; this one is drawn by us).
    basin(P(15, 10.3), 2.6, 1.9, 0.75, P.ang, LIKE); lathe(I, 'marble', T, P(15, 10.3), 0.4, [[0.2, 0], [0.14, 0.6], [0.45, 0.8], [0.5, 0.92], [0.06, 0.86], [0.001, 0.95]], 12, [30, 2, GUESS, 0]);
    { const F = side(C[0], C[3]), c = F.P(3.3, 0.03); I.at(...c); box(I, 'jar', T, c, 2.31, 0.52, 0.06, 0.52, F.ang, [150, 0, RECORDED, 0], 'all'); onWall(F, 3.3, 2.34, figures.diana, 'jar', [40, 0, GUESS, 0], 0.075, 0.46); }
    put('pot', P(17.9, 7.6), 0.04, 50, GUESS, 1.6); put('pot', P(18.4, 7.5), 0.04, 90, GUESS, 1.4); R.record('diana-court', C, host);
  }
  /** A lavatory for many: a marble bench with holes along its walls, a runnel of water before it, a basin. from: the door's side. */
  function latrine(P, x0, y0, x1, y1, doors, host, from, shell) {
    (shell ? hall : chamber)(P.box(x0, y0, x1, y1), { ...shell, h: 3.4, wall: marbled(WHITE, 1.1), floor: SLABS, ceil: { kind: 'flat' }, doors, kind: 'latrine', host });
    const seats = (a, b, inn) => { const F = side(a, b), t = inn; for (let s = 0.45, k = 0; s < F.L - 0.3; s += 0.62, k++) { const c = F.P(s, t * 0.28), z = 0.462; I.at(...c); lathe(I, 'dark', T, c, z, [[0.105, 0], [0.001, 0.001]], 10, [0, 2, RECORDED, 0]); quad(I, 'dark', T, [[...F.P(s - 0.05, t * 0.561), 0.12], [...F.P(s + 0.05, t * 0.561), 0.12], [...F.P(s + 0.05, t * 0.561), 0.45], [...F.P(s - 0.05, t * 0.561), 0.45]], [F.n[0] * t, F.n[1] * t, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 0, RECORDED, 0]); void k; } const c = F.P(F.L / 2, t * 0.28); I.at(...c); box(I, 'marble', T, c, 0, F.L, 0.56, 0.46, F.ang, [70, 0, RECORDED, 0], 'top'); I.at(...c); quad(I, 'water', T, [[...F.P(0, t * 0.78), LEVEL + 0.011], [...F.P(F.L, t * 0.78), LEVEL + 0.011], [...F.P(F.L, t * 0.92), LEVEL + 0.011], [...F.P(0, t * 0.92), LEVEL + 0.011]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [20, 2, RECORDED, 0]); };
    if (from !== 'n') seats(P(x0 + 0.6, y1), P(x1 - 0.02, y1), 1); if (from !== 's') seats(P(x1 - 0.02, y0), P(x0 + 0.6, y0), 1); if (from !== 'e') seats(P(x1, y1 - 0.6), P(x1, y0 + 0.6), 1); if (from !== 'w') seats(P(x0, y0 + 0.6), P(x0, y1 - 0.6), 1);
  }

  // What lies over its shops, and the House of the Painted Vaults.
  drawUpstairs(M, B, R, { door, holes, onWall, laid, table, bench, basin, frame, DIANA, VOLTE });

  // ================================================================== the Warehouse of Epagathus and Epaphroditus
  {
    // About AD 145 to 150, of two freedmen, by the inscription over its door: a vestibule in two parts, a court with walks behind
    // brick piers on all four sides, store rooms with strong doors, stairs to more of them above.
    const P = EPAG, seed = 92, tone = 60, n = 3, eave = GROUND_H + 2 * FLOOR_H + 0.3, host = 'epagathiana', g = 1.24, h = 4.9, C = P.box(-5.4, -6.05, 5.4, 6.05), RING = P.box(-13.5, -21.6, 14.4, 14.8), GATE = P.box(-22.1, -2.47, -13.5, 4.95);
    const er = [seed, 0, RECORDED, tone], look = { n, mat: 'brick', tone, seed, sure: LIKE, base: RECORDED, eave };
    const store = [], dr = [door(P(-21.8, g), P.u, 2.6, 3.6), door(P(-18.05, g), P.u, 2.2, 3.2), door(P(-13.9, g), P.u, 2.4, 3.2), door(P(-9.6, g), P.u, 2.4, 3.2)];
    const add = (x0, y0, x1, y1, from, w = 1.5) => { const m = [(x0 + x1) / 2, (y0 + y1) / 2]; store.push([x0, y0, x1, y1, from]); dr.push(from === 'w' ? door(P(x0 - 0.3, m[1]), P.u, w, 2.8) : from === 'e' ? door(P(x1 + 0.3, m[1]), P.u, w, 2.8) : from === 's' ? door(P(m[0], y0 - 0.3), P.v, w, 2.8) : door(P(m[0], y1 + 0.3), P.v, w, 2.8)); };
    for (const [a, b] of [[-5.2, -0.25], [0.25, 5.2], [5.7, 9.9]]) { add(a, 10.55, b, 14.2, 's'); add(a, -15.4, b, -10.55, 'n'); }
    for (const [a, b] of [[-9.9, -5.9], [-5.4, -2.6], [2.6, 5.4], [5.9, 9.9]]) add(9.9, a, 13.8, b, 'w', b - a < 3 ? 1.3 : 1.5);
    for (const [a, b] of [[-9.9, -5.9], [-5.4, -0.6], [5.9, 9.9]]) add(-12.9, a, -9.9, b, 'e');
    // The deep room across from the way in, perhaps an office, wide open; the stairs beside the store rooms, north-west, south-west.
    dr.push(door(P(9.6, 0), P.u, 3, 3.6), door(P(-7.8, 10.25), P.v, 1.6, 2.8), door(P(-7.8, -10.25), P.v, 1.6, 2.8));
    M.at(...P(0, 0)); fan(C, 0.04, 'mosaic', [20, 2, RECORDED, 0]);
    RING.forEach((a, i) => front(side(a, RING[(i + 1) % 4]), { ...look, kind: i === 3 ? 'main' : 'lane', only: i === 3 ? [{ s0: 12.36, s1: 14.76, h0: 0, h1: 3.2, r: 0.02, fill: 'pass' }] : undefined }));
    C.forEach((a, i) => X.arcade(side(C[(i + 1) % 4], a), { n: 2, storeys: n, eave, mat: 'brick', tone, seed, high: LIKE, depth: 0.9, bays: 3, low: 'pass' }));
    roof(RING, { eave, slope: 0.32, court: C, most: 99, e: [seed, 2, LIKE, 0], gable: 'brick', tone });
    // The walks: two along the whole length, two between them.
    const arch = (p, dir, w) => door(p, dir, w, 4.78, { arch: true, reach: 0.3 }), pier = 1, wy = 12.1 / 3, wx = 10.8 / 3, wall = paint(WHITE, LIKE), floorOf = SLABS, corner = [-1, 1].flatMap((sx) => [-1, 1].map((sy) => door(P(sx * 6.3, sy * 8.45), P.u, 3, 4.9, { reach: 0.3 })));
    for (const s of [-1, 1]) {
      const long = P.box(s < 0 ? -9.3 : 6.3, -9.95, s < 0 ? -6.3 : 9.3, 9.95), short = P.box(-6.3, s < 0 ? -9.95 : 6.95, 6.3, s < 0 ? -6.95 : 9.95);
      chamber(long, { h, wall, floor: floorOf, doors: [...dr, ...corner, ...[-1, 0, 1].map((k) => arch(P(s * 6.3, k * wy), P.u, wy - pier))], reach: 0.7, kind: 'store-walk', host });
      chamber(short, { h, wall, floor: floorOf, doors: [...dr, ...[-1, 0, 1].map((k) => arch(P(k * wx, s * 6.95), P.v, wx - pier))], reach: 0.7, open: [1, 3], kind: 'store-walk', host });
    }
    for (const [x0, y0, x1, y1, from] of store) { chamber(P.box(x0, y0, x1, y1), { h: 3.3, wall, floor: FLOOR, ceil: { kind: 'cross', rise: 0.9 }, doors: dr, reach: 0.7, kind: 'store', host }); goods(P, x0, y0, x1, y1, from); }
    chamber(P.box(9.9, -2.1, 13.8, 2.1), { h: 3.8, wall: paint(160), floor: MARBLES, ceil: { kind: 'cross', rise: 0.8 }, doors: dr, reach: 0.7, kind: 'store-office', host }); table(P(12.3, 0), P.ang + Math.PI / 2); block('wood', P(13.45, -1.2), 0.5, 1.2, 0, 1.6, P.ang, 70);
    for (const s of [-1, 1]) { const y0 = s > 0 ? 10.55 : -15.4, r = P.box(-9.9, y0, -5.7, s > 0 ? 14.2 : -10.55); chamber(r, { h: 3.6, wall, floor: FLOOR, doors: dr, reach: 0.7, kind: 'stairs', host }); I.at(...P(-7.8, s * 12)); R.climb(P(-7.8, s * 10.9), [P.v[0] * s, P.v[1] * s], 1.5, 3, [60, 2, LIKE, 0]); }
    // Two niches beside the office for the gods of the place.
    for (const s of [-1, 1]) { const F = side(P(9.3, 3), P(9.3, -3)), c = F.P(3 - s * 2.05, 0); I.at(...c); const Q = side(P(9.3, s * 2.05 + 0.45), P(9.3, s * 2.05 - 0.45)); R.upright(Q, 'marble', 0, 0.9, 1.1, 2.4, [40, 0, RECORDED, 0], 0.03); box(I, 'marble', T, Q.P(0.45, 0.1), 1.02, 1.05, 0.24, 0.09, Q.ang, [40, 0, RECORDED, 0], 'all'); lathe(I, 'marble', T, Q.P(0.45, 0.14), 1.11, [[0.12, 0], [0.1, 0.3], [0.16, 0.55], [0.06, 0.68], [0.08, 0.8], [0.001, 0.9]], 8, [20, 2, GUESS, 0]); }
    { const m = meander(10.4, 11.7); mosaic(m, P(0, -5.85), P.u, P.v, 0.05, LIKE); }
    // The gate building: its door between brick columns under a gable, the inscription over it.
    M.at(...P(-18, g)); GATE.forEach((a, i) => { const F = side(a, GATE[(i + 1) % 4]); if (i === 1) return; face(F, 'brick', 0, 6.6, holes(F, dr, 0.7), i === 3 ? [seed, 0, RECORDED, 40] : er); });
    roof(GATE, { eave: 6.6, slope: 0.32, most: 5, e: [seed, 2, LIKE, 0], gable: 'brick', tone });
    chamber(P.box(-21.5, -1.9, -18.3, 4.35), { h: 4.4, wall: { mat: 'brick', e: er }, floor: SLABS, ceil: { kind: 'cross', rise: 1 }, doors: dr, reach: 0.7, kind: 'store-gate', host }); chamber(P.box(-17.8, -1.9, -13.9, 4.35), { h: 4.4, wall: { mat: 'brick', e: er }, floor: SLABS, ceil: { kind: 'cross', rise: 1 }, doors: dr, reach: 0.7, kind: 'store-gate', host });
    R.passage([P(-13.9, 0.04), P(-13.9, 2.44), P(-9.6, 2.44), P(-9.6, 0.04)], 3.2, LIKE, { kind: 'way', host, seed: WHITE });
    const F = side(GATE[3], GATE[0]), c = F.L / 2, e = [seed, 0, RECORDED, 40]; for (const s of [c - 1.9, c + 1.9]) column(F.P(s, 0.42), 0, 4.2, 0.28, [seed, 0, RECORDED, TRAVERTINE], 9);
    B.ledge(F, 'brick', c - 2.5, c + 2.5, 4.2, 4.8, 0.8, e); tri(M, 'brick', T, [[...F.P(c - 2.5, 0.8), 4.8], [...F.P(c + 2.5, 0.8), 4.8], [...F.P(c, 0.8), 6]], [F.n[0], F.n[1], 0], [[0, 0], [5, 0], [2.5, 1.2]], e);
    for (const [a, b, h0, h1] of [[c - 2.6, c, 4.8, 6.02], [c, c + 2.6, 6.02, 4.8]]) q('roof', [[...F.P(a, 0), h0], [...F.P(b, 0), h1], [...F.P(b, 0.95), h1], [...F.P(a, 0.95), h0]].reverse(), [0, 0, 1], [[0, 0], [2.6, 0], [2.6, 1], [0, 1]], [seed, 2, RECORDED, 0]);
    flat(F, 'marble', c - 1.7, c + 1.7, 3.72, 4.12, [30, 0, RECORDED, 0], 0.03); onWall(F, c, 3.86, figures.text('HORREA·EPAGATHIANA·ET·EPAPHRODITIANA', 0.15, 3.2), 'bronze', [40, 0, RECORDED, 0], 0.045);
  }

  // ================================================================== the Mithraeum of the Seven Spheres
  {
    // 11.2 by 4.37 m inside (measured): two benches, in the white floor between them seven black arches, one for each planet. What
    // stood at the back isn't known: a curtain hangs before it here.
    const P = MITH, seed = 71, host = 'mithras', X0 = 0.47, X1 = 4.84, Y0 = 0.3, Y1 = 11.5, a0 = 1.88, a1 = 3.43, d = door(P(3.3, 0.15), P.v, 1.15, 2.2), h = 2.7, O = P.box(0, 0, 5.31, 11.81), sure = RECORDED;
    M.at(...P(2.6, 6)); O.forEach((a, i) => { const F = side(a, O[(i + 1) % 4]); face(F, 'brick', -0.2, 4.1, holes(F, [d], 0.5), [seed, 0, LIKE, 90]); }); roof(O, { eave: 4.1, slope: 0.34, free: [false, true, false, true], gable: 'brick', tone: 90, e: [seed, 2, LIKE, 0] });
    chamber(P.box(X0, Y0, X1, Y1), { h, wall: paint(40, GUESS), floor: null, ceil: { kind: 'barrel', across: true, rise: 0.9 }, doors: [d], kind: 'mithras', host, cell: 1 });
    laid(figures.rect((X0 - X1) / 2, 0, (X1 - X0) / 2, 2), P((X0 + X1) / 2, Y0), P.u, P.v, LEVEL, 'mosaic', [20, 2, sure, 0]); mosaic(arches(a1 - a0, 8), P((a0 + a1) / 2, 2.3), P.u, P.v, LEVEL);
    laid(figures.dagger, P((a0 + a1) / 2, 1.2), P.u, P.v, LEVEL + 0.01, 'mosaic', [90, 2, sure, 0]);
    // The benches slope a little to the wall; on their fronts and edges the signs of the zodiac and the planets, in black and white.
    for (const s of [-1, 1]) {
      const xf = s < 0 ? a0 : a1, xw = s < 0 ? X0 : X1, L0 = 2.3, L1 = 10.3, F = s < 0 ? side(P(xf, L0), P(xf, L1)) : side(P(xf, L1), P(xf, L0)); I.at(...F.P(4));
      R.upright(F, 'plaster-in', 0, F.L, LEVEL, 0.78, [100, 0, LIKE, 0]);
      const edge = (h0, x, y) => [...P(x, y), h0]; R.sheet('mosaic', [edge(0.78, xf, L0), edge(0.78, xf, L1), edge(0.78, xf + s * 0.34, L1), edge(0.78, xf + s * 0.34, L0)], [0, 0, 1], [20, 2, RECORDED, 0], { cell: 1 }); R.sheet('plaster-in', [edge(0.78, xf + s * 0.34, L0), edge(0.78, xf + s * 0.34, L1), edge(0.66, xw, L1), edge(0.66, xw, L0)], [0, 0, 1], [40, 1, LIKE, 0], { cell: 1 });
      const e2 = side(s < 0 ? P(xw, L0) : P(xf, L0), s < 0 ? P(xf, L0) : P(xw, L0)); R.upright(e2, 'plaster-in', 0, e2.L, LEVEL, 0.78, [100, 0, LIKE, 0]);
      for (let k = 0; k < 6; k++) { const c = P(xf + s * 0.17, L0 + 0.7 + k * 1.32); laid(figures.star(k + (s < 0 ? 0 : 6)), c, P.u, P.v, 0.79, 'mosaic', [90, 2, RECORDED, 0]); }
      for (let k = 0; k < 3; k++) { onWall(F, 1.3 + k * 2.6, 0.16, figures.rect(-0.28, 0, 0.28, 0.52), 'mosaic', [20, 0, RECORDED, 0], 0.012); onWall(F, 1.3 + k * 2.6, 0.18, figures.planets[(s < 0 ? 0 : 3) + k], 'mosaic', [90, 0, RECORDED, 0], 0.022, 0.48); }
    }
    // The podium and its curtain; lamps before it.
    { const c = P((X0 + X1) / 2, 10.95); I.at(...c); box(I, 'marble', T, c, 0, X1 - X0 - 0.02, 1.1, 0.9, P.ang, [30, 0, LIKE, 0], 'top'); const F = side(P(X1 - 0.25, 11.15), P(X0 + 0.25, 11.15)), K = 28; const G = side(P(X0 + 0.25, 11.05), P(X1 - 0.25, 11.05)); void F; for (let k = 0; k < K; k++) { const s0 = (G.L * k) / K, s1 = (G.L * (k + 1)) / K, t = k % 2 ? 0.05 : -0.05; quad(I, 'cloth', T, [[...G.P(s0, -t), 0.92], [...G.P(s1, t), 0.92], [...G.P(s1, t), 2.9], [...G.P(s0, -t), 2.9]], [G.n[0], G.n[1], 0], [[s0, 0], [s1, 0], [s1, 2], [s0, 2]], [14, 0, GUESS, 0]); } for (const x of [1.1, 4.2]) lathe(I, 'bronze', T, P(x, 10.6), 0.9, [[0.12, 0], [0.03, 0.05], [0.025, 0.7], [0.1, 0.76], [0.001, 0.78]], 8, [60, 2, GUESS, 0]); }
    basin(P(1.2, 1.35), 0.8, 0.8, 0.5, P.ang, RECORDED);
  }

  // ================================================================== the Forum Baths
  baths(BATHS);
  function baths(P) {
    const host = 'forumbaths', seed = 86, V = P.v, U = P.u, gl = { bars: 5 }, D = [], arc = (c, a, b, from, to, n) => Array.from({ length: n + 1 }, (_, k) => { const f = from + ((to - from) * k) / n; return P(c[0] + a * Math.cos(f), c[1] + b * Math.sin(f)); });
    const H = Math.PI, oct = arc([-20.9, -19.1], 4.44, 4.44, H / 8, H / 8 + 2 * H, 8).slice(0, 8), oval = arc([-9, -19.3], 5.6, 4.4, H / 12, H / 12 + 2 * H, 12).slice(0, 12);
    const vest = [P(-12.3, 7), P(-2.6, 7), P(-2.6, 16.3), ...arc([-7.45, 16.3], 4.85, 4.85, 0, (H * 5) / 6, 7).slice(1), P(-12.3, 16.3)], apse = [...arc([15.4, -35.9], 5.3, 5.3, H, 2 * H, 8)];
    const way = (x, y, dir, w, h1, o) => { D.push(door(P(x, y), dir, w, h1, o)); }, win = (ring, i, w, h0, h1, o) => D.push(window(ring, i, w, h0, h1, { ...gl, ...o }));
    // The ways through: in by the vestibule's apse, the cold hall, the rooms along the south from the cooler to the hotter, and back.
    { const n = vest.length, a = vest[n - 2], b = vest[n - 1], F = side(a, b); D.push(door(F.P(F.L / 2, 0.3), F.n, 1.8, 3.2)); }
    way(-7.45, 6.6, V, 2.6, 3.8); way(-12.75, 10.2, U, 5.2, 4.4); way(-12.6, -1.8, U, 5.6, 4.6); way(14.7, 3.7, U, 4.2, 4.6); way(14.7, -3.2, U, 5.4, 4.6); way(-8, -7.3, V, 1.8, 3); way(10, -7.25, V, 1.6, 3);
    way(0.25, 6.2, V, 3.9, 6, { reach: 0.35, arch: true, bare: true }); way(1.45, -6.5, V, 7.1, 6.2, { reach: 0.35, bare: true });
    way(-20.9, -14.35, V, 1.5, 2.8); way(-9, -14.47, V, 1.4, 2.6); way(-2.85, -19.3, U, 1.3, 2.6); way(6.2, -14, U, 1.4, 2.7); way(13.1, -16.6, V, 1.4, 2.7); way(9.8, -28, U, 11.4, 6.4, { reach: 0.35 }); way(21, -28, U, 11.4, 6.4, { reach: 0.35 }); way(15.4, -35.9, V, 10.4, 6.6, { reach: 0.35 }); way(-28.8, -11, U, 1.6, 2.8);
    const wall = marbled(WHITE, 2.6), warm = marbled(100, 2.6), plainWall = marbled(160, 1.4), roomA = P.box(-28.5, 4.5, -13.2, 15.8), roomB = P.box(-28.5, -7.5, -13.2, 3.9), roomC = P.box(15, 1.2, 27.4, 8.6), roomE = P.box(15, -7.4, 27.4, 0.6), ante = P.box(-28.5, -13.9, -2.7, -8.1), t17 = P.box(-2.1, -28.4, 5.9, -12), t18 = P.box(6.5, -16.2, 16.5, -8), t19 = P.box(9.8, -35.9, 21, -17), pw = P.box(6.5, -34, 9.8, -22), pe = P.box(21, -34, 27.3, -22);
    for (const f of [0.2, 0.5, 0.8]) { win(roomA, 2, 1.6, 4, 6, { at: f }); win(roomA, 3, 1.6, 4, 6, { at: f }); }
    for (const f of [0.3, 0.7]) { win(roomB, 3, 1.6, 4, 6, { at: f }); win(roomC, 2, 1.8, 4, 6.4, { at: f }); win(roomC, 1, 1.8, 4, 6.4, { at: f }); win(roomE, 1, 1.8, 4, 6.4, { at: f }); }
    [4, 5, 6, 7].forEach((k) => win(oct, k - 1 < 0 ? 7 : k - 1, 2.3, 1.2, 7.6)); win(t17, 0, 5.2, 1.6, 7.4, { bars: 8 }); win(t18, 1, 4.6, 2.2, 6.4, { bars: 7 });
    [0, 1, 2, 3, 4, 5, 6, 7].forEach((k) => win(apse, k, 1.5, 2, 6, { bars: 3 })); for (const f of [0.2, 0.5, 0.8]) win(pe, 1, 2.5, 2, 6, { at: f, bars: 4 });
    [8, 9].forEach((k) => win(oval, k - 1, 1.4, 2.4, 5, { bars: 3 }));
    // The cold hall, 15 to 17 m high: three bays under cross vaults on columns, windows in the arches.
    const y0 = -6.5, y1 = 6.2, bays = [[-12, -3.2], [-3.2, 5.6], [5.6, 14.4]], hh = 9.2, coldRing = P.box(-12, y0, 14.4, y1);
    for (const [a, b] of bays) for (const [y, dir] of [[y1 + 0.3, V], [y0 - 0.3, V]]) D.push(door(P((a + b) / 2, y), dir, 4.6, 12.4, { h0: 9.6, arch: true, bars: 5 }));
    // (Open where the lower rooms lead through its walls.)
    { const outer = grow(coldRing, [0.8, 0.3, 0.6, 0.6]), low = D.filter((d) => !d.h0).map((d) => ({ ...d, reach: 1, ...(d.bare ? { h1: 6.38 } : {}) })); M.at(...P(0, 0)); outer.forEach((a, i) => { const F = side(a, outer[(i + 1) % 4]); face(F, 'brick', 0, 14.6, [...holes(F, D.filter((d) => d.h0 > 9), 0.7), ...holes(F, low.map((d) => ({ ...d, p: [d.p[0] - F.n[0] * 0.3, d.p[1] - F.n[1] * 0.3] })), 1.2).map((o) => ({ ...o, r: 0, arch: false }))], [seed, 0, LIKE, 120]); B.ledge(F, 'brick', 0, F.L, 14.1, 14.42, 0.24, [seed, 0, LIKE, 120]); }); roof(outer, { eave: 14.6, slope: 0.3, most: 7, gable: 'brick', tone: 120, e: [seed, 2, LIKE, 0], over: 0.4 }); }
    bays.forEach(([a, b], k) => chamber(P.box(a, y0, b, y1), { h: hh, wall, floor: MARBLES, ceil: { kind: 'cross', rise: 4.4 }, doors: D, reach: 0.85, open: k === 0 ? [1] : k === 1 ? [1, 3] : [3], cell: 2.4 }));
    R.record('baths-cold', coldRing, host);
    for (const x of [-11.4, -3.2, 5.6, 13.8]) for (const y of [y0 + 0.62, y1 - 0.62]) icol(P(x, y), LEVEL, 8.9, 0.42, GRANITE, RECORDED, 12);
    // Its two pools, behind columns; benches and statues between.
    for (const [r, eave, o, cols] of [[P.box(-1.7, 6.2, 2.2, 9.7), 7.6, [0], [-0.9, 1.4]], [P.box(-2.1, -11.4, 5, -6.5), 7.6, [2], [0.2, 2.7]]]) {
      const s = o[0] ? -1 : 1, yy = o[0] ? y0 : y1, xs = o[0] ? [-2.1, 5] : [-1.7, 2.2]; hall(r, { eave, h: 6.4, wall: marbled(WHITE, 3.2), floor: null, ceil: { kind: 'flat' }, doors: D, open: o, out: true, slope: 0.3, kind: 'baths-cold', host });
      const c = [(xs[0] + xs[1]) / 2, yy + s * 0.32]; I.at(...P(...c)); box(I, 'marble', T, P(...c), 0, xs[1] - xs[0] - 0.02, 0.5, 1.05, P.ang, [40, 0, RECORDED, 0], 'top'); box(I, 'marble', T, P(c[0], yy - s * 0.2), 0, xs[1] - xs[0], 0.42, 0.42, P.ang, [40, 0, LIKE, 0], 'top');
      R.level('water', o[0] ? P.box(xs[0], -11.4, xs[1], yy - 0.56) : P.box(xs[0], yy + 0.56, xs[1], 9.7), 0.9, [30, 2, RECORDED, 0]); for (const x of cols) icol(P(x, yy + s * 0.32), 1.05, o[0] ? 5.1 : 4.6, 0.24);
    }
    for (const [x, y, a] of [[-8.9, y1 - 0.35, 0], [9.6, y1 - 0.35, 0], [9.9, y0 + 0.35, 0]]) if (x < 0 ? false : y > 0) bench(P(x, y), 2.4, 0.5, P.ang + a, 'marble');
    const statue = (x, y) => { const c = P(x, y); I.at(...c); box(I, 'marble', T, c, 0, 0.75, 0.75, 1.1, P.ang, [20, 0, LIKE, 0], 'top'); lathe(I, 'marble', T, c, 1.1, [[0.26, 0], [0.22, 0.5], [0.2, 0.9], [0.27, 1.25], [0.23, 1.4], [0.08, 1.48], [0.11, 1.6], [0.1, 1.72], [0.001, 1.8]], 9, [20, 2, GUESS, 0]); }; statue(-3.2, 4.4); statue(5.6, 4.4); statue(-5.2, -5.7);
    // Round it: the vestibule with its apse, the changing rooms.
    const lit = { doors: D, reach: 1, host }; hall(vest, { ...lit, eave: 8.4, h: 5.2, wall: marbled(160, 2), floor: CHECK, ceil: { kind: 'dome', rise: 2 }, out: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], kind: 'baths-in' });
    hall(roomA, { ...lit, eave: 7.6, h: 6.6, wall: plainWall, floor: CHECK, out: [2, 3], kind: 'baths-change' }); hall(roomB, { ...lit, eave: 7.6, h: 6.6, wall: plainWall, floor: { mat: 'mosaic', e: [240, 2, LIKE, 0] }, out: [3], kind: 'baths-change' });
    hall(roomC, { ...lit, eave: 8, h: 7, wall: plainWall, floor: CHECK, out: [1, 2], kind: 'baths-change' }); hall(roomE, { ...lit, eave: 8, h: 7, wall: plainWall, floor: CHECK, out: [0, 1], kind: 'baths-change' });
    for (const [x, ys] of [[-12.75, [8.6, 11.8]], [-12.6, [-3.5, -0.1]], [14.7, [2.6, 4.8]], [14.7, [-4.9, -1.5]]]) for (const y of ys) icol(P(x, y), LEVEL, 4.4 - LEVEL + (Math.abs(x) > 12.7 && x < 0 ? 0 : 0.2), 0.24, MARBLE, RECORDED);
    // (Benches along their walls, shelves for the clothes over them.)
    const dress = (x0, x1, y, s) => { bench(P((x0 + x1) / 2, y - s * 0.26), x1 - x0, 0.48, P.ang, 'marble'); for (const h of [1.45, 1.95]) shelf(P((x0 + x1) / 2, y - s * 0.2), x1 - x0, 0.36, h, P.ang, 70, GUESS); for (let k = 0, m = Math.floor((x1 - x0) / 0.55); k < m; k++) { const p = P(x0 + 0.3 + k * 0.55, y - s * 0.2); if (at(p, 5) < 0.5) block('cloth', p, 0.36, 0.28, 1.5, 0.1 + 0.12 * at(p, 6), P.ang, seedAt(p, 7)); if (at(p, 8) < 0.35) block('cloth', p, 0.34, 0.28, 2, 0.12, P.ang, seedAt(p, 9)); } };
    dress(-27.8, -14, 15.8, 1); dress(-27.8, -14, 4.5, -1); dress(-27.8, -14, 3.9, 1); dress(16, 26.8, 8.6, 1); dress(16, 26.8, -7.4, -1);
    // Along the south.
    hall(ante, { ...lit, eave: 7, h: 5.4, wall: plainWall, floor: CHECK, ceil: { kind: 'flat' }, out: [3], kind: 'baths-in' });
    hall(oct, { ...lit, eave: 9.6, h: 7.8, wall: warm, floor: CHECK, ceil: { kind: 'dome', rise: 1.9 }, out: [3, 4, 5, 6], slope: 0.42, kind: 'baths-sun' });
    hall(oval, { ...lit, eave: 8.2, h: 5.6, wall: warm, floor: { mat: 'mosaic', e: [20, 2, RECORDED, 0] }, ceil: { kind: 'dome', rise: 2.4 }, out: [7, 8], slope: 0.42, kind: 'baths-sweat' });
    { const S = arc([-9, -19.3], 5.05, 3.85, H / 12, H / 12 + 2 * H, 12); for (let k = 0; k < 12; k++) { if ([11, 2].includes(k)) continue; const F = side(S[k], S[k + 1]), c = F.P(F.L / 2, 0.22); bench(c, F.L + 0.12, 0.44, F.ang, 'marble', 0.44, RECORDED); } laid(figures.snake, P(-9, -19.9), P.u, P.v, LEVEL + 0.01, 'mosaic', [90, 2, RECORDED, 0]); }
    hall(t17, { ...lit, eave: 10.4, h: 8.2, wall: warm, floor: MARBLES, ceil: { kind: 'barrel', across: true, rise: 1.6 }, out: [0], kind: 'baths-warm' }); hall(t18, { ...lit, eave: 8.8, h: 7.4, wall: warm, floor: MARBLES, out: [1], kind: 'baths-warm' });
    hall(t19, { ...lit, eave: 12.8, h: 8.4, wall: marbled(100, 3.4), floor: MARBLES, ceil: { kind: 'barrel', across: true, rise: 3.6 }, kind: 'baths-hot' });
    for (const [r, x0, x1, o, i] of [[pw, 6.5, 9.8, 1, []], [pe, 21, 27.3, 3, [0, 1, 2]]]) { hall(r, { ...lit, eave: 7.8, h: 6.6, wall: marbled(100, 3), floor: null, open: [o], out: i, kind: 'baths-hot' }); const e = o === 1 ? x1 - 0.28 : x0 + 0.28, s = o === 1 ? 1 : -1; I.at(...P(e, -28)); box(I, 'marble', T, P(e, -28), 0, 0.5, 11.98, 1, P.ang, [40, 0, RECORDED, 0], 'top'); box(I, 'marble', T, P(e + s * 0.48, -28), 0, 0.42, 11.4, 0.42, P.ang, [40, 0, LIKE, 0], 'top'); R.level('water', o === 1 ? P.box(x0, -34, x1 - 0.53, -22) : P.box(x0 + 0.53, -34, x1, -22), 0.86, [30, 2, RECORDED, 0]); for (const y of [-31, -25]) icol(P(e, y), 1, 5.4, 0.26); }
    hall(apse, { ...lit, eave: 8.4, h: 6.8, wall: marbled(100, 1.6), floor: null, ceil: { kind: 'flat' }, open: [8], out: true, kind: 'baths-hot', slope: 0.36 });
    { I.at(...P(15.4, -36.2)); box(I, 'marble', T, P(15.4, -36.2), 0, 10.5, 0.5, 1, P.ang, [40, 0, RECORDED, 0], 'top'); box(I, 'marble', T, P(15.4, -35.72), 0, 10.3, 0.42, 0.42, P.ang, [40, 0, LIKE, 0], 'top'); R.round(arc([15.4, -36.46], 5.2, 4.72, H, 2 * H, 8), () => 0.86, 'water', [30, 2, RECORDED, 0], false, 2); }
    // The yard with its walk on piers stays in famous.mjs; here its sand, up to the halls. The public lavatory by the street, for about twenty.
    { const r = GROUND.lavatory, L = frame(r[3], unit(r[3], r[2])), w = Math.hypot(r[2][0] - r[3][0], r[2][1] - r[3][1]), d = 7.7; const yard = hull([[74, -44], [68, -60], [80, -69.5], [101, -77.5], [128, -83], [141, -66], [140.2, -38]]), halls = [ante, oct, oval, t17, t18, t19, pw, pe, roomB, roomE, apse, coldRing].map((x) => [[shut(grow(ccw(x), 0.5))]]); M.at(...P(0, -40)); floor(M, diff([[shut(yard)]], ...halls), 0.01, 'sand', T, [seed, 2, LIKE, 0]); latrine(L, 0.6, 0.6, w - 0.6, d - 0.6, [door(L(w / 2, d - 0.3), L.v, 1.3, 2.4)], host, 'n', { eave: 4.8, out: true, seed, tone: 100 }); }
  }

  theatre(); guilds();

  // ================================================================== the theatre
  /** Rows of seats for about 4000 on arches and vaults, enlarged under Commodus and dedicated in AD 196: shops behind the arches,
   * four flights of stairs between them, in the middle a corridor straight to the orchestra. */
  function theatre() {
    const loc = (r, k) => { const f = Math.PI + (k / BAYS) * Math.PI; return [r * Math.cos(f), r * Math.sin(f)]; }, at3 = (r, k, h) => [...th(...loc(r, k)), h], pt = (r, k) => th(...loc(r, k)), seed = 70, tone = 130, e = [seed, 0, LIKE, tone], TOP = 16.2, HALF = 1.3, ROWS = 27, CUT = 7, host = 'theatre', RC = 13 + CUT * 0.76;
    const clipX = (poly, k) => { if (k !== 10 && k !== 12) return poly; const s = k < 11 ? -1 : 1, f = (p) => p[0] * s - HALF, o = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b); if (fa >= 0) o.push(a); if ((fa > 0 && fb < 0) || (fa < 0 && fb > 0)) { const t = fa / (fa - fb); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); return o; };
    M.group('theatre', ...TH, 0);
    for (let k = 0; k < BAYS; k++) {
      // Three rows, by what is left and what was built like it: arches with shops, arches, windows; pilasters of brick between.
      const F = side(pt(OUT, k), pt(OUT, k + 1)), w = F.L, m = w / 2, o = (h0, h1, a, r = 1.6, fill = 'dark') => [{ s0: m - a / 2, s1: m + a / 2, h0, h1, r, fill, walk: 1 }], what = k === 11 ? 'way' : [3, 8, 14, 19].includes(k) ? 'stairs' : k && k < BAYS - 1 ? 'shop' : 'shut', deep = what === 'way' ? 0.6 : 1.6;
      band(F, 'brick', 0, 6.4, o(0, 5.4, 3.7, deep, what === 'way' ? 'pass' : what === 'shut' ? 'boards' : 'room'), [seed, 0, RECORDED, tone]); archHead(F, 'brick', m - 1.85, m + 1.85, 5.4 - 1.85, e, 0.01, deep);
      if (what === 'shop') R.shop(F, m - 2.1, m + 2.1, [m - 1.85, m + 1.85, 5.4], 1.6, 5, LIKE, { h: 5.45, host });
      if (what === 'stairs') { chamber([F.P(m - 1.9, -6.6), F.P(m + 1.9, -6.6), F.P(m + 1.9, -1.6), F.P(m - 1.9, -1.6)], { h: 5.45, wall: { mat: 'brick', e: [seed, 0, RECORDED, tone] }, floor: SLABS, ceil: { kind: 'flat' }, doors: [{ p: F.P(m, -1.6), w: 3.7, h1: 5.4 }], kind: 'theatre-stairs', host }); R.climb(F.P(m, -2.5), [-F.n[0], -F.n[1]], 3.74, 4, [seed, 2, RECORDED, 0]); }
      band(F, 'brick', 6.4, 11.8, o(7.3, 10.9, 3.2), e); archHead(F, 'brick', m - 1.6, m + 1.6, 10.9 - 1.6, e, 0.01);
      band(F, 'brick', 11.8, TOP, o(13.2, 14.9, 1.3, 0.5), e);
      for (const h of [6.4, 11.8, TOP]) B.ledge(F, 'brick', 0, w, h - 0.35, h, 0.28, [seed, 0, LIKE, 60]);
      box(M, 'brick', T, F.P(0, 0.05), 0, 0.8, 0.4, TOP - 0.3, F.ang, [seed, 0, LIKE, 70], 'top');
      // The seats: a walk half way up, stairs between the wedges, a covered walk along the top; open over the corridor's end.
      const ring = (r0, r1, h0, h1, mat, cut) => {
        if (cut && k === 11) return;
        const top = cut ? clipX([loc(r1, k), loc(r1, k + 1), loc(r0, k + 1), loc(r0, k)], k) : [loc(r1, k), loc(r1, k + 1), loc(r0, k + 1), loc(r0, k)]; let a = loc(r0, k), b = loc(r0, k + 1);
        if (cut && k === 10) { const t = (-HALF - a[0]) / (b[0] - a[0]); if (t < 1) b = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; } if (cut && k === 12) { const t = (HALF - a[0]) / (b[0] - a[0]); if (t > 0) a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
        const S = side(th(...b), th(...a)); if (r0 === 11 && k % 4 === 1) { const m = S.L / 2; flat(S, mat, 0, m - 0.6, h0, h1, [seed, 0, LIKE, 0]); flat(S, mat, m + 0.6, S.L, h0, h1, [seed, 0, LIKE, 0]); } else flat(S, mat, 0, S.L, h0, h1, [seed, 0, LIKE, 0]); if (top.length > 2) fan(top.map((p) => th(...p)), h1, mat === 'marble' ? 'marble' : 'slabs', [seed, 2, LIKE, 0]);
      };
      let r = 13, h = 1.1;
      ring(11, 13, 0, 1.1, 'ashlar', true);
      const c = pt(12, k + 0.5), d = unit(TH, c), P = (x) => [TH[0] + d[0] * x, TH[1] + d[1] * x], ang = Math.atan2(d[0], -d[1]), wedge = k % 4 === 1;
      if (wedge) R.steps(P(9.75), d, 1.2, 4, 0.3, 0.255, [seed, 2, LIKE, 0], 'marble', 0.08, true, M);
      for (let j = 0; j < ROWS; j++) { const r1 = r + (j === 13 ? 1.5 : 0.76), h1 = h + 0.42; if (wedge) box(M, 'slabs', T, P(r * Math.cos(Math.PI / (2 * BAYS)) - 0.19), h, 1.1, 0.38, 0.21, ang, [40, 2, LIKE, 0], 'all'); ring(r, r1, h, h1, j < 3 ? 'marble' : 'ashlar', j < CUT); r = r1; h = h1; }
      if (wedge) box(M, 'slabs', T, P(r * Math.cos(Math.PI / (2 * BAYS)) - 0.19), h, 1.1, 0.38, 0.21, ang, [40, 2, LIKE, 0], 'all');
      ring(r, OUT - 0.5, h, h + 0.42, 'ashlar');
      const inner = OUT - 4, hi = h + 0.42; column(pt(inner, k + 0.5), hi, TOP - 1.2 - hi, 0.24, [seed, 0, GUESS, MARBLE], 6);
      { const S = side(pt(inner, k + 1), pt(inner, k)); flat(S, 'plaster-out', 0, S.L, TOP - 1.2, TOP - 0.7, [seed, 0, GUESS, 0]); const W = side(pt(OUT - 0.5, k + 1), pt(OUT - 0.5, k)); flat(W, 'plaster-in', 0, W.L, hi, TOP, [WHITE, 1, GUESS, 0], 0, 0.35); }
      q('roof', [at3(inner - 0.4, k, TOP - 0.8), at3(inner - 0.4, k + 1, TOP - 0.8), at3(OUT + 0.3, k + 1, TOP + 0.3), at3(OUT + 0.3, k, TOP + 0.3)].reverse(), [0, 0, 1], [[0, 0], [5, 0], [5, 4], [0, 4]], [seed, 2, GUESS, 0]);
    }
    fan(ccw([...Array.from({ length: BAYS + 1 }, (_, k) => pt(11.1, k)), th(11.1, 0.6), th(-11.1, 0.6)]), 0.08, 'marble', [seed, 2, RECORDED, 0]);
    // The corridor: a first part as wide as its arch, then narrower under the seats, marble below, a vault with white stucco above;
    // where it ends the seats are cut away on both sides.
    { const d = door(th(0, -35.7), th.v, HALF * 2, 3, { arch: true }), marble = { mat: 'marble', e: [30, 0, RECORDED, 0] }; chamber(th.box(-1.85, -39.5, 1.85, -36), { h: 3.55, wall: marble, floor: MARBLES, ceil: { kind: 'barrel', across: true, rise: 1.85 }, doors: [d], open: [0], kind: 'theatre-way', host }); chamber(th.box(-HALF, -36, HALF, -RC), { h: 1.7, wall: marble, floor: MARBLES, ceil: { kind: 'barrel', across: true, rise: 1.3 }, open: [0, 2], kind: 'theatre-way', host }); R.level('marble', th.box(-HALF, -RC, HALF, -10.8), 0.05, [40, 2, RECORDED, 0]); }
    { const y = RC * Math.cos(Math.PI / (2 * BAYS)), F = side(th(HALF, -y), th(-HALF, -y)); M.at(...F.P(1)); face(F, 'ashlar', 0, 1.1 + CUT * 0.42, [{ s0: 0, s1: 2 * HALF, h0: 0, h1: 3, r: 0.02, fill: 'pass', arch: true }], [seed, 0, RECORDED, 0]); }
    for (const s of [-1, 1]) { const Y = (r) => -Math.sqrt(r * r * 0.9953 - HALF * HALF); let r = 11, h = 1.1; for (let j = -1; j < CUT; j++) { const r1 = j < 0 ? 13 : r + 0.76, A = th(s * HALF, Y(r)), Z = th(s * HALF, Y(r1) - 0.02), S = s < 0 ? side(Z, A) : side(A, Z); M.at(...A); flat(S, 'ashlar', 0, S.L, 0, h, [seed, 0, RECORDED, 0]); r = r1; h += 0.42; } }
    // The ends of the seats, and the passages to the orchestra.
    for (const sg of [1, -1]) { const S = sg > 0 ? side(th(OUT, 0), th(11, 0)) : side(th(-11, 0), th(-OUT, 0)), xr = (r) => (sg > 0 ? OUT - r : r - 11), part = (a, b, h) => flat(S, 'brick', Math.min(xr(a), xr(b)), Math.max(xr(a), xr(b)), 0, h, e); let r = 13, h = 1.1; M.at(...S.P(5)); part(11, 13, 1.1); for (let j = 0; j < ROWS; j++) { const r1 = r + (j === 13 ? 1.5 : 0.76); h += 0.42; part(r, r1, h); r = r1; } part(r, OUT, TOP); }
    // The stage, and the building behind it: two orders of columns on its front.
    X.prism([th(-20, 1.9), th(20, 1.9), th(20, 5), th(-20, 5)], 0, 1.3, 'marble', [seed, 0, LIKE, 0], 'wood');
    const S = [th(-24, 5), th(24, 5), th(24, 10.6), th(-24, 10.6)], Sf = side(S[0], S[1]), es = [90, 0, GUESS, 0];
    for (const i of [1, 2, 3]) flat(side(S[i], S[(i + 1) % 4]), 'brick', 0, side(S[i], S[(i + 1) % 4]).L, 0, 13.4, [seed, 0, LIKE, tone]);
    band(Sf, 'marble', 0, 13.4, [[-9, 2.2, 4.6], [0, 3, 5.4], [9, 2.2, 4.6]].map(([c, w, h1]) => ({ s0: 24 + c - w / 2, s1: 24 + c + w / 2, h0: 1.3, h1: 1.3 + h1, r: 1, fill: 'dark' })), es);
    for (const [h0, h, r] of [[1.3, 5.4, 0.3], [7.4, 4.4, 0.25]]) { for (let k = 0; k < 14; k++) column(Sf.P(24 - 18.2 + 2.8 * k + (k % 2 ? -0.5 : 0.5), 1), h0, h, r, [90, 0, GUESS, MARBLE], 7); X.prism([Sf.P(4.6, 1.5), Sf.P(4.6, 0), Sf.P(43.4, 0), Sf.P(43.4, 1.5)], h0 + h, h0 + h + 0.65, 'marble', es); }
    roof(S, { eave: 13.4, slope: 0.3, most: 9, e: [seed, 2, GUESS, 0], over: 0.4 });
    // Posts of travertine before it; the two fountains at its sides.
    for (let k = 5; k <= BAYS - 5; k += 0.5) { if (Math.abs(k - 11.5) < 0.4) continue; const c = pt(OUT + 1.9, k); if ([GROUND.fountainE, GROUND.fountainW].some((r) => inRing(c, shut(grow(r, 0.4))))) continue; M.at(...c); box(M, 'marble', T, c, 0, 0.32, 0.32, 0.85, th.ang, [60, 0, RECORDED, 0], 'top'); }
    for (const r of [GROUND.fountainE, GROUND.fountainW]) { const y = ccw(r), i = shrink(y, 0.24); M.at(...y[0]); y.forEach((a, k) => { const F = side(a, y[(k + 1) % y.length]); flat(F, 'marble', 0, F.L, 0, 0.95, [40, 0, RECORDED, 0]); }); fan(y, 0.95, 'marble', [40, 2, RECORDED, 0]); fan(i, 0.97, 'water', [40, 2, RECORDED, 0]); }
    // Where one can climb: the seats, but not over the corridor and the shops.
    const arcs = (r, l) => l.map((k) => loc(r, k)), ks = Array.from({ length: BAYS + 1 }, (_, k) => k), sector = [[shut([...arcs(33.4, ks), ...arcs(9.6, ks.toReversed())])]];
    for (const p of diff(sector, [[shut([[-1.45, -40], [1.45, -40], [1.45, -9], [-1.45, -9]])]])) X.climb.push(open(p[0]).map((v) => th(...v)));
  }

  // ================================================================== the Square of the Guilds
  /** 61 offices of shippers and traders in a double walk of plastered brick columns, most with a mosaic before them that says who
   * they were (about AD 190 to 210); in the middle a temple among plants. */
  function guilds() {
    const seed = 60, X0 = -41.5, X1 = 43, Y0 = 16.2, Y1 = 123, room = 4.4, D = 8.6, wall = 6.2, step = 0.25, i0 = X0 + room + D, i1 = X1 - room - D, j1 = Y1 - room - D, long = j1 - Y0, wide = i1 - i0, host = 'corporations';
    M.at(...th(0, 70)); fan(th.box(i0, Y0, i1, j1), 0.03, 'garden', [seed, 2, LIKE, 0]);
    const o = { h: 5, r: 0.3, rows: 2, sure: RECORDED, floorMat: 'slabs', slope: 0.2, wallH: null, ends: false, step, seed }, g = long / 23, gn = wide / 15, cols = Array.from({ length: 24 }, (_, k) => k * g), colsN = [0, D / 2, ...Array.from({ length: 16 }, (_, k) => D + k * gn), D * 1.5 + wide, 2 * D + wide];
    const sides = [[th(i1, j1), th(i1, Y0), cols, (m) => [m, long - (m - 0.5) * g], 23, g], [th(i0 - D, j1), th(i1 + D, j1), colsN, (m) => [23 + m, D + wide - (m - 0.5) * gn], 15, gn], [th(i0, Y0), th(i0, j1), cols, (m) => [38 + m, long - (m - 0.5) * g], 23, g]];
    for (const [a, b, c] of sides) X.walkway(a, b, D, { ...o, cols: c });
    X.walkway(th(X1 - room, Y0), th(X0 + room, Y0), Y0 - 11.4, { ...o, rows: 1, h: 5.6, r: 0.32, gap: 3.4, wallH: 7, ends: true, stone: MARBLE, doors: [31, -31].map((x) => ({ s0: X1 - room - x - 1.2, s1: X1 - room - x + 1.2, h1: 3.4 })) });
    // Behind the walk store rooms, shut but for a few doors, a plain wall to the street.
    for (const r of [[X0, Y0 - 4.8, X0 + room, Y1], [X1 - room, Y0 - 4.8, X1, Y1], [X0 + room, Y1 - room, X1 - room, Y1]]) {
      const c = th.box(...r); M.at(...c[0]);
      c.forEach((a, i) => { const F = side(a, c[(i + 1) % 4]), inner = (r[0] === X0 && i === 1) || (r[0] === X1 - room && i === 3) || (r[0] === X0 + room && i === 0), m = Math.round(F.L / 4.6), w = F.L / m; band(F, inner ? 'plaster-out' : 'brick', 0, wall + 1.2, inner ? Array.from({ length: m }, (_, k) => k).filter((k) => k % 4 === 2).map((k) => ({ s0: w * (k + 0.5) - 0.7, s1: w * (k + 0.5) + 0.7, h0: step, h1: 2.9, r: 0.4, fill: 'boards' })) : [], inner ? [57, 0, LIKE, 0] : [seed, 0, LIKE, 120]); });
      roof(c, { eave: wall + 1.2, slope: 0.3, e: [seed, 2, LIKE, 0], over: 0.3 });
    }
    // The offices: number by number from the theatre round to the theatre, east, north, west. The picture's top lies to the wall.
    for (const [a, b, , of, n, gap] of sides) {
      const F = side(a, b), inn = [-F.n[0], -F.n[1]];
      for (let m = 1; m <= n; m++) {
        const [no, s] = of(m), pic = MOSAICS[no], w = Math.min(gap - 0.62, 3.4), p = F.P(s, -0.72), die = at(p, 5), h = 0.27; M.at(...p);
        if (pic) mosaic(pic.w > w ? { ...pic, black: pic.black } : pic, F.P(s, -0.72 - (3.45 - pic.h) / 2), F.d, inn, h); else if (die < 0.72) mosaic({ w, h: 3, black: plain(w, 3, die / 0.72) }, F.P(s, -0.95), F.d, inn, h, LIKE);
        R.record(pic ? `office-${no}` : 'office', [F.P(s - gap / 2, -0.4), F.P(s + gap / 2, -0.4), F.P(s + gap / 2, -D + 0.05), F.P(s - gap / 2, -D + 0.05)], host);
        // A band of marble between two, screens of wood behind it: these, and what stands behind them, are ours.
        laid(figures.rect(-0.16, 0, 0.16, 3.9), F.P(s - gap / 2, -0.7), F.d, inn, 0.26, 'marble', [40, 2, RECORDED, 0]);
        const Q = (x, y) => F.P(s + x, -y); I.at(...Q(0, 6.5)); if (at(p, 6) < 0.8) box(I, 'wood', T, Q(-gap / 2, 6.72), step, 0.07, 3.6, 2.1, F.ang, [60, 0, GUESS, 0], 'all');
        if (die < 0.55) { const c = Q(0.1, 6.5); block('wood', c, 1.3, 0.65, step + 0.72, 0.06, F.ang, seedAt(c)); for (const x of [-0.55, 0.55]) block('wood', Q(0.1 + x, 6.5), 0.08, 0.5, step, 0.72, F.ang, 70); block('wood', Q(0.1, 7.3), 0.42, 0.42, step, 0.46, F.ang, 90); block('cloth', Q(0.3, 6.45), 0.3, 0.22, step + 0.78, 0.03, F.ang, 200); put('pot', Q(-0.3, 6.6), step + 0.78, seedAt(c, 4), GUESS, 0.6); }
        if (die > 0.4) for (let k = 0; k < 4; k++) put(die > 0.7 ? 'amphora' : 'sack', Q(gap / 2 - 0.5, 5.4 + k * 0.62), step, seedAt(p, 20 + k));
      }
    }
    const u = unit([227, 239.5], [216.5, 257]), w = [u[1], -u[0]], f = [231.8 - u[0] * 3.4, 242.7 - u[1] * 3.4];
    X.temple({ edge: [[f[0] - w[0] * 5.65, f[1] - w[1] * 5.65], [f[0] + w[0] * 5.65, f[1] + w[1] * 5.65]], D: 25.5, H: 2.2, n: 4, more: 1, col: 7.2, r: 0.4, cella: 6.6, seed: 150 });
    for (let k = 0; k < 9; k++) for (const x of [i0 + 5, i1 - 5]) { const p = th(x + (k % 2 ? 1.2 : -1.2), Y0 + 9 + k * 9.4); M.at(...p); if (k % 3 === 1) { box(M, 'marble', T, p, 0, 0.8, 0.8, 1.3, th.ang, [20, 0, LIKE, 0], 'top'); lathe(M, 'marble', T, p, 1.3, [[0.24, 0], [0.2, 0.9], [0.3, 1.3], [0.1, 1.5], [0.13, 1.7], [0.01, 1.85]], 6, [20, 2, GUESS, 0]); } else B.tree(p, k % 2 ? 'fruit' : 'cypress', GUESS); }
  }
}
