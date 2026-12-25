// Meshes for the 3D city builder (v0.82.0): walls with openings, roofs over any plan, floors, props, written to one
// binary file the viewer (src/city3d) loads as it is.
// Plan coordinates are metres east (x) and north (y), with heights (h); the file holds three.js coordinates
// (x east, y up, z south). Every vertex carries a position, a normal, a texture coordinate and four small numbers
// (ext): a seed (0-255, for colours that differ wall by wall), the face (0 outside, 1 inside, 2 top or plain, 3 the
// side of an opening), how sure we are (0 survives today, 1 excavated and recorded, 2 reconstructed from similar
// buildings, 3 imagined) and one more for the material (aux).
// A big model (the whole town, v0.83.0) is cut into tiles: `M.at(x, y)` picks the tile a building is in, and the tile's
// meshes hold positions relative to its middle (written in the index as `o`), so centimetres in 16 bits still reach.
import { ShapeUtils, Vector2 } from 'three';
import { inter, union, grow, inMP, edges, SegIndex, mpArea } from './geom.mjs';

const MAXV = 65000;

export class Meshes {
  /** grid: {x0, y0, w, h}, tiles of w by h metres from x0, y0 (v0.83.0); none for one small model. */
  constructor(grid = null) { this.parts = new Map(); this.grid = grid; this.tile = ''; this.o = [0, 0]; this.h = 0; }
  /** What is made next stands by itself round a plan point, its heights counted from `h` (Phase 4: outside the walls the
   * ground lies lower than the town's streets). */
  group(name, x, y, h) { this.tile = name; this.o = [x, y]; this.h = h; return this; }
  /** The tile of a plan point: what is made next goes into it, relative to its middle. */
  at(x, y) {
    const g = this.grid;
    if (!g) return this;
    const i = Math.floor((x - g.x0) / g.w), j = Math.floor((y - g.y0) / g.h);
    this.tile = `${i},${j}`;
    this.o = [g.x0 + (i + 0.5) * g.w, g.y0 + (j + 0.5) * g.h];
    return this;
  }
  /** The buffer for a material in a layer ('then', 'now' or 'both'); a new one when the last is full. */
  buf(mat, layer, need = 4) {
    const key = `${mat}|${layer}|${this.tile}`;
    let l = this.parts.get(key);
    if (!l) this.parts.set(key, (l = []));
    let b = l.at(-1);
    if (!b || b.n + need > MAXV) l.push((b = { mat, layer, n: 0, ox: this.o[0], oy: this.o[1], oh: this.h, pos: [], nrm: [], uv: [], ext: [], idx: [] }));
    return b;
  }
}

const v3 = (b, x, y, h, n, u, v, e) => {
  b.pos.push(x - b.ox, h, -(y - b.oy)); b.nrm.push(n[0], n[2], -n[1]); b.uv.push(u, v); b.ext.push(e[0], e[1], e[2], e[3] ?? 0);
  return b.n++;
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** A quad (plan points with heights: [x, y, h]) facing `n`, with texture coordinates for each corner. */
export function quad(M, mat, layer, P, n, uvs, e) {
  const b = M.buf(mat, layer, 4);
  const f = cross(sub(P[1], P[0]), sub(P[2], P[0]));
  const flip = dot(f, n) < 0;
  const i = P.map((p, k) => v3(b, p[0], p[1], p[2], n, uvs[k][0], uvs[k][1], e));
  if (!flip) b.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]); else b.idx.push(i[0], i[2], i[1], i[0], i[3], i[2]);
}
/** A triangle facing roughly `n` (its own normal, turned to face that way), or with per-corner normals `ns`. */
export function tri(M, mat, layer, P, n, uvs, e, ns) {
  const b = M.buf(mat, layer, 3);
  const f = cross(sub(P[1], P[0]), sub(P[2], P[0]));
  const flip = dot(f, n) < 0;
  const i = P.map((p, k) => v3(b, p[0], p[1], p[2], ns ? ns[k] : norm(flip ? [-f[0], -f[1], -f[2]] : f), uvs[k][0], uvs[k][1], e));
  if (!flip) b.idx.push(i[0], i[1], i[2]); else b.idx.push(i[0], i[2], i[1]);
}

/** How two pieces of a wall meet where it bends, for wall()'s mitre: the tangent of half the turn from direction d to
 * direction e, to the left positive (v0.87.1). */
export const halfTurn = (d, e) => Math.max(-2, Math.min(2, (d[0] * e[1] - d[1] * e[0]) / Math.max(1e-6, 1 + d[0] * e[0] + d[1] * e[1])));
/**
 * A wall from plan point a to b. o: {t thickness, base, top(s) its height at s metres from a, openings [{t0, t1, sill,
 * head}], survive(s) the height that survives today (splits the faces: below it 'certLow', above 'certHigh'), mats
 * [left, right] (left of the direction a→b), faces [left, right], seed, cert, layer, u0 (texture offset), caps}.
 */
