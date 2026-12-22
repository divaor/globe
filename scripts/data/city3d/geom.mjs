// 2D geometry for the 3D city builder (v0.82.0), in metres on a plane: polygons as polygon-clipping MultiPolygons
// ([[ring, ...holes], ...], rings as [[x, y], ...]), buffers around lines, clipping lines to polygons, distances.
import pc from 'polygon-clipping';

// polygon-clipping can trip over nearly coincident edges; snapping the points to a grid first (a millimetre, then a
// centimetre) gets it through.
const snap = (g, q) => (typeof g[0] === 'number' ? [Math.round(g[0] / q) * q, Math.round(g[1] / q) * q] : g.map((x) => snap(x, q)));
const robust = (op) => (...g) => {
  try { return op(...g); } catch {
    try { return op(...g.map((x) => snap(x, 1e-3))); } catch {
      try { return op(...g.map((x) => snap(x, 1e-2))); } catch { return op(...g.map((x) => snap(x, 5e-2))); }
    }
  }
};
export const union = robust((...g) => pc.union(...g));
export const diff = robust((a, ...b) => (b.length ? pc.difference(a, ...b) : a));
export const inter = robust((a, b) => pc.intersection(a, b));

/** A square ring around a centre, turned by `ang` (radians), `half` metres to each side. */
export function square(cx, cy, half, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([u, v]) => [cx + half * (u * c - v * s), cy + half * (u * s + v * c)]);
}

/** A polygon (MultiPolygon) `w` metres either side of a line, with rounded joints (octagons) and square-ish ends. */
export function bufferLine(pts, w) {
  const parts = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const L = Math.hypot(bx - ax, by - ay);
    if (L < 1e-6) continue;
    const nx = (-(by - ay) / L) * w, ny = ((bx - ax) / L) * w;
    parts.push([[[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny], [ax + nx, ay + ny]]]);
  }
  for (const [x, y] of pts.slice(1, -1)) {
    const ring = [];
    for (let k = 0; k <= 8; k++) { const a = ((k % 8) * Math.PI) / 4 + Math.PI / 8; ring.push([x + (w / Math.cos(Math.PI / 8)) * Math.cos(a), y + (w / Math.cos(Math.PI / 8)) * Math.sin(a)]); }
    parts.push([ring]);
  }
  return parts.length ? union(...parts) : [];
}

/** Grow (d > 0) a MultiPolygon by `d` metres: itself plus a band along each edge. Shrinking: the opposite. */
export function grow(mp, d) {
  const bands = [];
  for (const poly of mp) for (const ring of poly) for (let i = 1; i < ring.length; i++) {
    const b = bufferLine([ring[i - 1], ring[i]], Math.abs(d));
    if (b.length) bands.push(b);
  }
  if (!bands.length) return mp;
  return d > 0 ? union(mp, ...bands) : diff(mp, ...bands);
}

export function ringArea(r) { let a = 0; for (let i = 1; i < r.length; i++) a += r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1]; return a / 2; }
export function mpArea(mp) { let a = 0; for (const p of mp) { a += Math.abs(ringArea(p[0])); for (const h of p.slice(1)) a -= Math.abs(ringArea(h)); } return a; }

export function inRing(p, r) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export function inPoly(p, poly) { return inRing(p, poly[0]) && !poly.slice(1).some((h) => inRing(p, h)); }
export function inMP(p, mp) { return mp.some((poly) => inPoly(p, poly)); }

/** Distance from a point to a segment, and the closest point's parameter along it. */
export function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  let t = L2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2 : 0;
  t = Math.max(0, Math.min(1, t));
  return { d: Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy)), t };
}

/** The segments of all rings of a MultiPolygon. */
export function edges(mp) { const e = []; for (const poly of mp) for (const r of poly) for (let i = 1; i < r.length; i++) e.push([r[i - 1], r[i]]); return e; }

/** A grid index of segments, to find those near a point quickly. */
export class SegIndex {
  constructor(segs, cell = 4) {
    this.cell = cell; this.map = new Map(); this.segs = segs;
    segs.forEach(([a, b], i) => {
      const x0 = Math.floor(Math.min(a[0], b[0]) / cell), x1 = Math.floor(Math.max(a[0], b[0]) / cell);
      const y0 = Math.floor(Math.min(a[1], b[1]) / cell), y1 = Math.floor(Math.max(a[1], b[1]) / cell);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = `${x},${y}`; let l = this.map.get(k); if (!l) this.map.set(k, (l = [])); l.push(i); }
    });
  }
  /** The nearest segment within `r` metres: {d, i, t} or null. */
  near(p, r) {
    const c = this.cell, n = Math.ceil(r / c);
    const cx = Math.floor(p[0] / c), cy = Math.floor(p[1] / c);
    let best = null; const seen = new Set();
    for (let x = cx - n; x <= cx + n; x++) for (let y = cy - n; y <= cy + n; y++) for (const i of this.map.get(`${x},${y}`) ?? []) {
      if (seen.has(i)) continue; seen.add(i);
      const s = segDist(p, ...this.segs[i]);
      if (s.d <= r && (!best || s.d < best.d)) best = { d: s.d, i, t: s.t };
    }
    return best;
  }
}

