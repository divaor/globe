// Ostia in 3D, step 2 (Phase 6, docs/pompeii-3d-plan.md): the ground each building of about AD 200 stands on. Where the walls are
// mapped the plots follow them; where nothing is mapped the lanes, the blocks and the plots are ours, by rule. Every plot comes
// out convex, so that its roof can be worked out edge by edge (roofs.mjs). Used by build-plan.mjs.
import { hash, inMP, mpArea, ringArea, segDist } from '../geom.mjs';

/** The streets of the parts that aren't dug out: imagined, most of them the known ones carried on in the way they were going, to
 * the river, to the town wall, to the next street. Half as wide as (m), and the line. */
export const LANES = [
  // On to the river.
  [2.4, [[-262, 42], [-298, 104]]], [2.2, [[-220, 15], [-258, 118]]], [2.4, [[-170, 80], [-214, 148]]], [2, [[-118, 152], [-140, 192]]], [3.5, [[-87, 148], [-120, 203]]], [2, [[-40, 118], [-86, 214]]], [2, [[-15, 158], [-56, 230]]],
  [2.4, [[5, 228], [-12, 252]]], [2.6, [[80, 268], [62, 284]]], [2.6, [[228, 348], [214, 374]]], [2.4, [[265, 322], [236, 388]]], [2.4, [[345, 325], [300, 424]]],
  // The north-east, by the Porta Romana.
  [2.6, [[452, 274], [376, 446]]], [2.6, [[504, 304], [440, 480]]], [2.2, [[318, 384], [406, 378], [472, 392], [580, 442]]],
  // Round the Four Temples to the Mithraeum of the Seven Spheres.
  [1, [[181.5, 160], [174.3, 159.5], [169.8, 173.2], [186.6, 182.9]]],
  // The south-east, to the wall.
  [2.6, [[424, 254], [470, 160], [548, 0]]], [2.6, [[506, 304], [566, 186], [634, 40]]], [2.6, [[252, 62], [318, -62], [340, -106]]], [2.4, [[262, -35], [318, -62]]],
  [2.6, [[318, 26], [430, 82], [506, 86], [596, 126], [690, 196]]], [2.2, [[268, 72], [318, 26], [300, -28]]], [2.2, [[410, 84], [452, -40]]],
  // The south, between the Cardo and the wall.
  [2.4, [[75, -200], [58, -278]]], [2.4, [[-22, -155], [18, -222], [40, -292]]], [2.6, [[-196, -258], [-116, -256], [2, -230], [66, -240]]], [2.2, [[-116, -256], [-104, -336]]], [2, [[18, -222], [-40, -170]]], [2.2, [[-40, -240], [-28, -330]]],
  // The west, to the Imperial Palace and the sea.
  [3, [[-385, -40], [-452, -44], [-498, -72], [-508, -128], [-560, -250]]], [2.4, [[-355, -172], [-440, -182], [-530, -178]]], [2.4, [[-386, -174], [-394, -292]]], [2.2, [[-440, -44], [-440, -182], [-452, -296]]],
  [2.2, [[-404, -42], [-424, 84]]], [2.2, [[-456, -46], [-476, 70]]], [2, [[-392, 30], [-300, 104]]],
];

const shut = (r) => (!r.length || Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) < 1e-6 ? r : [...r, r[0]]), open = (r) => (Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) < 1e-6 ? r.slice(0, -1) : r);
export const middle = (r) => { let x = 0, y = 0, a = 0; const q = shut(r); for (let i = 1; i < q.length; i++) { const k = q[i - 1][0] * q[i][1] - q[i][0] * q[i - 1][1]; a += k; x += (q[i - 1][0] + q[i][0]) * k; y += (q[i - 1][1] + q[i][1]) * k; } return a ? [x / (3 * a), y / (3 * a)] : r[0]; };
/** The smallest box round a ring: its middle, the way its long side runs, how long and how wide. */
export function boxOf(ring) {
  let best = null;
  const r = shut(ring);
  for (let i = 1; i < r.length; i++) {
    const L = Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
    if (L < 0.8) continue;
    const u = [(r[i][0] - r[i - 1][0]) / L, (r[i][1] - r[i - 1][1]) / L];
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of r) { const a = x * u[0] + y * u[1], b = -x * u[1] + y * u[0]; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const s = (a1 - a0) * (b1 - b0);
    if (!best || s < best.s - 0.01) best = { s, u, a0, a1, b0, b1 };
  }
  if (!best) return null;
  let { u, a0, a1, b0, b1 } = best;
  if (b1 - b0 > a1 - a0) { u = [-u[1], u[0]]; [a0, a1, b0, b1] = [b0, b1, -a1, -a0]; }
  const v = [-u[1], u[0]];
  return { c: [(u[0] * (a0 + a1) + v[0] * (b0 + b1)) / 2, (u[1] * (a0 + a1) + v[1] * (b0 + b1)) / 2], u, v, L: a1 - a0, W: b1 - b0, a0, b0 };
}
/** A ring (open, counter-clockwise) without the corners that bend by less than `d` metres. */
export function tidy(ring, d = 0.25) {
  let r = open(ring);
  if (ringArea(shut(r)) < 0) r = r.toReversed();
  for (let again = true; again && r.length > 3;) {
    again = false;
    let at = -1, least = d;
    for (let i = 0; i < r.length; i++) { const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length], k = segDist(r[i], a, b).d; if (k < least) { least = k; at = i; } }
    if (at >= 0) { r.splice(at, 1); again = true; }
  }
  return r;
}
const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
export const isConvex = (r) => r.every((p, i) => turn(r[(i + r.length - 1) % r.length], p, r[(i + 1) % r.length]) > -1e-6);