export function wall(M, a, b, o) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 0.05) return;
  const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]];
  const t2 = (o.t ?? 0.45) / 2, base = o.base ?? 0.3, layer = o.layer ?? 'then', u0 = o.u0 ?? 0;
  const at = (s, side) => [a[0] + d[0] * s + n[0] * t2 * side, a[1] + d[1] * s + n[1] * t2 * side];
  // How far a face reaches past the wall's end k, or stops short of it (negative). mitre: [halfTurn at the start, at the
  // end, how far left of the bending line this wall's middle runs]: cut square, two pieces of a wall left an open wedge
  // on the outside of every bend, and the sun shone through it (v0.87.1). trim: metres, per face, for level tops: an
  // inner face as long as the outer one ends on the next wall's outer face, a hairline up the corner (v0.87.1).
  const reach = (side, k) => -((o.mitre?.[2] ?? 0) + side * t2) * (o.mitre?.[k] ?? 0) - (o.trim?.[side > 0 ? 0 : 1] ?? 0);
  const ops = (o.openings ?? []).filter((q) => q.t1 > q.t0 + 0.05).sort((p, q) => p.t0 - q.t0);
  const br = new Set([0, L]);
  // Cut every metre (or every `step` metres): the surviving height changes along a wall, and so does the light.
  const step = o.step ?? 1;
  for (let s = step; s < L; s += step) br.add(s);
  for (const q of ops) { br.add(Math.max(0, q.t0)); br.add(Math.min(L, q.t1)); }
  const S = [...br].sort((x, y) => x - y);
  const top = (s) => Math.max(base + 0.05, o.top(s));
  const certOf = (lo, hi, s) => {
    // Below the surviving height: certLow; above: certHigh. Returns sub-ranges [lo0, lo1, hi0, hi1, cert].
    if (!o.survive) return [[...lo, ...hi, o.cert ?? 2]];
    const hs = o.survive(s);
    const out = [];
    const l0 = [Math.min(hi[0], hs), Math.min(hi[1], hs)];
    if (l0[0] > lo[0] + 0.01 || l0[1] > lo[1] + 0.01) out.push([lo[0], lo[1], Math.max(lo[0], l0[0]), Math.max(lo[1], l0[1]), o.certLow ?? 0]);
    const u0_ = [Math.max(lo[0], hs), Math.max(lo[1], hs)];
    if (hi[0] > u0_[0] + 0.01 || hi[1] > u0_[1] + 0.01) out.push([u0_[0], u0_[1], Math.max(u0_[0], hi[0]), Math.max(u0_[1], hi[1]), o.certHigh ?? 2]);
    return out;
  };
  // Both faces, or only the left (one: 0) or the right (one: 1) one when the other is never seen (v0.83.0).
  const sides = [[1, 0], [-1, 1]].filter(([, si]) => o.one === undefined || o.one === si);
  const span = (side, k) => {
    const r0 = reach(side, 0), r1 = reach(side, 1);
    return [k === 1 && r0 > 0 ? -r0 : Math.max(S[k - 1], -r0), k === S.length - 1 && r1 > 0 ? L + r1 : Math.min(S[k], L + r1)];
  };
  for (let k = 1; k < S.length; k++) {
    const s0 = S[k - 1], s1 = S[k];
    if (s1 - s0 < 1e-4) continue;
    const m = (s0 + s1) / 2;
    // The openings over this stretch (a door below a window): the wall between and around them.
    const cov = ops.filter((q) => m > q.t0 && m < q.t1).sort((p, q) => p.sill - q.sill);
    const T = [top(s0), top(s1)];
    const ranges = [];
    let cur = base;
    for (const q of cov) {
      if (q.sill > cur + 0.01 && (T[0] > cur + 0.01 || T[1] > cur + 0.01)) ranges.push([[cur, cur], [Math.max(cur, Math.min(q.sill, T[0])), Math.max(cur, Math.min(q.sill, T[1]))]]);
      cur = Math.max(cur, q.head);
    }
    if (T[0] > cur + 0.01 || T[1] > cur + 0.01) ranges.push([[cur, cur], [Math.max(cur, T[0]), Math.max(cur, T[1])]]);
    const op = cov.length ? { head: cur } : null;
    for (const [lo, hi] of ranges) for (const [l0, l1, h0, h1, cert] of certOf(lo, hi, m)) for (const [side, si] of sides) {
      const [s0, s1] = span(side, k);
      if (s1 - s0 < 1e-4) continue;
      const p0 = at(s0, side), p1 = at(s1, side);
      quad(M, o.mats[si], layer, [[...p0, l0], [...p1, l1], [...p1, h1], [...p0, h0]], [n[0] * side, n[1] * side, 0],
        [[u0 + s0, l0], [u0 + s1, l1], [u0 + s1, h1], [u0 + s0, h0]], [o.seed ?? 0, o.faces?.[si] ?? 1, cert, o.aux ?? 0]);
    }
    // The top of the wall, where the wall reaches up to it (none when a roof hides it: noTop).
    if (!o.noTop && !o.facesOnly && (!op || T[0] > op.head + 0.01)) {
      const tc = o.survive ? (o.certHigh ?? 2) : (o.cert ?? 2);
      const [l0, l1] = o.mitre ? span(1, k) : [s0, s1], [r0, r1] = o.mitre ? span(-1, k) : [s0, s1];
      if (l1 > l0 && r1 > r0) quad(M, o.mats[0], layer, [[...at(l0, 1), T[0]], [...at(l1, 1), T[1]], [...at(r1, -1), T[1]], [...at(r0, -1), T[0]]], [0, 0, 1],
        [[u0 + s0, 0], [u0 + s1, 0], [u0 + s1, t2 * 2], [u0 + s0, t2 * 2]], [o.seed ?? 0, 2, tc, o.aux ?? 0]);
    }
  }
  // The ends.
  // (facesOnly: the faces alone, the rest drawn with the other face, v0.85.0.)
  if (o.facesOnly) return;
  if (o.caps !== false) for (const [end, dir, k] of [[0, -1, 0], [L, 1, 1]]) {
    if (Array.isArray(o.caps) && !o.caps[k]) continue;
    if (ops.some((q) => end >= q.t0 - 1e-3 && end <= q.t1 + 1e-3)) continue;
    // (tuck: a little inside the end and both faces, so that at a corner or a joint it doesn't show through the next
    // wall's face or its own, v0.87.1.)
    const tk = o.tuck ?? 0, s = end - dir * Math.min(tk, L / 4), h = top(s) - tk, e1 = 1 - tk / t2;
    quad(M, o.mats[0], layer, [[...at(s, e1), base], [...at(s, -e1), base], [...at(s, -e1), h], [...at(s, e1), h]], [d[0] * dir, d[1] * dir, 0],
      [[0, base], [t2 * 2, base], [t2 * 2, h], [0, h]], [o.seed ?? 0, 2, o.cert ?? 2, o.aux ?? 0]);
  }
  // The sides of the openings: jambs, the underside of the lintel, the sill.
  for (const q of ops) {
    const hj = (s) => Math.min(q.head, top(s));
    for (const [s, dir] of [[q.t0, 1], [q.t1, -1]]) {
      if (s <= 0.001 || s >= L - 0.001) continue;
      const lo = Math.max(base, q.sill), hi = hj(s);
      if (hi <= lo) continue;
      quad(M, o.reveal ?? o.mats[0], layer, [[...at(s, 1), lo], [...at(s, -1), lo], [...at(s, -1), hi], [...at(s, 1), hi]], [d[0] * dir, d[1] * dir, 0],
        [[0, lo], [t2 * 2, lo], [t2 * 2, hi], [0, hi]], [o.seed ?? 0, 3, o.cert ?? 2, o.aux ?? 0]);
    }
    if (top(q.t0) > q.head + 0.01 && top(q.t1) > q.head + 0.01) {
      quad(M, o.lintel ?? o.reveal ?? o.mats[0], layer, [[...at(q.t0, 1), q.head], [...at(q.t1, 1), q.head], [...at(q.t1, -1), q.head], [...at(q.t0, -1), q.head]], [0, 0, -1],
        [[q.t0, 0], [q.t1, 0], [q.t1, t2 * 2], [q.t0, t2 * 2]], [o.seed ?? 0, 3, o.cert ?? 2, o.aux ?? 0]);
    }
    if (q.sill > base + 0.01) {
      quad(M, o.reveal ?? o.mats[0], layer, [[...at(q.t0, 1), q.sill], [...at(q.t1, 1), q.sill], [...at(q.t1, -1), q.sill], [...at(q.t0, -1), q.sill]], [0, 0, 1],
        [[q.t0, 0], [q.t1, 0], [q.t1, t2 * 2], [q.t0, t2 * 2]], [o.seed ?? 0, 3, o.cert ?? 2, o.aux ?? 0]);
    }
  }
}

