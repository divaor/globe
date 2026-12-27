// Ostia in 3D, steps 2 and 3 (Phase 6, docs/pompeii-3d-plan.md): how the houses of about AD 200 are drawn: brick fronts with their
// shops, the small windows of the rooms over them, rows of windows on the floors above, balconies, arcades; roofs of tiles worked out
// edge by edge, terraces, courts. The shops, stairs and ways in that can be walked into are rooms.mjs's; from further off a dark
// plane stands in their openings ('dark': the viewer takes it away near by). Used by build-plan.mjs, famous.mjs, places.mjs.
import { box, lathe, quad, tri } from '../mesh.mjs';
import { hash, ringArea } from '../geom.mjs';
import { boxOf, middle, open, shut } from './plots.mjs';

export const RECORDED = 1, LIKE = 2, GUESS = 3;
/** In a brick's fourth number (colours.ts): a dark room behind an opening. In a column's: what stone it is of. */
export const DARK = 255, MARBLE = 200, GRANITE = 201, TRAVERTINE = 202;
/** Storeys: the ground floor with the room over the shop, and those above it (m). */
export const GROUND_H = 5.2, FLOOR_H = 3.5;
const T = 'then', Z = [0, 0, 1];
export const seedOf = (p, k = 5) => Math.floor(hash(p[0], p[1], k) * 255), at = (p, k) => hash(p[0], p[1], k);