/** The place `far` metres along a line from a point on it, towards `dir`, and which way the line goes there. */
export function onward(pts, from, dir, far) {
  let best = null;
  for (let i = 1; i < pts.length; i++) { const sd = segDist(from, pts[i - 1], pts[i]); if (!best || sd.d < best.d) best = { d: sd.d, i }; }
  const a = pts[best.i - 1], b = pts[best.i], ahead = (b[0] - a[0]) * dir[0] + (b[1] - a[1]) * dir[1] >= 0;
  const way = [from, ...(ahead ? pts.slice(best.i) : pts.slice(0, best.i).reverse())];
  let left = far, d = dir;
  for (let i = 1; i < way.length; i++) {
    const [p, q] = [way[i - 1], way[i]], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 1e-6) continue;
    d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
    if (left <= L) return { p: [p[0] + d[0] * left, p[1] + d[1] * left], d };
    left -= L;
  }
  const e = way.at(-1);
  return { p: [e[0] + d[0] * left, e[1] + d[1] * left], d };
}
/** The parts of a line inside a MultiPolygon, as lines. */
export function clipLine(pts, mp) {
  const E = edges(mp), out = [];
  let cur = null;
  const push = (p) => { if (!cur) out.push((cur = [p])); else cur.push(p); };
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const ts = [0, 1];
    for (const [c, d] of E) {
      const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]];
      const den = r[0] * s[1] - r[1] * s[0];
      if (Math.abs(den) < 1e-12) continue;
      const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
    }
    ts.sort((x, y) => x - y);
    for (let k = 1; k < ts.length; k++) {
      const t0 = ts[k - 1], t1 = ts[k];
      if (t1 - t0 < 1e-9) continue;
      const m = [a[0] + ((t0 + t1) / 2) * (b[0] - a[0]), a[1] + ((t0 + t1) / 2) * (b[1] - a[1])];
      const p0 = [a[0] + t0 * (b[0] - a[0]), a[1] + t0 * (b[1] - a[1])], p1 = [a[0] + t1 * (b[0] - a[0]), a[1] + t1 * (b[1] - a[1])];
      if (inMP(m, mp)) { if (!cur || Math.hypot(cur.at(-1)[0] - p0[0], cur.at(-1)[1] - p0[1]) > 1e-6) { cur = null; push(p0); } push(p1); }
      else cur = null;
    }
  }
  return out.filter((l) => l.length >= 2 && len(l) > 0.2);
}

export function len(l) { let s = 0; for (let i = 1; i < l.length; i++) s += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return s; }

/** Clip a polygon ring to an axis-aligned box (Sutherland–Hodgman; fine for any ring against a convex box). */
export function clipRingBox(ring, x0, y0, x1, y1) {
  let pts = ring.slice(0, -1);
  const clip = (inside, cut) => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const ia = inside(a), ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) out.push(cut(a, b));
    }
    pts = out;
  };
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  clip((p) => p[0] >= x0, (a, b) => lerp(a, b, (x0 - a[0]) / (b[0] - a[0])));
  if (pts.length) clip((p) => p[0] <= x1, (a, b) => lerp(a, b, (x1 - a[0]) / (b[0] - a[0])));
  if (pts.length) clip((p) => p[1] >= y0, (a, b) => lerp(a, b, (y0 - a[1]) / (b[1] - a[1])));
  if (pts.length) clip((p) => p[1] <= y1, (a, b) => lerp(a, b, (y1 - a[1]) / (b[1] - a[1])));
  return pts;
}

/** A small deterministic random number generator (mulberry32), and a hash of numbers to [0, 1). */
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function hash(...v) { let h = 2166136261; for (const x of v) { h ^= Math.floor(x * 1000) | 0; h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; }
/** Smooth 1D value noise along a wall, in [0, 1). */
export function noise1(x, seed) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i, seed) * (1 - u) + hash(i + 1, seed) * u; }
/** The way out of a MultiPolygon across its edge a→b (a unit vector). */
export function outOf(mp, a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
  return inMP([m[0] + n[0] * 0.3, m[1] + n[1] * 0.3], mp) ? [-n[0], -n[1]] : n;
}
/** A baths' swimming pool (natatio, v0.85.0): beside its exercise court C, along the court's most westerly side (the
 * longer the better, at least 10 m), out into the building (inner: where it may go) as far as it goes on, up to 8 m wide
 * and 20 m long. nat: the water; zone: it and the marble round it, open to the sky; side: the court's edge it is on. */
export function natatio(C, inner) {
  let best = null;
  for (const [a, b] of edges(C)) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 10) continue;
    const n = outOf(C, a, b);
    if (n[0] < -0.5 && (!best || -n[0] * L > -best.n[0] * best.L)) best = { a, b, n, L };
  }
  if (!best) return null;
  const { a, b, n, L } = best, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  let depth = 0;
  for (let t = 0.5; t < 20 && inMP([m[0] + n[0] * t, m[1] + n[1] * t], inner); t += 0.5) depth = t;
  if (depth <= 5) return null;
  const w = Math.min(depth - 2.2, 8), len = Math.min(L * 0.6, 20);
  const Q = (u, v) => [m[0] + d[0] * u + n[0] * v, m[1] + d[1] * u + n[1] * v];
  const rq = (u0, u1, v0, v1) => [[[Q(u0, v0), Q(u1, v0), Q(u1, v1), Q(u0, v1), Q(u0, v0)]]];
  return { nat: rq(-len / 2, len / 2, 1, 1 + w), zone: diff(inter(rq(-len / 2 - 1.6, len / 2 + 1.6, -0.2, 2 + w), inner), C), side: [a, b] };
}