/** The height of a roof over a plan: rising from every edge of `zone` (eaves at `eave`) by `slope` metres per metre,
 * up to `cap` metres in; beyond the edge (the overhang) it goes on falling. */
export function roofField(zone, { eave, slope, cap }) {
  const segs = edges(zone);
  const idx = new SegIndex(segs, 3);
  const at = (p) => {
    const nb = idx.near(p, cap + 0.6);
    const inside = inMP(p, zone);
    let d, g = [0, 0];
    if (!nb) d = inside ? cap : -cap;
    else {
      const [a, b] = segs[nb.i];
      const q = [a[0] + (b[0] - a[0]) * nb.t, a[1] + (b[1] - a[1]) * nb.t];
      d = inside ? Math.min(cap, nb.d) : -nb.d;
      const l = nb.d || 1;
      g = [(p[0] - q[0]) / l, (p[1] - q[1]) / l];
      if (!inside) g = [-g[0], -g[1]];
      if (inside && nb.d >= cap) g = [0, 0];
    }
    const h = eave + slope * d;
    const nrm = norm([-slope * g[0], -slope * g[1], 1]);
    return { h, n: nrm };
  };
  return { at, zone };
}

/** A roof over a zone of the plan (MultiPolygon), with an overhang of `over` metres, cut into cells of `cell` metres.
 * frame: {o, u, cu, cv} lays the cells along the unit direction u from the point o, cu by cv metres (v0.83.0: a plot's
 * roof gridded along its own front has whole cells and its ridge on a row of corners). */