/** life: where the doors and shops are noted (life.mjs). */
export function builder(M, life = null) {
  /** A quad; `dim`: how much of the sky it sees, where the town's own shape doesn't say (indoors, in a doorway): 0 to 1. */
  function q(mat, P, n, uv, e, dim) {
    const l = Math.hypot(...n) || 1;
    quad(M, mat, T, P, [n[0] / l, n[1] / l, n[2] / l], uv, e);
    if (dim !== undefined) { const b = M.buf(mat, T, 0); (b.dim ??= []).push([b.n - 4, b.n, dim]); }
  }
  /** A front from a to b, the ground it belongs to on its left: s along it, t out from it. */
  const side = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [d[1], -d[0]]; return { a, b, L, d, n, ang: Math.atan2(d[1], d[0]), P: (s, t = 0) => [a[0] + d[0] * s + n[0] * t, a[1] + d[1] * s + n[1] * t] }; };
  /** An upright piece of it, t metres out. */
  const flat = (F, mat, s0, s1, h0, h1, e, t = 0, dim) => { if (s1 - s0 > 0.005 && h1 - h0 > 0.005) q(mat, [[...F.P(s0, t), h0], [...F.P(s1, t), h0], [...F.P(s1, t), h1], [...F.P(s0, t), h1]], [F.n[0], F.n[1], 0], [[s0, h0], [s1, h0], [s1, h1], [s0, h1]], e, dim); };
  /** A level piece, from t0 to t1 out. */
  const level = (F, mat, s0, s1, t0, t1, h, e, dim, down = false) => q(mat, [[...F.P(s0, t0), h], [...F.P(s1, t0), h], [...F.P(s1, t1), h], [...F.P(s0, t1), h]], [0, 0, down ? -1 : 1], [[s0, 0], [s1, 0], [s1, Math.abs(t1 - t0)], [s0, Math.abs(t1 - t0)]], e, dim);
  /** A ledge along it: its face, its top and what is seen of it from below. */
  function ledge(F, mat, s0, s1, h0, h1, out, e, from = 0) { flat(F, mat, s0, s1, h0, h1, e, from + out); level(F, mat, s0, s1, from, from + out, h1, e); level(F, mat, s0, s1, from, from + out, h0, e, undefined, true); }

  /** An opening's sides and what is in it. o: {s0, s1, h0, h1, r: how deep, fill: 'boards' | 'dark' | 'pass' (seen through) | 'room'
   * (into a room of rooms.mjs, or a dark plane from far off)}. */
  function hole(F, mat, o, e, floorMat = o.fill === 'room' || o.walk ? 'slabs' : 'ashlar') {
    const { s0, s1, h0, h1, r } = o, j = [e[0], 3, e[2], e[3]], W = s1 - s0;
    for (const [s, sg] of [[s0, 1], [s1, -1]]) q(mat, [[...F.P(s, 0), h0], [...F.P(s, -r), h0], [...F.P(s, -r), h1], [...F.P(s, 0), h1]], [F.d[0] * sg, F.d[1] * sg, 0], [[0, h0], [r, h0], [r, h1], [0, h1]], j, 0.42);
    level(F, floorMat, s0, s1, -r, 0, h0 + (h0 > 0.05 ? 0 : 0.03), [e[0], 2, e[2], 0], 0.5);
    level(F, mat, s0, s1, -r, 0, h1, j, 0.25, true);
    if (o.fill === 'boards') flat(F, 'wood', s0, s1, h0, h1, [Math.floor(at(F.P(s0), 8) * 255), 0, e[2], 0], -r + 0.01, 0.42);
    else if (o.fill === 'room') flat(F, 'dark', s0, s1, h0, h1, [e[0], 0, e[2], 0], -r + 0.03, 0.3);
    else if (o.fill !== 'pass') q('brick', [[...F.P(s0, -r), h0], [...F.P(s1, -r), h0], [...F.P(s1, -r), h1], [...F.P(s0, -r), h1]], [F.n[0], F.n[1], 0], [[0, h0], [W, h0], [W, h1], [0, h1]], [e[0], 0, e[2], DARK], 0.3);
  }
  /** A storey's worth of front, h0 to h1, with its openings (all inside it). */
  function band(F, mat, h0, h1, holes, e, s0 = 0, s1 = F.L) {
    if (!holes.length) { flat(F, mat, s0, s1, h0, h1, e); return; }
    const l = [...holes].sort((a, b) => a.s0 - b.s0), lo = Math.min(...l.map((o) => o.h0)), hi = Math.max(...l.map((o) => o.h1));
    // (Below and above them a centimetre over the edge: points are kept in whole centimetres, and a seam would let light through.)
    if (lo > h0) flat(F, mat, s0, s1, h0, lo + 0.01, e);
    if (h1 > hi) flat(F, mat, s0, s1, hi - 0.01, h1, e);
    let s = s0;
    for (const o of l) { flat(F, mat, s, o.s0, lo, hi, e); flat(F, mat, o.s0, o.s1, lo, o.h0, e); flat(F, mat, o.s0, o.s1, o.h1, hi, e); s = o.s1; if (o.r) hole(F, mat, o, e); }
    flat(F, mat, s, s1, lo, hi, e);
  }
  /** A half round head over an opening `w` wide whose sides end at h: fills the corners of the square one (h + w / 2 high). */
  function archHead(F, mat, s0, s1, h, e, t = 0, depth = 0) {
    const r = (s1 - s0) / 2, c = (s0 + s1) / 2, K = 8, p = Array.from({ length: K + 1 }, (_, k) => { const f = Math.PI * (1 - k / K); return [c + r * Math.cos(f), h + r * Math.sin(f)]; });
    for (let k = 0; k < K; k++) {
      const [a, b] = [p[k], p[k + 1]], left = k < K / 2, corner = [left ? s0 : s1, h + r], uv = [a, b, corner];
      tri(M, mat, T, [[...F.P(a[0], t), a[1]], [...F.P(b[0], t), b[1]], [...F.P(corner[0], t), corner[1]]], [F.n[0], F.n[1], 0], uv, e);
      if (depth) q(mat, [[...F.P(a[0], t), a[1]], [...F.P(b[0], t), b[1]], [...F.P(b[0], t - depth), b[1]], [...F.P(a[0], t - depth), a[1]]], [F.d[0] * (c - (a[0] + b[0]) / 2), F.d[1] * (c - (a[0] + b[0]) / 2), h - (a[1] + b[1]) / 2], [[0, 0], [0.5, 0], [0.5, depth], [0, depth]], [e[0], 3, e[2], e[3]], 0.35);
    }
    tri(M, mat, T, [[...F.P(p[K / 2][0], t), h + r], [...F.P(s0, t), h + r], [...F.P(p[K / 2][0], t), h + r]], [F.n[0], F.n[1], 0], [[0, 0], [1, 0], [1, 1]], e);
  }
  /** A gable over a door: two short pilasters of brick and a low triangle on them. */
  function porch(F, c, w, h, e, big = 1) {
    const mat = 'brick', eb = [e[0], 0, e[2], 90], k = 0.42 * big, out = 0.2 * big;
    for (const s of [c - w / 2 - k * 0.7, c + w / 2 + k * 0.7]) { box(M, mat, T, F.P(s, out / 2), 0, k, out, h + 0.2, F.ang, eb, 'top'); }
    const s0 = c - w / 2 - k * 1.5, s1 = c + w / 2 + k * 1.5, h0 = h + 0.2, rise = (s1 - s0) * 0.2;
    ledge(F, mat, s0, s1, h0, h0 + 0.25 * big, out * 1.4, eb);
    tri(M, mat, T, [[...F.P(s0, out), h0 + 0.25 * big], [...F.P(s1, out), h0 + 0.25 * big], [...F.P(c, out), h0 + 0.25 * big + rise]], [F.n[0], F.n[1], 0], [[s0, 0], [s1, 0], [c, rise]], eb);
    for (const [p, r] of [[s0, c], [c, s1]]) { const a = [p, p === s0 ? h0 + 0.25 * big : h0 + 0.25 * big + rise], b = [r, r === c ? h0 + 0.25 * big + rise : h0 + 0.25 * big]; const nn = [-(b[1] - a[1]), b[0] - a[0]]; q(mat, [[...F.P(a[0], 0), a[1]], [...F.P(b[0], 0), b[1]], [...F.P(b[0], out * 1.5), b[1]], [...F.P(a[0], out * 1.5), a[1]]], [F.d[0] * nn[0], F.d[1] * nn[0], nn[1]], [[0, 0], [1, 0], [1, 0.3], [0, 0.3]], eb); }
  }

  /** Draws what stands under a roof of its own: `v` of the sky's light on all of it. */
  function shade(v, draw) {
    const was = new Map([...M.parts.values()].flat().map((p) => [p, p.n]));
    draw();
    for (const p of [...M.parts.values()].flat()) { const k = was.get(p) ?? 0; if (p.n > k) (p.dim ??= []).push([k, p.n, v]); }
  }
  /** A house's front on a street. o: {n: storeys, mat, tone (brick's), seed, sure, base (the ground floor's own), kind: 'main' |
   * 'lane' | 'court', arcade: how deep the walk behind its piers is, balcony, eave, sparse, pass: ways through it {s0, s1, h1},
   * inside: {shop, stairs}: makes the room behind an opening if there is space for one (fill.mjs), only: just these openings on the
   * ground floor, row: where the windows of the floors above are, win(f, c): what is special about one of them: {fill, lo, hi: from and
   * to how high over its floor}, step: whether one can step out onto the balcony}. */
  function front(F, o) {
    const { L } = F, { n, mat, seed, eave } = o, tone = mat === 'brick' ? o.tone ?? 0 : 0, e0 = [seed, 0, o.base ?? o.sure, tone], e1 = [seed, 0, o.sure, tone], r = (k) => at(F.P(L / 2), k), G = o.ground ?? GROUND_H;
    const { m, w, C } = bays(L, o.kind), pass = o.pass ?? [], free = (a, b) => !pass.some((g) => a < g.s1 + 0.25 && b > g.s0 - 0.25);
    const top0 = n > 1 ? G : eave, holes = [], high = [];
    let door = o.kind === 'court' ? -1 : m > 2 ? 1 + Math.floor(r(1) * (m - 2)) : r(2) < 0.35 ? 0 : -1;
    if (door >= 0 && !free(C(door) - 0.8, C(door) + 0.8)) door = m > 2 ? (door + 1 < m ? door + 1 : door - 1) : -1;
    if (L < 2.4) { flat(F, mat, 0, L, 0, top0, e0); if (n > 1) flat(F, mat, 0, L, top0, eave, e1); return; }
    if (o.arcade) {
      // Piers of brick under the floor above; the shops stand back behind them.
      const D = o.arcade, pier = 0.95, aw = w - pier, hA = Math.min(G - 0.55, 4.2);
      for (let k = 0; k < m; k++) holes.push({ s0: C(k) - aw / 2, s1: C(k) + aw / 2, h0: 0, h1: hA, r: 0.75, fill: 'pass' });
      band(F, mat, 0, top0, holes, e0);
      const B = side(F.P(0, -D), F.P(L, -D)), back = [];
      for (const g of pass) back.push({ s0: g.s0, s1: g.s1, h0: 0, h1: g.h1, r: 0.5, fill: 'pass', walk: 1 });
      for (let k = 0; k < m; k++) { const c = C(k), sw = k === door ? 0.8 : Math.min(1.6, w / 2 - 0.5), shut = at(F.P(c), 3) < 0.35; if (!free(c - sw, c + sw)) continue; back.push({ s0: c - sw, s1: c + sw, h0: 0, h1: 3.1, r: 0.5, fill: k === door ? (life?.door(B, c), o.inside?.stairs(F, c, D + 0.5) ? 'room' : 'boards') : shut ? 'boards' : o.inside?.shop(F, c, w - 0.44, [c - sw, c + sw, 3.1], D + 0.5, B) ? 'room' : (life?.board(B, [c - sw, c + sw, 3.1], 0.5), 'dark') }); }
      shade(0.3, () => band(B, mat, 0, top0, back, e0));
      level(F, 'sidewalk', 0, L, -D, -0.02, 0.05, [seed, 2, o.sure, 0], 0.34);
    } else {
      for (const g of pass) holes.push({ s0: g.s0, s1: g.s1, h0: 0, h1: g.h1, r: g.r ?? 0.4, fill: 'pass', walk: 1 });
      if (o.only) holes.push(...o.only);
      for (let k = 0; k < m && !o.only; k++) {
        const c = C(k), x = at(F.P(c), 3);
        if (!free(c - 0.6, c + 0.6)) { if (o.kind === 'main' && n > 1 && G > 4.8) high.push({ s0: c - 0.42, s1: c + 0.42, h0: 3.75, h1: 4.4, r: 0.3, fill: 'dark' }); continue; }
        if (k === door) { life?.door(F, c, o.rich); holes.push({ s0: c - 0.7, s1: c + 0.7, h0: 0, h1: 2.7, r: 0.4, fill: n > 2 && o.inside?.stairs(F, c, 0.4) ? 'room' : 'boards' }); if (o.kind === 'main' && r(6) < 0.55) porch(F, c, 1.5, 2.7, e0); } else if (o.kind === 'main' || (o.kind === 'lane' && x < 0.42)) {
          const sw = Math.min(1.75, w / 2 - 0.5);
          holes.push({ s0: c - sw, s1: c + sw, h0: 0, h1: 3.05, r: 0.6, fill: at(F.P(c), 4) < 0.3 ? 'boards' : o.inside?.shop(F, c, w - 0.44, [c - sw, c + sw, 3.05], 0.6) ? 'room' : (life?.board(F, [c - sw, c + sw, 3.05], 0.6), 'dark') });
          if (n > 1 && G > 4.8) high.push({ s0: c - 0.42, s1: c + 0.42, h0: 3.75, h1: 4.4, r: 0.3, fill: 'dark' });
        } else if (o.kind === 'court' && x < 0.5) holes.push({ s0: c - 0.55, s1: c + 0.55, h0: 0, h1: 2.4, r: 0.35, fill: 'boards' });
        else if (x < 0.85) holes.push({ s0: c - 0.45, s1: c + 0.45, h0: 1.9, h1: 2.9, r: 0.3, fill: x < 0.6 ? 'boards' : 'dark' });
      }
      const split = high.length ? 3.4 : top0;
      band(F, mat, 0, split, holes, e0);
      if (high.length) band(F, mat, split, top0, high, e0);
    }
    // The floors above: windows two to a bay, their sills in line; a ledge at each floor.
    const row = o.row ?? rowOf(L, o.kind, o.sparse);
    const bal = o.balcony && n > 2 && L > 9;
    for (let f = 1; f < n; f++) {
      const h = G + (f - 1) * FLOOR_H, hT = f === n - 1 ? eave : h + FLOOR_H, l = [], tall = bal && f === 1;
      for (const c of row) { const x = at(F.P(c), 10 + f), own = o.win?.(f, c); if (x < 0.06 && !own) continue; l.push({ s0: c - 0.52, s1: c + 0.52, h0: h + (own?.lo ?? (tall ? 0.12 : 0.95)), h1: h + (own?.hi ?? 2.45), r: 0.28, fill: own?.fill ?? (x < 0.55 ? 'boards' : 'dark') }); }
      band(F, mat, h, hT, l, e1);
      if (o.kind !== 'court' && !tall && !o.sparse) ledge(F, mat, 0, L, h - 0.1, h + 0.1, 0.11, [seed, 0, o.sure, tone ? Math.max(1, tone - 25) : 0]);
      if (tall) {
        // A balcony along it, on vaults or beams, a parapet of boards.
        const d = 1.15, eb = [seed, 0, o.sure, tone], ew = [seed, 0, o.sure, 0];
        ledge(F, mat, 0.2, L - 0.2, h - 0.35, h + 0.1, d, eb);
        if (o.step) level(F, 'slabs', 0.2, L - 0.2, 0, d - 0.09, h + 0.11, [seed, 2, o.sure, 0]);
        flat(F, 'wood', 0.2, L - 0.2, h + 0.1, h + 1, ew, d - 0.03);
        q('wood', [[...F.P(0.2, d - 0.09), h + 0.1], [...F.P(L - 0.2, d - 0.09), h + 0.1], [...F.P(L - 0.2, d - 0.09), h + 1], [...F.P(0.2, d - 0.09), h + 1]], [-F.n[0], -F.n[1], 0], [[0, 0], [L, 0], [L, 0.9], [0, 0.9]], ew);
        for (const [s, sg] of [[0.2, -1], [L - 0.2, 1]]) q('wood', [[...F.P(s, 0), h - 0.35], [...F.P(s, d - 0.03), h - 0.35], [...F.P(s, d - 0.03), h + 1], [...F.P(s, 0), h + 1]], [F.d[0] * sg, F.d[1] * sg, 0], [[0, 0], [d, 0], [d, 1.35], [0, 1.35]], ew);
      }
    }
  }

  // ---- roofs, edge by edge
  const clip = (poly, f) => { const o = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b); if (fa >= 0) o.push(a); if ((fa > 0 && fb < 0) || (fa < 0 && fb > 0)) { const t = fa / (fa - fb); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; };
  const big = (r) => r.length > 2 && Math.abs(ringArea(shut(r))) > 0.02;
  /** A roof over a convex ring. o: {eave, slope, over (a list, by edge, or one for all), free: which edges it falls to (the others
   * end in a gable on the wall below), court: a convex ring open to the sky, most: how high it may rise, mat, e}. Draws the
   * gables too. Returns how high it is at a point. */
  function roof(ring, o) {
    const { eave, mat = 'roof', e, court } = o, N = ring.length, slope = o.slope ?? 0.36, overs = Array.isArray(o.over) ? o.over : ring.map(() => o.over ?? 0.55);
    const E = ring.map((p, i) => side(p, ring[(i + 1) % N])), d = E.map((s) => (p) => -((p[0] - s.a[0]) * s.n[0] + (p[1] - s.a[1]) * s.n[1]));
    let free = ring.map((_, i) => o.free?.[i] ?? true);
    if (free.filter(Boolean).length < 1) free = free.map(() => true);
    const cs = court ? court.map((p, i) => { const s = side(p, court[(i + 1) % court.length]); return (q2) => (q2[0] - s.a[0]) * s.n[0] + (q2[1] - s.a[1]) * s.n[1]; }) : [];
    const height = (p) => { let v = Infinity; for (let i = 0; i < N; i++) if (free[i]) v = Math.min(v, d[i](p)); if (cs.length) v = Math.min(v, Math.max(...cs.map((c) => c(p)))); return v; };
    // How far in is it from the eaves at the most? Another edge joins them while that is too much.
    const deepest = () => { let v = 0; for (const p of ring) v = Math.max(v, height(p)); const b = boxOf(ring); if (b) for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const p = [b.c[0] + b.u[0] * b.L * (i / 8 - 0.5) + b.v[0] * b.W * (j / 8 - 0.5), b.c[1] + b.u[1] * b.L * (i / 8 - 0.5) + b.v[1] * b.W * (j / 8 - 0.5)]; if (d.every((f) => f(p) >= 0)) v = Math.max(v, height(p)); } return v; };
    for (let k = 0; k < N && deepest() * slope > (o.most ?? 3.6) && free.includes(false); k++) {
      let best = -1, far = -1;
      free.forEach((f, i) => { if (f) return; const m = E[i].P(E[i].L / 2, -0.01), v = height(m) * Math.min(1, E[i].L / 6); if (v > far) { far = v; best = i; } });
      free[best] = true;
    }
    // The outline with its overhang.
    const G = [];
    for (let i = 0; i < N; i++) {
      const p = E[(i + N - 1) % N], s = E[i], op = free[(i + N - 1) % N] ? overs[(i + N - 1) % N] : 0, os = free[i] ? overs[i] : 0, cr = p.d[0] * s.d[1] - p.d[1] * s.d[0], a = [ring[i][0] + p.n[0] * op, ring[i][1] + p.n[1] * op], b = [ring[i][0] + s.n[0] * os, ring[i][1] + s.n[1] * os];
      if (Math.abs(cr) < 0.3) G.push(a, b); else { const t = ((b[0] - a[0]) * s.d[1] - (b[1] - a[1]) * s.d[0]) / cr; G.push([a[0] + p.d[0] * t, a[1] + p.d[1] * t]); }
    }
    const put = (poly, n, h) => { if (!big(poly)) return; const L = Math.hypot(n[0] * slope, n[1] * slope, 1), nn = [n[0] * slope / L, n[1] * slope / L, 1 / L], b = M.buf(mat, T, poly.length), i0 = b.n, r = ringArea(shut(poly)) > 0 ? poly : poly.toReversed(); for (const p of r) { b.pos.push(p[0] - b.ox, h(p), -(p[1] - b.oy)); b.nrm.push(nn[0], nn[2], -nn[1]); b.uv.push(0, 0); b.ext.push(e[0], 2, e[2], e[3] ?? 0); b.n++; } for (let k = 2; k < r.length; k++) b.idx.push(i0, i0 + k - 1, i0 + k); };
    for (let i = 0; i < N; i++) if (free[i]) {
      let poly = G;
      for (let j = 0; j < N && poly.length; j++) if (j !== i && free[j]) poly = clip(poly, (p) => d[j](p) - d[i](p));
      const h = (p) => eave + slope * d[i](p);
      if (!cs.length) { put(poly, E[i].n, h); continue; }
      for (let k = 0; k < cs.length; k++) { let part = poly; for (let l = 0; l < cs.length && part.length; l++) if (l !== k) part = clip(part, (p) => cs[k](p) - cs[l](p)); put(clip(part, (p) => cs[k](p) - d[i](p)), E[i].n, h); }
    }
    for (let k = 0; k < cs.length; k++) {
      let poly = clip(G, (p) => cs[k](p) + 0.4);
      for (let l = 0; l < cs.length && poly.length; l++) if (l !== k) poly = clip(poly, (p) => cs[k](p) - cs[l](p));
      for (let j = 0; j < N && poly.length; j++) if (free[j]) poly = clip(poly, (p) => d[j](p) - cs[k](p));
      const s = side(court[k], court[(k + 1) % court.length]);
      put(poly, [-s.n[0], -s.n[1]], (p) => eave + slope * cs[k](p));
      if (s.L > 0.5) q(o.gable ?? 'brick', [[...s.P(0, -0.05), eave - 0.02], [...s.P(s.L, -0.05), eave - 0.02], [...s.P(s.L, 0.3), eave - 0.02], [...s.P(0, 0.3), eave - 0.02]], [0, 0, -1], [[0, 0], [s.L, 0], [s.L, 0.35], [0, 0.35]], [e[0], 0, e[2], o.tone ?? 0]);
    }
    // The boards along the eaves; the gables on the walls it doesn't fall to.
    for (let i = 0; i < N; i++) {
      const s = E[i];
      // (Under the eaves a narrow strip across the top of the wall: no daylight between it and the roof.)
      if (free[i] && s.L > 0.5) { const o1 = Math.min(0.05, overs[i]), g = o.gable ?? 'brick'; q(g, [[...s.P(0, o1), eave - 0.02], [...s.P(s.L, o1), eave - 0.02], [...s.P(s.L, -0.3), eave - 0.02], [...s.P(0, -0.3), eave - 0.02]], [0, 0, -1], [[0, 0], [s.L, 0], [s.L, 0.35], [0, 0.35]], [e[0], 0, e[2], o.tone ?? 0]); }
      if (free[i]) { const o1 = overs[i]; if (o1 > 0.1 && s.L > 0.5) flat(s, 'wood', -0.1, s.L + 0.1, eave - slope * o1 - 0.16, eave - slope * o1 + 0.01, [e[0], 2, e[2], 0], o1 - 0.02); continue; }
      if (!o.gable) continue;
      const cuts = [0, s.L];
      for (let k = 1; k < 24; k++) cuts.push((s.L * k) / 24);
      cuts.sort((a, b) => a - b);
      const hs = cuts.map((t) => Math.max(0, height(s.P(t, 0)) * slope));
      for (let k = 1; k < cuts.length; k++) { if (hs[k] < 0.02 && hs[k - 1] < 0.02) continue; q(o.gable, [[...s.P(cuts[k - 1]), eave], [...s.P(cuts[k]), eave], [...s.P(cuts[k]), eave + hs[k]], [...s.P(cuts[k - 1]), eave + hs[k - 1]]], [s.n[0], s.n[1], 0], [[cuts[k - 1], eave], [cuts[k], eave], [cuts[k], eave + hs[k]], [cuts[k - 1], eave + hs[k - 1]]], [e[0], 0, e[2], o.tone ?? 0]); }
    }
    return (p) => eave + slope * Math.max(0, height(p));
  }
  /** A flat roof with a parapet round it, now and then a hut over the stairs and an awning. */
  function terrace(ring, h, { mat, seed, sure, tone = 0, bare = false }) {
    const r = ringArea(shut(ring)) > 0 ? ring : ring.toReversed(), e = [seed, 0, sure, tone], t = 0.4, H = 0.95;
    fan(ring, h, 'sidewalk', [seed, 2, sure, 0]);
    r.forEach((p, i) => {
      const F = side(p, r[(i + 1) % r.length]);
      if (F.L < 0.5) return;
      flat(F, mat, 0, F.L, h, h + H, e); level(F, mat, 0, F.L, -t, 0, h + H, [seed, 2, sure, tone]);
      q(mat, [[...F.P(0, -t), h], [...F.P(F.L, -t), h], [...F.P(F.L, -t), h + H], [...F.P(0, -t), h + H]], [-F.n[0], -F.n[1], 0], [[0, 0], [F.L, 0], [F.L, H], [0, H]], [seed, 1, sure, tone]);
    });
    const b = boxOf(ring);
    if (bare || !b || b.W < 8) return;
    const P = (x, y) => [b.c[0] + b.u[0] * x + b.v[0] * y, b.c[1] + b.u[1] * x + b.v[1] * y], ang = Math.atan2(b.u[1], b.u[0]), c = P(-b.L * 0.22, b.W * 0.12);
    box(M, mat, T, c, h, 3.4, 2.4, 2.4, ang, e, 'top');
    if (hash(...c, 4) < 0.5) {
      const a = P(b.L * 0.16, -b.W * 0.08), ew = [seed, 2, sure, 0];
      for (const [x, y] of [[-1.7, -1.3], [1.7, -1.3], [1.7, 1.3], [-1.7, 1.3]]) { const p = [a[0] + b.u[0] * x + b.v[0] * y, a[1] + b.u[1] * x + b.v[1] * y]; box(M, 'wood', T, p, h, 0.09, 0.09, 2.2, ang, ew, 'top'); }
      const c4 = [[-1.9, -1.5], [1.9, -1.5], [1.9, 1.5], [-1.9, 1.5]].map(([x, y]) => [a[0] + b.u[0] * x + b.v[0] * y, a[1] + b.u[1] * x + b.v[1] * y, h + 2.2 + (y > 0 ? 0.25 : 0)]);
      q('cloth', c4, Z, [[0, 0], [3.8, 0], [3.8, 3], [0, 3]], ew);
    }
  }
  /** Level ground or floor over a convex ring. */
  function fan(ring, h, mat, e, dim) {
    const r = ringArea(shut(ring)) > 0 ? ring : ring.toReversed(), b = M.buf(mat, T, r.length), i0 = b.n;
    for (const p of r) { b.pos.push(p[0] - b.ox, h, -(p[1] - b.oy)); b.nrm.push(0, 1, 0); b.uv.push(p[0] - b.ox, p[1] - b.oy); b.ext.push(e[0], e[1], e[2], e[3] ?? 0); b.n++; }
    for (let k = 2; k < r.length; k++) b.idx.push(i0, i0 + k - 1, i0 + k);
    if (dim !== undefined) (b.dim ??= []).push([i0, b.n, dim]);
  }
  /** A tree: an umbrella pine, a cypress or a fruit tree. */
  function tree(p, kind, sure, h = 0) {
    const s = 0.8 + 0.45 * at(p, 21), e = [seedOf(p, 22), 2, sure, kind === 'cypress' ? 1 : 0], crown = kind === 'cypress' ? [[0.01, 1], [0.95, 2.4], [0.75, 6], [0.01, 9]] : kind === 'pine' ? [[0.01, 6.6], [3.1, 7.3], [2.7, 8.6], [0.01, 9.4]] : [[0.01, 1.4], [1.9, 2.3], [1.75, 3.7], [0.01, 4.8]];
    // (These are the simple ones, drawn until the grown ones are there, plants.mjs: the foot stays, within their trunks, to stop a walker.)
    (M.trees ??= []).push({ p, kind, s, h, sure });
    lathe(M, 'wood', T, p, h, [[0.1 * s, 0], [0.09 * s, kind === 'fruit' ? 0.95 : 1.6 * s]], 4, [e[0], 2, sure, 0]);
    if (kind === 'pine') lathe(M, 'tree', T, p, h, [[0.09 * s, 1.6 * s], [0.09 * s, 7 * s]], 4, [e[0], 2, sure, 0]);
    lathe(M, 'tree', T, p, h, crown.map(([r, y]) => [r * s, y * s]), 7, e);
  }
  /** A column on its base, `r` thick. */
  const COL = (h, r) => [[r * 1.3, 0], [r * 1.3, r * 0.4], [r, r * 0.7], [r * 0.86, h - r * 2.1], [r * 1.3, h - r * 0.5], [r * 1.3, h]];
  function column(p, h0, h, r, e, seg = 7) { lathe(M, 'column', T, p, h0, COL(h, r), seg, e); }
  return { q, side, flat, level, ledge, hole, band, shade, archHead, porch, front, roof, terrace, fan, tree, column };
}

