// Ostia in 3D, step 4 (Phase 6, docs/pompeii-3d-plan.md): what its people need of the town, noted down while it is drawn: the shops
// with their openings, where each keeper stands and when they are open, the street doors, the bakeries' mills, the oil lamps; and a
// picture of the ground, a metre to the square, that says how much of the sky it sees and how much of the lamps' light reaches it.
// None of it is recorded: which shop sold what, the hours and the lamps are ours, after Pompeii's and what other towns of the time
// tell. Used by build-plan.mjs, houses.mjs, fill.mjs, rooms.mjs, places.mjs.
import { hash } from '../geom.mjs';
import { share } from './skylight.mjs';

const r2 = (v) => Math.round(v * 100) / 100, at = (p, k) => hash(p[0], p[1], k);
/** The Sun's hours on 5 July at Ostia (sun.ts gives the same to a few minutes): up at about 4:40, down at about 19:30. */
export const DAWN = 4.67, DUSK = 19.5;

/** When a shop's boards come down and go up again, on a long day in July. */
export function hoursOf(kind, p) {
  const a = at(p, 201), b = at(p, 202);
  if (kind === 'bakery') return [r2(3.9 + 0.5 * a), r2(15 + 1.5 * b)];
  if (kind === 'bar') return [r2(6.2 + 1.8 * a), r2(b < 0.34 ? 17.8 + 1.5 * a : 20.6 + 3.1 * (b - 0.34) / 0.66)];
  if (kind === 'workshop') return [r2(5 + a), r2(16 + 2 * b)];
  return [r2(5.2 + 1.1 * a), r2(17 + 1.8 * b)];
}

/** The notes. A front F has P(s, t): s metres along it, t out of it, and n, which way out is. */
export function ledger() {
  const shops = [], boards = [], doors = [], great = [], mills = [], lamps = [], inward = (F) => Math.atan2(-F.n[1], -F.n[0]);
  /** An oil lamp at p, h metres up; kind: 'door' | 'bar' | 'baker'. */
  const lamp = (p, h, from, till, kind) => lamps.push({ p, h, from: r2(from), till: r2(till), kind });
  return {
    shops, boards, doors, great, mills, lamps, lamp,
    /** A shop behind an opening of F, [s0, s1, how high], the room beginning `r` behind the front: trade as rooms.mjs has it. */
    shop(F, open, r, trade, post) {
      const m = (open[0] + open[1]) / 2, p = F.P(m, 0), kind = trade === 'bar' ? 'bar' : trade === 'mill' || (trade === 'food' && at(p, 203) < 0.24) ? 'bakery' : trade === 'craft' ? 'workshop' : 'shop', hours = hoursOf(kind, p), w = open[1] - open[0];
      shops.push({ at: p.map(r2), face: r2(inward(F)), kind, w: r2(w), h: r2(open[2]), in: r2(r - 0.18), hours, post: post.map(r2) });
      // A lamp or two hang in a bar's opening, one in a baker's, who starts long before the Sun.
      if (kind === 'bar' && hours[1] > DUSK + 0.4) for (const s of w > 3 ? [-0.27, 0.27] : [0]) lamp(F.P(m + s * w, -r - 0.3), 2.3, DUSK - 0.15 + 0.3 * at(p, 204), hours[1], 'bar');
      if (kind === 'bakery') lamp(F.P(m + 0.2 * w, -r - 0.3), 2.3, hours[0] - 0.8, DAWN + 0.15 + 0.2 * at(p, 205), 'baker');
      return hours;
    },
    /** An opening with nothing of ours behind it: only its boards. */
    board(F, open, r) { const p = F.P((open[0] + open[1]) / 2, 0); boards.push({ at: p.map(r2), face: r2(inward(F)), kind: 'shop', w: r2(open[1] - open[0]), h: r2(open[2]), in: r2(r - 0.18), hours: hoursOf('shop', p) }); },
    /** A street door, s metres along F; rich: of a great house. */
    door(F, s, rich = false, half = 0.7) {
      const p = F.P(s, 0), d = [...p.map(r2), r2(inward(F))];
      (rich ? great : doors).push(d);
      if (rich || at(p, 206) < 0.16) lamp(F.P(s + half + 0.3, 0.14), 1.95, DUSK - 0.1 + 0.4 * at(p, 207), rich ? 21.2 + 1.1 * at(p, 208) : 20.7 + 1.2 * at(p, 208), 'door');
    },
    mill(p, hours) { mills.push({ at: p.map(r2), hours }); },
  };
}