export function roof(M, zone, o) {
  const { mat = 'roof', layer = 'then', cell = 0.6, over = 0.45 } = o;
  const field = o.field ?? roofField(zone, o);
  const fr = o.frame;
  const toL = fr ? (p) => { const x = p[0] - fr.o[0], y = p[1] - fr.o[1]; return [x * fr.u[0] + y * fr.u[1], -x * fr.u[1] + y * fr.u[0]]; } : null;
  const toW = fr ? (x, y) => [fr.o[0] + x * fr.u[0] - y * fr.u[1], fr.o[1] + x * fr.u[1] + y * fr.u[0]] : null;
  const cover = fr ? zone.map((poly) => poly.map((r) => r.map(toL))) : zone;
  const cx = fr ? fr.cu : cell, cy = fr ? fr.cv : cell;
  if (!cover.length) return field;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of cover) for (const [x, y] of p[0]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  if (!fr) { x0 = Math.floor(x0 / cell) * cell; y0 = Math.floor(y0 / cell) * cell; }
  const shared = new Map();
  const e = [o.seed ?? 0, 2, o.cert ?? 2, o.aux ?? 0];
  const T = 10;
  const vert = fr
    ? (b, x, y) => { const [wx, wy] = toW(x, y); const f = field.at([wx, wy]); return v3(b, wx, wy, f.h, f.n, wx - b.ox, wy - b.oy, e); }
    : (b, x, y) => { const f = field.at([x, y]); return v3(b, x, y, f.h, f.n, x - b.ox, y - b.oy, e); };
  for (let ty = y0; ty < y1; ty += cy * T) for (let tx = x0; tx < x1; tx += cx * T) {
    const box = [[[tx, ty], [tx + cx * T, ty], [tx + cx * T, ty + cy * T], [tx, ty + cy * T], [tx, ty]]];
    const tile = inter(box, cover);
    if (!tile.length) continue;
    const full = Math.abs(mpArea(tile) - cx * cy * T * T) < 1e-3;
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const gx0 = tx + i * cx, gy0 = ty + j * cy;
      const sq = [[[gx0, gy0], [gx0 + cx, gy0], [gx0 + cx, gy0 + cy], [gx0, gy0 + cy], [gx0, gy0]]];
      const part = full ? sq : inter(sq, tile);
      if (!part.length) continue;
      const b = M.buf(mat, layer, 64);
      if (full || Math.abs(mpArea(part) - cx * cy) < 1e-4) {
        // A whole cell: four corners shared with the cells around it.
        const id = (gx, gy) => { const k = `${b.n0 ?? 0}:${Math.round((gx - (fr ? x0 : 0)) / cx)},${Math.round((gy - (fr ? y0 : 0)) / cy)}`; let v = shared.get(k); if (v === undefined || v.b !== b) { v = { b, i: vert(b, gx, gy) }; shared.set(k, v); } return v.i; };
        const i00 = id(gx0, gy0), i10 = id(gx0 + cx, gy0), i11 = id(gx0 + cx, gy0 + cy), i01 = id(gx0, gy0 + cy);
        b.idx.push(i00, i10, i11, i00, i11, i01);
        continue;
      }
      for (const poly of part) {
        // (In the plan's own directions, where the file's whole centimetres are. Anticlockwise there is up.)
        const { pts, tris } = triangles(fr ? poly.map((r) => r.map(([x, y]) => toW(x, y))) : poly);
        const ids = pts.map((p) => { const f = field.at([p.x, p.y]); return v3(b, p.x, p.y, f.h, f.n, p.x - b.ox, p.y - b.oy, e); });
        for (const [p, q, r] of tris) b.idx.push(ids[p], ids[q], ids[r]);
      }
    }
  }
  // The eaves: a strip along every edge, reaching `over` metres out and falling with the roof. With o.corner the
  // strips meet in a mitre at the roof's corners (v0.87.1), where o.corner(v, n, n2) says the corner is free: square
  // ended, every outer corner lacked the piece between its two strips.
  const outN = (a, b2) => {
    const L = Math.hypot(b2[0] - a[0], b2[1] - a[1]), n = [-(b2[1] - a[1]) / L, (b2[0] - a[0]) / L], m = [(a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2], q = Math.min(0.05, L);
    return inMP([m[0] + n[0] * q, m[1] + n[1] * q], zone) ? [-n[0], -n[1]] : n;
  };
  if (over > 0) for (const poly of zone) for (const ring of poly) for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1], b2 = ring[i];
    const L = Math.hypot(b2[0] - a[0], b2[1] - a[1]);
    if (L < 0.05) continue;
    const n = outN(a, b2);
    const ha = field.at([a[0] - n[0] * 0.02, a[1] - n[1] * 0.02]).h, hb = field.at([b2[0] - n[0] * 0.02, b2[1] - n[1] * 0.02]).h;
    // Ends pulled in a little at the corners so neighbouring strips meet rather than cross.
    const k = Math.min(over, L / 2);
    const d = [(b2[0] - a[0]) / L, (b2[1] - a[1]) / L];
    const ao = [a[0] + n[0] * over - d[0] * 0, a[1] + n[1] * over - d[1] * 0], bo = [b2[0] + n[0] * over, b2[1] + n[1] * over];
    void k;
    if (o.corner) {
      const dirs = [[ao, a, -1, i === 1 ? ring.length - 1 : i - 1], [bo, b2, 1, i === ring.length - 1 ? 1 : i + 1]];
      for (const [q, v, sg, j] of dirs) {
        const p0 = ring[j - 1], p1 = ring[j];
        if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 0.05) continue;
        const n2 = outN(p0, p1), c = n[0] * n2[0] + n[1] * n2[1], s = (n2[0] * d[0] + n2[1] * d[1]) * sg;
        if (c < -0.2 || Math.abs(s) < 1e-3 || (s > 0 && !o.corner(v, n, n2))) continue;
        const x = Math.max(-L / 2, (over * s) / (1 + c)) * sg;
        q[0] += d[0] * x; q[1] += d[1] * x;
      }
    }
    const nrm = norm([n[0] * o.slope, n[1] * o.slope, 1]);
    quad(M, mat, layer, [[...a, ha], [...b2, hb], [...bo, hb - o.slope * over], [...ao, ha - o.slope * over]], nrm,
      [a, b2, bo, ao].map((p) => [p[0] - M.o[0], p[1] - M.o[1]]), e);
  }
  return field;
}