/** A front's bays: how many, how wide, the middle of each. */
export function bays(L, kind) { const m = Math.max(1, Math.round((L - 0.9) / (kind === 'court' ? 3.6 : 4.7))), w = (L - 0.9) / m; return { m, w, C: (k) => 0.45 + w * (k + 0.5) }; }
/** Where the windows of the floors above are: two to a bay, or one. */
export function rowOf(L, kind, sparse) { const { m, w } = bays(L, kind), N = m * (sparse ? 1 : w > 3.9 ? 2 : 1), ww = (L - 0.9) / N; return Array.from({ length: N }, (_, k) => 0.45 + ww * (k + 0.5)); }
/** A convex ring moved in by `d` on every side, or by d[i] on the side i (empty when nothing is left). */
export function shrink(ring, d) {
  let r = open(ring);
  const n = r.length, S = r.map((p, i) => { const b = r[(i + 1) % n], L = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1; return { p, n: [-(b[1] - p[1]) / L, (b[0] - p[0]) / L], d: Array.isArray(d) ? d[i] : d }; });
  for (const s of S) { const o = [], f = (p) => (p[0] - s.p[0]) * s.n[0] + (p[1] - s.p[1]) * s.n[1] - s.d; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], fa = f(a), fb = f(b); if (fa >= 0) o.push(a); if ((fa > 0 && fb < 0) || (fa < 0 && fb > 0)) { const t = fa / (fa - fb); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } r = o; if (r.length < 3) return []; }
  return r;
}
export { middle };