// ================================================================== the ground's light
const KINDS = ['door', 'bar', 'baker'], CELL = 1, REACH = 17;
/** The picture: for each square of the box [x0, y0, x1, y1] (rows from the north) the square root of the sky's share near the
 * ground, then of the light of the lamps by doors, in bars and at bakers', all alight. walls: everything that stands, as lists of
 * parts; map: the heights of skylight.mjs. */
export function groundLight([x0, y0, x1, y1], map, height, walls, lamps) {
  const W = Math.round((x1 - x0) / CELL), H = Math.round((y1 - y0) / CELL), out = Buffer.alloc(W * H * 4);
  // Where a wall stands at eye level, on squares of half a metre: a lamp's light stops there.
  const G = 0.5, gw = Math.round((x1 - x0) / G), gh = Math.round((y1 - y0) / G), solid = new Uint8Array(gw * gh), EYE = 1.5;
  for (const p of walls) if (p.layer !== 'now' && !['dark', 'cloth', 'tree', 'column', 'water'].includes(p.mat)) for (let i = 0; i < p.idx.length; i += 3) {
    const v = [0, 1, 2].map((k) => { const q = p.idx[i + k] * 3; return [p.pos[q] + p.ox, -(p.pos[q + 2] - p.oy), p.pos[q + 1] + (p.oh ?? 0)]; }), c = [];
    for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if ((a[2] > EYE) !== (b[2] > EYE)) { const t = (EYE - a[2]) / (b[2] - a[2]); c.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
    if (c.length < 2) continue;
    const L = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]), n = Math.max(1, Math.ceil(L / 0.25));
    for (let k = 0; k <= n; k++) { const gx = Math.floor((c[0][0] + ((c[1][0] - c[0][0]) * k) / n - x0) / G), gy = Math.floor((c[0][1] + ((c[1][1] - c[0][1]) * k) / n - y0) / G); if (gx >= 0 && gy >= 0 && gx < gw && gy < gh) solid[gy * gw + gx] = 1; }
  }
  const stops = (x, y) => { const gx = Math.floor((x - x0) / G), gy = Math.floor((y - y0) / G); return gx < 0 || gy < 0 || gx >= gw || gy >= gh || solid[gy * gw + gx] === 1; };
  // The sky, for every two metres.
  for (let j = 0; j < H; j += 2) for (let i = 0; i < W; i += 2) {
    const x = x0 + (i + 1) * CELL, y = y1 - (j + 1) * CELL, s = height(map, x, y) > 1.5 ? 0.17 : share(map, x, y, 0.4, [0, 0, 1]), v = Math.round(255 * Math.sqrt(Math.min(1, s)));
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (i + a < W && j + b < H) out[((j + b) * W + i + a) * 4] = v;
  }
  // The lamps: as the square of the distance, as far as it goes before a wall (and half a metre into it, so that its face has it).
  const sum = new Float32Array(W * H * 3);
  for (const l of lamps) {
    const c = KINDS.indexOf(l.kind), i0 = Math.floor((l.p[0] - x0) / CELL), j0 = Math.floor((y1 - l.p[1]) / CELL), R = REACH / CELL;
    for (let j = Math.max(0, j0 - R); j <= Math.min(H - 1, j0 + R); j++) for (let i = Math.max(0, i0 - R); i <= Math.min(W - 1, i0 + R); i++) {
      const dx = x0 + (i + 0.5) * CELL - l.p[0], dy = y1 - (j + 0.5) * CELL - l.p[1], d = Math.hypot(dx, dy);
      if (d > REACH) continue;
      // (To five places in the square, so that a shadow's edge is soft.)
      let free = 0;
      for (const [ox, oy] of [[0, 0], [0.38, 0.38], [-0.38, 0.38], [0.38, -0.38], [-0.38, -0.38]]) { const ex = dx + ox, ey = dy + oy, e = Math.hypot(ex, ey); let t = 0.45; while (t < e - 0.6 && !stops(l.p[0] + (ex / e) * t, l.p[1] + (ey / e) * t)) t += 0.3; if (t >= e - 0.6) free += 0.2; }
      if (free) sum[(j * W + i) * 3 + c] += free * ((l.h * l.h) / (d * d + l.h * l.h)) * Math.min(1, (REACH - d) / 5);
    }
  }
  for (let k = 0; k < W * H; k++) for (let c = 0; c < 3; c++) out[k * 4 + 1 + c] = Math.round(255 * Math.sqrt(Math.min(1, sum[k * 3 + c])));
  return { bytes: out, at: [x0, -y1], size: [W, H], cell: CELL };
}
/** The lamps as the viewer has them: x, z, how high, alight from, till, which of the picture's three. */
export const lampList = (lamps) => lamps.map((l) => [r2(l.p[0]), r2(-l.p[1]), r2(l.h), l.from, l.till, KINDS.indexOf(l.kind)]);