/** A shape cut into triangles, all of them turned the same way (anticlockwise from above): its corners, and three of them for
 * each. The corners are rounded first, to the whole centimetres the file keeps: rounded afterwards, long thin triangles came
 * out upside down or empty, and the ground showed through a floor as a slit (Phase 4, step 2). A corner that then lies on the
 * one before goes, and so does a spike of no width. */
export function triangles(poly) {
  const c = (v) => Math.round(v * 100) / 100, turn = (a, b, d) => (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x);
  const clean = (ring) => {
    let r = ring.slice(0, -1).map(([x, y]) => new Vector2(c(x), c(y)));
    for (let was = 0; was !== r.length && r.length > 2; ) {
      was = r.length;
      r = r.filter((p, i) => { const q = r[(i + r.length - 1) % r.length]; return p.x !== q.x || p.y !== q.y; });
      const i = r.findIndex((p, k) => { const a = r[(k + r.length - 1) % r.length], b = r[(k + 1) % r.length]; return Math.abs(turn(a, p, b)) < 1e-9 && (a.x - p.x) * (b.x - p.x) + (a.y - p.y) * (b.y - p.y) > 0; });
      if (i >= 0) r.splice(i, 1);
    }
    return r;
  };
  const area = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p.x * q.y - q.x * p.y; } return Math.abs(a / 2); };
  const cut = (rings) => {
    const [contour, ...holes] = rings.map(clean);
    if (contour.length < 3) return { pts: [], tris: [], off: 0 };
    const inner = holes.filter((h) => h.length > 2 && area(h) > 1e-4), pts = [...contour, ...inner.flat()], tris = [];
    let got = 0;
    for (const [p, q, r] of ShapeUtils.triangulateShape(contour, inner)) { const t = turn(pts[p], pts[q], pts[r]); if (Math.abs(t) < 1e-9) continue; got += Math.abs(t) / 2; tris.push(t > 0 ? [p, q, r] : [p, r, q]); }
    return { pts, tris, off: Math.abs(got - area(contour) + inner.reduce((s, h) => s + area(h), 0)) };
  };
  const one = cut(poly);
  if (one.off < 0.02) return one;
  // An outline that crosses itself: untangled first.
  const parts = union([poly.map((r) => r.map(([x, y]) => [c(x), c(y)]))]).map(cut), pts = [], tris = [];
  for (const k of parts) { const n = pts.length; pts.push(...k.pts); tris.push(...k.tris.map((t) => t.map((i) => i + n))); }
  return { pts, tris };
}