/** Cuts ground into plots. tools: {inter, diff}: polygon-clipping, made safe (build-plan.mjs); walls: the mapped walls' pieces. */
export function plotter({ inter, diff, bufferLine }, walls) {
  const far = 2000, half = (p, u, side) => { const v = [-u[1], u[0]]; return [[shut([[p[0] - v[0] * far, p[1] - v[1] * far], [p[0] + v[0] * far, p[1] + v[1] * far], [p[0] + v[0] * far + u[0] * far * side, p[1] + v[1] * far + u[1] * far * side], [p[0] - v[0] * far + u[0] * far * side, p[1] - v[1] * far + u[1] * far * side]])]]; };
  /** Two sides of a cut across u at p. */
  const cut = (poly, p, u) => [-1, 1].flatMap((s) => inter([poly], half(p, u, s)));
  /** How much mapped wall runs along a cut (m): the plots part where walls stand. */
  const along = (p, v, reach) => {
    let s = 0;
    for (const [a, b] of walls) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      if (Math.abs(d[0] * v[1] - d[1] * v[0]) > 0.12) continue;
      const m = [(a[0] + b[0]) / 2 - p[0], (a[1] + b[1]) / 2 - p[1]];
      if (Math.abs(m[0] * v[1] - m[1] * v[0]) < 0.6 && Math.abs(m[0] * v[0] + m[1] * v[1]) < reach + L / 2) s += L;
    }
    return s;
  };
  /** Cuts a piece of ground across its length, now and then along it, until what is left is as large as `size(middle)` says: {long,
   * area, wide}; `lane`: {area, w} for lanes between blocks larger than that. Returns the plots' rings; the lanes go into `made`. */
  function cutUp(poly, size, made = null, lane = null, depth = 0) {
    const ring = tidy(poly[0]);
    if (ring.length < 3 || depth > 14) return [];
    const a = mpArea([poly]), box = boxOf(ring);
    if (!box || a < 14) return [];
    const { c, u, v, L, W } = box, want = size(c), chance = hash(c[0], c[1], 2);
    // Round something that stands in its middle: cut through that.
    const hole = poly.slice(1).find((h) => Math.abs(ringArea(h)) > 6);
    if (hole) return cut(poly, middle(hole), u).flatMap((p) => cutUp(p, size, made, lane, depth + 1));
    if (lane && a > lane.area && L > 70) {
      const p = [c[0] + u[0] * (chance - 0.5) * L * 0.2, c[1] + u[1] * (chance - 0.5) * L * 0.2], line = [[p[0] - v[0] * W, p[1] - v[1] * W], [p[0] + v[0] * W, p[1] + v[1] * W]], strip = bufferLine(line, lane.w);
      made.push({ line, mp: inter([poly], strip) });
      return diff([poly], strip).flatMap((q) => cutUp(q, size, made, lane, depth + 1));
    }
    const fine = isConvex(ring) || a / Math.abs(ringArea(shut(hull(ring)))) > 0.985;
    if (L > want.long * 1.35 || a > want.area * 1.5) {
      // The best of the places near the middle: along a mapped wall if there is one, else a little to one side.
      let at = c, best = -1;
      for (let k = -0.17; k <= 0.171; k += 0.02) { const p = [c[0] + u[0] * L * k, c[1] + u[1] * L * k], s = along(p, v, W / 2) + (1 - Math.abs(k - (chance - 0.5) * 0.24) * 6) * W * 0.1; if (s > best) { best = s; at = p; } }
      return cut(poly, at, u).flatMap((p) => cutUp(p, size, null, null, depth + 1));
    }
    if (!fine) {
      // An inner corner: on along one of its two sides, whichever leaves the better pieces.
      let best = null;
      ring.forEach((p, i) => {
        const p0 = ring[(i + ring.length - 1) % ring.length], p1 = ring[(i + 1) % ring.length];
        if (turn(p0, p, p1) > -1e-6) return;
        for (const q of [p0, p1]) {
          const l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, d = [(p[0] - q[0]) / l, (p[1] - q[1]) / l], parts = cut([shut(ring)], p, [-d[1], d[0]]);
          if (parts.length < 2) continue;
          const s = Math.min(...parts.map((k) => mpArea([k]))) + 0.2 * Math.min(...parts.map((k) => { const b = boxOf(tidy(k[0])); return b ? b.W * b.W : 0; }));
          if (!best || s > best.s) best = { s, parts };
        }
      });
      if (best) return best.parts.flatMap((p) => cutUp(p, size, null, null, depth + 1));
    }
    const r = isConvex(ring) ? ring : tidy(hull(ring));
    return [r];
  }
  return { cutUp, cut };
}
export function hull(pts) {
  const S = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), side = (l) => { const o = []; for (const p of l) { while (o.length > 1 && turn(o.at(-2), o.at(-1), p) <= 0) o.pop(); o.push(p); } o.pop(); return o; };
  return [...side(S), ...side(S.toReversed())];
}
/** Whether a plan point lies in any of some polygons, quickly: by a grid of boxes. */
export function finder(list, cell = 20) {
  const map = new Map(), key = (i, j) => i * 100003 + j;
  list.forEach((mp, n) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of mp) for (const [x, y] of p[0]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) for (let j = Math.floor(y0 / cell); j <= Math.floor(y1 / cell); j++) { const k = key(i, j); (map.get(k) ?? map.set(k, []).get(k)).push(n); } });
  return (p) => { for (const n of map.get(key(Math.floor(p[0] / cell), Math.floor(p[1] / cell))) ?? []) if (inMP(p, list[n])) return n; return -1; };
}
export { shut, open };