/** A flat floor over a MultiPolygon at height h (texture coordinates: x and y in metres, or uvOf(x, y)); down: a
 * ceiling, facing down (v0.84.0: the porches, the porticoes' upper floors, the halls). */
export function floor(M, mp, h, mat, layer, e, uvOf, down = false) {
  for (const poly of mp) {
    const { pts: all, tris } = triangles(poly);
    if (!tris.length) continue;
    let b = M.buf(mat, layer, all.length);
    if (all.length > MAXV - 10) throw new Error('floor polygon too big');
    const ids = all.map((p) => { const uv = uvOf ? uvOf(p.x, p.y) : [p.x - b.ox, p.y - b.oy]; return v3(b, p.x, p.y, h, [0, 0, down ? -1 : 1], uv[0], uv[1], e); });
    for (const [p, q, r] of tris) b.idx.push(...(down ? [ids[p], ids[r], ids[q]] : [ids[p], ids[q], ids[r]]));
  }
}

/** Upright faces along the rings of a MultiPolygon, from h0 to h1, facing out of it (out = true) or into it. */
export function rim(M, mp, h0, h1, mat, layer, e, out = true) {
  for (const poly of mp) for (let r = 0; r < poly.length; r++) {
    const ring = poly[r];
    let s = 0;
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1], b = ring[i];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1e-3) continue;
      // Outward: test a point just to one side.
      const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
      const m = [(a[0] + b[0]) / 2 + n[0] * 0.01, (a[1] + b[1]) / 2 + n[1] * 0.01];
      const left = inMP(m, [poly]);
      let nn = left ? [-n[0], -n[1]] : n;
      if (!out) nn = [-nn[0], -nn[1]];
      quad(M, mat, layer, [[...a, h0], [...b, h0], [...b, h1], [...a, h1]], [nn[0], nn[1], 0], [[s, h0], [s + L, h0], [s + L, h1], [s, h1]], e);
      s += L;
    }
  }
}

/** A box: centre (plan) and base height, sizes along its own axes (w along `ang`, d across, h up). */
export function box(M, mat, layer, c, h0, w, d, h, ang, e, faces = 'all') {
  const cu = Math.cos(ang), su = Math.sin(ang);
  const P = (u, v) => [c[0] + u * cu - v * su, c[1] + u * su + v * cu];
  const W = w / 2, D = d / 2;
  const q = (pts, n, uvs) => quad(M, mat, layer, pts, n, uvs, e);
  const c4 = [P(-W, -D), P(W, -D), P(W, D), P(-W, D)];
  const top = h0 + h;
  q(c4.map((p) => [...p, top]), [0, 0, 1], [[0, 0], [w, 0], [w, d], [0, d]]);
  if (faces === 'all') q([...c4].reverse().map((p) => [...p, h0]), [0, 0, -1], [[0, 0], [0, d], [w, d], [w, 0]]);
  const sides = [[0, 1, [su, -cu]], [1, 2, [cu, su]], [2, 3, [-su, cu]], [3, 0, [-cu, -su]]];
  for (const [i, j, n] of sides) {
    const L = i % 2 === 0 ? w : d;
    q([[...c4[i], h0], [...c4[j], h0], [...c4[j], top], [...c4[i], top]], [n[0], n[1], 0], [[0, h0], [L, h0], [L, top], [0, top]]);
  }
}

/** A paving stone (v0.87.0): an upright-sided block on the plan polygon `ring` (open: no repeated first point), its
 * sides from h0 up to hEdge, its top domed `crown` metres higher in the middle, smooth-shaded. uvOf(x, y): its texture
 * coordinates (default: x and y in metres). */
export function stone(M, mat, layer, ring, h0, hEdge, crown, uvOf, e, at) {
  const k = ring.length;
  if (k < 3) return;
  const b = M.buf(mat, layer, 4 * k + 1);
  let cx = 0, cy = 0, A = 0;
  for (let i = 0; i < k; i++) { const p = ring[i], q = ring[(i + 1) % k]; cx += p[0]; cy += p[1]; A += p[0] * q[1] - q[0] * p[1]; }
  cx /= k; cy /= k;
  // The dome's top: the vertices' middle, or a given point from which the whole outline is seen (a stone not convex).
  if (at) [cx, cy] = at;
  const uv = (x, y) => (uvOf ? uvOf(x, y) : [x - M.o[0], y - M.o[1]]);
  const c = v3(b, cx, cy, hEdge + crown, [0, 0, 1], ...uv(cx, cy), e);
  // The dome: z = crown * (1 - t^2) out to the edge (t = 1); a ring of vertices at t = 0.55 and at the edge.
  const inner = [], outer = [];
  const ri = (x, y) => Math.max(0.05, Math.hypot(x - cx, y - cy));
  for (const [x, y] of ring) {
    const dx = x - cx, dy = y - cy, r = ri(x, y), ux = dx / r, uy = dy / r;
    const xi = cx + dx * 0.55, yi = cy + dy * 0.55;
    inner.push(v3(b, xi, yi, hEdge + crown * (1 - 0.3025), norm([ux * 1.1 * crown / r, uy * 1.1 * crown / r, 1]), ...uv(xi, yi), e));
    outer.push(v3(b, x, y, hEdge, norm([ux * 2 * crown / r, uy * 2 * crown / r, 1]), ...uv(x, y), e));
  }
  const up = A > 0; // counter-clockwise in plan faces up
  const t3 = (p, q, r) => (up ? b.idx.push(p, q, r) : b.idx.push(p, r, q));
  for (let i = 0; i < k; i++) {
    const j = (i + 1) % k;
    t3(c, inner[i], inner[j]);
    t3(inner[i], outer[i], outer[j]);
    t3(inner[i], outer[j], inner[j]);
  }
  // The sides, each flat.
  for (let i = 0; i < k; i++) {
    const p = ring[i], q = ring[(i + 1) % k];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 0.005) continue;
    let n = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L, 0];
    if (!up) n = [-n[0], -n[1], 0];
    quad(M, mat, layer, [[...p, h0], [...q, h0], [...q, hEdge], [...p, hEdge]], n, [uv(p[0], p[1]), uv(q[0], q[1]), uv(q[0], q[1]), uv(p[0], p[1])], e);
  }
}

/** A beam (v0.87.0) from p0 to p1 (x, y, z), w wide and h deep, its four sides (no ends): poles, shafts, rails. */
export function beam(M, mat, layer, p0, p1, w, h, e) {
  const d = sub(p1, p0), L = Math.hypot(...d);
  if (L < 1e-4) return;
  const t = [d[0] / L, d[1] / L, d[2] / L];
  // Two directions across it: one level (or x, for an upright beam), one perpendicular to both.
  let a = Math.abs(t[2]) > 0.95 ? [1, 0, 0] : norm([-t[1], t[0], 0]);
  const c = cross(t, a);
  a = cross(c, t);
  const corner = (p, sa, sc) => [p[0] + a[0] * sa * w / 2 + c[0] * sc * h / 2, p[1] + a[1] * sa * w / 2 + c[1] * sc * h / 2, p[2] + a[2] * sa * w / 2 + c[2] * sc * h / 2];
  for (const [sa, sc, n] of [[1, 0, a], [-1, 0, a.map((v) => -v)], [0, 1, c], [0, -1, c.map((v) => -v)]]) {
    const q1 = sa ? [sa, -1] : [-1, sc], q2 = sa ? [sa, 1] : [1, sc];
    quad(M, mat, layer, [corner(p0, ...q1), corner(p1, ...q1), corner(p1, ...q2), corner(p0, ...q2)], n, [[0, 0], [L, 0], [L, w], [0, w]], e);
  }
}

/** A wheel or drum (v0.87.0): a cylinder of radius r and length len about a level axis through c (x, y, z) pointing
 * along `axis` (x, y), with both faces. */
export function drum(M, mat, layer, c, axis, r, len, seg, e) {
  const al = Math.hypot(axis[0], axis[1]), ax = [axis[0] / al, axis[1] / al, 0], u = [-ax[1], ax[0], 0];
  const ring = (s) => Array.from({ length: seg }, (_, k) => {
    const f = (k / seg) * Math.PI * 2, cf = Math.cos(f), sf = Math.sin(f);
    return [c[0] + u[0] * cf * r + ax[0] * s * len / 2, c[1] + u[1] * cf * r + ax[1] * s * len / 2, c[2] + sf * r];
  });
  const A = ring(-1), B = ring(1);
  for (let k = 0; k < seg; k++) {
    const j = (k + 1) % seg, f = ((k + 0.5) / seg) * Math.PI * 2;
    quad(M, mat, layer, [A[k], A[j], B[j], B[k]], [u[0] * Math.cos(f), u[1] * Math.cos(f), Math.sin(f)], [[k * 0.1, 0], [k * 0.1 + 0.1, 0], [k * 0.1 + 0.1, len], [k * 0.1, len]], e);
    for (const [R, s] of [[A, -1], [B, 1]]) {
      const cc = [c[0] + ax[0] * s * len / 2, c[1] + ax[1] * s * len / 2, c[2]];
      tri(M, mat, layer, [cc, R[k], R[j]], [ax[0] * s, ax[1] * s, 0], [[0, 0], [(R[k][0] - cc[0]) + (R[k][1] - cc[1]), R[k][2] - cc[2]], [(R[j][0] - cc[0]) + (R[j][1] - cc[1]), R[j][2] - cc[2]]], e, [[ax[0] * s, ax[1] * s, 0], [ax[0] * s, ax[1] * s, 0], [ax[0] * s, ax[1] * s, 0]]);
    }
  }
}

/** A solid of revolution: profile [[radius, height], ...] from the bottom up, around a plan point, `seg` sides;
 * sx and sy stretch it (ellipses). */
export function lathe(M, mat, layer, c, h0, profile, seg, e, sx = 1, sy = 1, ang = 0) {
  const b = M.buf(mat, layer, (seg + 1) * profile.length);
  const cu = Math.cos(ang), su = Math.sin(ang);
  const ids = [];
  for (let k = 0; k <= seg; k++) {
    const a = (k / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const row = [];
    for (let j = 0; j < profile.length; j++) {
      const [r, h] = profile[j];
      const pr = profile[Math.max(0, j - 1)], nx = profile[Math.min(profile.length - 1, j + 1)];
      const dr = nx[0] - pr[0], dh = nx[1] - pr[1];
      const ln = Math.hypot(dr, dh) || 1;
      const nr = dh / ln, nh = -dr / ln;
      const lx = ca * r * sx, ly = sa * r * sy;
      const x = c[0] + lx * cu - ly * su, y = c[1] + lx * su + ly * cu;
      const nxp = ca * nr * cu - sa * nr * su, nyp = ca * nr * su + sa * nr * cu;
      row.push(v3(b, x, y, h0 + h, norm([nxp, nyp, nh]), k / seg, h, e));
    }
    ids.push(row);
  }
  for (let k = 0; k < seg; k++) for (let j = 1; j < profile.length; j++) {
    const a = ids[k][j - 1], bb = ids[k + 1][j - 1], c2 = ids[k + 1][j], d = ids[k][j];
    b.idx.push(a, bb, c2, a, c2, d);
  }
}

/** The binary file: each part's positions (Int16, centimetres), normals (Int8), texture coordinates (Int16, 1/64 m)
 * and ext (Uint8 × 4), then its indices (Uint16), every block on a 4-byte boundary. */
export function pack(M, noUV = new Set()) {
  const parts = [];
  for (const l of M.parts.values()) for (const p of l) if (p.n) parts.push(p);
  const chunks = [], index = [];
  let off = 0;
  const put = (arr) => { const u8 = new Uint8Array(arr.buffer); chunks.push(u8); const o = off; off += u8.byteLength; const pad = (4 - (off % 4)) % 4; if (pad) { chunks.push(new Uint8Array(pad)); off += pad; } return o; };
  const clampI = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
  for (const p of parts) {
    const pos = Int16Array.from(p.pos, (v) => clampI(v * 100, -32767, 32767));
    const nrm = Int8Array.from({ length: p.n * 4 }, (_, i) => (i % 4 === 3 ? 0 : clampI(p.nrm[(i >> 2) * 3 + (i % 4)] * 127, -127, 127)));
    // Materials whose colours come from the world position alone need no texture coordinates (v0.83.0).
    const uv = noUV.has(p.mat) ? null : Int16Array.from(p.uv, (v) => clampI(v * 64, -32767, 32767));
    const ext = Uint8Array.from(p.ext, (v) => clampI(v, 0, 255));
    const idx = Uint16Array.from(p.idx);
    index.push({ mat: p.mat, layer: p.layer, ...(p.ox || p.oy ? { o: [p.ox, p.oy] } : {}), ...(p.oh ? { h: p.oh } : {}), n: p.n, ni: p.idx.length, pos: put(pos), nrm: put(nrm), ...(uv ? { uv: put(uv) } : {}), ext: put(ext), idx: put(idx) });
  }
  const buf = new Uint8Array(off);
  let o = 0;
  for (const c of chunks) { buf.set(c, o); o += c.byteLength; }
  return { buf, index };
}

/** A Pompeian mill as (radius, height), for `lathe`: the lower stone, a cone on a round base with a ledge for the flour; and
 * the hollow upper one that turns on it, from 0.6 m up (beasts.py has the same, with its frame). */
export const MILL = {
  lower: [[0.62, 0], [0.62, 0.5], [0.6, 0.52], [0.47, 0.52], [0.44, 0.58], [0.2, 1.1], [0.001, 1.2]],
  upper: [[0.43, 0], [0.43, 0.02], [0.405, 0.1], [0.285, 0.345], [0.262, 0.42], [0.285, 0.495], [0.405, 0.74], [0.43, 0.82], [0.385, 0.82], [0.33, 0.72], [0.19, 0.46], [0.001, 0.43]],
};
