// Ostia in 3D (Phase 6, docs/pompeii-3d-plan.md): the two houses whose upper floors are known best, about AD 200: what stands over
// the shops of the House of Diana, up to a room under its roof, and the whole House of the Painted Vaults, a lodging house as it
// seems. Which rooms there were, and in what order, is what the excavators found, as ostia-antica.org tells it; no measures were
// published where we looked, so the sizes are ours, the heights estimates, and the furniture is after what was found upstairs in a
// house at Herculaneum. All rooms go into the rooms' own file, with their heights (rooms.mjs); where one can walk up there goes to
// R.wells, for walk.mjs. Used by places.mjs.
import { beam, box, lathe, quad, triangles } from '../mesh.mjs';
import { union } from '../geom.mjs';
import { FLOOR_H, GROUND_H, GUESS, LIKE, RECORDED } from './houses.mjs';
import { LEVEL } from './rooms.mjs';
import { figures } from './mosaics.mjs';

const T = 'then', WHITE = 225, SLAB = 0.25;
/** The floors above the shops: how high each lies. */
export const DIANA_FLOORS = [0, 1, 2, 3].map((k) => (k ? GROUND_H + (k - 1) * FLOOR_H : 0)), VOLTE_G = 4.2;
/** Where the House of Diana's windows are over its shops, along the Via di Diana and on the street to the west: as its rooms need them. */
export const DIANA_ROWS = { south: [1.7, 4.2, 6.9, 9.3, 11.6, 13.9, 16.2, 18.7, 21.4, 24.1, 27.1], west: [1.64, 4.03, 6.6, 8.81, 11.19, 13.58, 15.97, 18.36] };

/** Of the windows to the west on the first floor, those with nothing behind them. */
export const DIANA_DARK = [1.64, 11.19, 13.58];

/** K: places.mjs' own tools. */
export function drawUpstairs(M, B, R, K) {
  const { side, front, flat, roof, porch } = B, { I, chamber, inner, inWall, level, sheet, steps, record, put, block, shelf, seedAt } = R, { door, holes, onWall, laid, table, bench, basin, frame, DIANA, VOLTE } = K;
  /** The walls' paint, laid out from the floor at h up; floors: herringbone brick, large bricks, plain mortar. */
  const paint = (seed, h, sure = RECORDED) => ({ mat: 'plaster-in', e: [seed, 1, sure, h > 1 ? Math.round(h * 10) : 0] });
  const HERRING = (sure = RECORDED) => ({ mat: 'mosaic', e: [160, 2, sure, 1] }), BRICKS = (sure = RECORDED) => ({ mat: 'mosaic', e: [161, 2, sure, 2] }), MORTAR = (sure = GUESS) => ({ mat: 'mosaic', e: [162, 2, sure, 3] }), TESS = (sure = RECORDED, seed = 20) => ({ mat: 'mosaic', e: [seed, 2, sure, 0] });
  const flatCeil = (sure = GUESS) => ({ kind: 'flat', mat: 'wood', e: [90, 2, sure, 0] });

  /** Stairs of travertine from floor to floor, in two flights round a wall. o: {x0, y0, x1, y1: the shaft; its first flight goes up
   * along y at the side of x0, the second comes back at the side of x1; start: where the first step is, levels: how high the floors
   * lie, n: how many steps each flight has, [first, second] for every floor, run: how deep they are, top: the ceiling, wall: the
   * paint's seed, doors: every opening in its walls, with its true height, shut: what is in the wall that ends it at the top, kind,
   * host}. */
  function well(P, o) {
    const { x0, y0, x1, y1, levels, n, run = 0.28, doors, top, sure = RECORDED, high = LIKE, kind, host } = o, t = o.t ?? 0.3, w = (x1 - x0 - t) / 2, xa = x0 + w, xb = x1 - w, yH = o.start + n[0][0] * run, N = levels.length - 1;
    const base = (k) => (k ? levels[k] : LEVEL), rise = (k) => (levels[k + 1] - base(k)) / (n[k][0] + n[k][1]), half = (k) => base(k) + rise(k) * n[k][0], a = (k) => (k ? yH - n[k][0] * run : o.start), b = (k) => yH - n[k - 1][1] * run;
    const ys = Math.min(...levels.flatMap((_, k) => (k ? [b(k), ...(k < N ? [a(k)] : [])] : []))), es = (k) => [60 + k, 2, k ? high : sure, 0], soft = [230, 1, high, 0], pu = P.u, pv = P.v;
    const paintOf = (k) => ({ mat: 'plaster-in', e: [o.wall ?? WHITE, 1, k ? high : sure, k ? Math.round(levels[k] * 10) : 0] });
    /** A wall seen from its left as one goes from p to q round the room it belongs to, from foot up to h. */
    const put1 = (p, q, k, foot, h, list = []) => { const F = side(P(...q), P(...p)); I.at(...F.P(F.L / 2)); inner(F, h, paintOf(k), inWall(F, list.filter((d) => (d.h0 ?? 0) >= foot - 0.4 && (d.h0 ?? 0) < h - 0.5), 0.65), { foot, floorMat: 'slabs', cell: 1.4 }); };
    const slope = (xl, xr, yl, yh, hl, hh) => { const s = (hh - hl) / (yh - yl), l = Math.hypot(s, 1); sheet('plaster-in', [[...P(xl, yl), hl], [...P(xr, yl), hl], [...P(xr, yh), hh], [...P(xl, yh), hh]], [(pv[0] * s) / l, (pv[1] * s) / l, -1 / l], soft, { cell: 1 }); };
    I.at(...P((x0 + x1) / 2, (y0 + y1) / 2));
    for (let k = 0; k < N; k++) {
      const r = rise(k), hh = half(k), up = levels[k + 1];
      steps(P(x0 + w / 2, a(k)), pv, w, n[k][0], run, r, es(k), 'slabs', base(k), false);
      steps(P(xb + w / 2, yH), [-pv[0], -pv[1]], w, n[k][1], run, r, es(k), 'slabs', hh, false);
      level('slabs', P.box(x0, yH, x1, y1), hh, es(k), false, 1);
      if (k) { slope(x0, xa, a(k), yH, base(k) - SLAB, hh - SLAB); level('plaster-in', P.box(x0, yH, x1, y1), hh - SLAB, soft, true, 1); slope(xb, x1, yH, b(k + 1), hh - SLAB, up - SLAB); }
    }
    for (let k = 1; k <= N; k++) {
      const last = k === N, ya = last ? ys : a(k), h = levels[k];
      for (const [xl, xr, y] of [[x0, xa, ya], [xa, xb, ys], [xb, x1, b(k)]]) { level('slabs', P.box(xl, y0, xr, y), h, es(k), false, 1); level('plaster-in', P.box(xl, y0, xr, xl === x0 && last ? y + 0.1 : y), h - SLAB, soft, true, 1); }
    }
    for (let k = 0; k <= N; k++) {
      const f = base(k), h = k < N ? levels[k + 1] : top, hh = k < N ? half(k) : f;
      if (!k) {
        // (Under the second flight nothing is seen.)
        put1([x0, y0], [xa, y0], k, f, h, doors); put1([x0, y1], [x0, y0], k, f, h, doors); put1([x1, y0], [x1, y1], k, hh, h, doors); put1([x1, y1], [x0, y1], k, hh, h, doors);
        put1([xa, y0], [xa, yH], k, f, h); put1([xb, yH], [xb, ys], k, hh, h); put1([xa, yH], [xb, yH], k, hh, h);
      } else {
        put1([x0, y0], [x1, y0], k, f, h, doors); put1([x1, y0], [x1, y1], k, f, h, doors); put1([x1, y1], [x0, y1], k, f, h, doors); put1([x0, y1], [x0, y0], k, f, h, doors);
        put1([xa, ys], [xa, yH], k, f, h); put1([xb, yH], [xb, ys], k, f, h); put1([xa, yH], [xb, yH], k, f, h); put1([xb, ys], [xa, ys], k, f, h);
      }
      if (k === N) { put1([xa, ys], [x0, ys], k, f, h, o.shut ? [{ p: P(x0 + w / 2, ys + 0.08), dir: pv, w: 0.9, h0: f, h1: f + 2.05, fill: 'boards' }] : []); put1([x0, ys + 0.1], [xa, ys + 0.1], k, f - SLAB, h); }
      record(kind, P.box(x0, y0, x1, y1), host, k ? [f, h] : null);
    }
    level('plaster-in', P.box(x0, y0, x1, y1), top, soft, true, 1.5); level('wood', P.box(x0 - 0.15, y0 - 0.15, x1 + 0.15, y1 + 0.15), top + 0.15, [0, 2, high, 0], true, 50);
    // For the walkers: under each floor's own stairs how high the ground goes, and where one steps from one floor's map to the next's.
    R.wells.push({
      host, ring: P.box(...o.house), floors: levels.map((h, k) => ({
        h, ...(k < N ? { stairs: [[P.box(x0, k ? a(k) : y0, xa, yH), half(k) + 0.1], [P.box(x0, yH, x1, y1), half(k) + 0.1], [P.box(xb, b(k + 1), x1, yH), levels[k + 1] + 0.1]], up: [P(xb + w / 2, b(k + 1) + 0.6), P(xb + w / 2, b(k + 1) - 0.5)] } : {}),
      })),
    });
    return { xa, xb, yH, ys, half };
  }

  // ---- what stands in the rooms; h: the floor's height
  const legs = (P0, w, d, h, hh, ang, seed, sure) => { const c = Math.cos(ang), s = Math.sin(ang); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) block('wood', [P0[0] + (c * x * (w - 0.08) - s * y * (d - 0.08)) / 2, P0[1] + (s * x * (w - 0.08) + c * y * (d - 0.08)) / 2], 0.07, 0.07, h, hh, ang, seed, sure); };
  /** A bed of wood along `ang` turned by a quarter if `turn`: with a board at its head, a blanket on it. */
  function bed(c, ang, h, seed, { w = 1.9, d = 0.85, cloth = 1, sure = GUESS } = {}) {
    const u = [Math.cos(ang), Math.sin(ang)]; I.at(...c); legs(c, w, d, h, 0.42, ang, seed, sure);
    block('wood', c, w, d, h + 0.4, 0.1, ang, seed, sure); block('cloth', c, w - 0.08, d - 0.06, h + 0.5, 0.16, ang, seed, sure, cloth); block('cloth', [c[0] - u[0] * (w / 2 - 0.25), c[1] - u[1] * (w / 2 - 0.25)], 0.34, d - 0.16, h + 0.66, 0.09, ang, seed + 9, sure, 0);
    block('wood', [c[0] - u[0] * (w / 2 - 0.02), c[1] - u[1] * (w / 2 - 0.02)], 0.05, d, h, 0.98, ang, seed, sure);
  }
  const chest = (c, ang, h, seed, w = 0.95) => { I.at(...c); block('wood', c, w, 0.48, h, 0.5, ang, seed); block('wood', c, w + 0.05, 0.53, h + 0.5, 0.06, ang, seed + 20); };
  /** A cupboard hung on a wall, or one that stands: two doors, in the upper half of the one for the household gods a small temple's front. */
  function cupboard(F, s, h, seed, shrine = false) {
    const H = shrine ? 1.55 : 1.35, w = shrine ? 0.72 : 1.05, d = 0.38, c = F.P(s, d / 2 + 0.01); I.at(...c); block('wood', c, w, d, h, H, F.ang, seed); block('wood', c, w + 0.1, d + 0.08, h + H, 0.07, F.ang, seed + 25);
    const e = [seed + 45, 0, GUESS, 0]; for (const [a, b] of [[-w / 2 + 0.04, -0.015], [0.015, w / 2 - 0.04]]) R.upright(F, 'wood', s + a, s + b, h + (shrine ? 0.72 : 0.08), h + H - 0.06, e, d + 0.018);
    if (shrine) for (const x of [-0.2, 0, 0.2]) lathe(I, 'bronze', T, F.P(s + x, d / 2 + 0.1), h + H + 0.07, [[0.045, 0], [0.03, 0.03], [0.04, 0.1], [0.015, 0.16], [0.028, 0.19], [0.001, 0.23]], 7, [90, 2, GUESS, 0]);
  }
  /** A small round table of marble on one leg; a lamp of clay on a stand of bronze; a stool. */
  const round3 = (c, h, seed) => { I.at(...c); lathe(I, 'marble', T, c, h, [[0.17, 0], [0.17, 0.04], [0.05, 0.08], [0.045, 0.62], [0.1, 0.68], [0.36, 0.7], [0.36, 0.735], [0.001, 0.735]], 14, [seed, 2, GUESS, 0]); };
  const lamp = (c, h, on = 0) => { I.at(...c); if (!on) lathe(I, 'bronze', T, c, h, [[0.14, 0], [0.13, 0.02], [0.018, 0.05], [0.014, 1.12], [0.09, 1.15], [0.09, 1.17], [0.001, 1.17]], 8, [90, 2, GUESS, 0]); lathe(I, 'jar', T, c, h + (on || 1.17), [[0.045, 0], [0.06, 0.02], [0.02, 0.045], [0.001, 0.04]], 8, [150, 2, GUESS, 0]); };
  const stool = (c, ang, h, seed) => { I.at(...c); block('wood', c, 0.38, 0.38, h + 0.4, 0.05, ang, seed); legs(c, 0.38, 0.38, h, 0.4, ang, seed, GUESS); };
  /** A statue about a metre high, in a gown, on a low base. */
  const statue = (c, h, ang, seed, sure = LIKE) => { I.at(...c); box(I, 'marble', T, c, h, 0.42, 0.3, 0.14, ang, [seed, 0, sure, 0], 'top'); lathe(I, 'marble', T, c, h + 0.14, [[0.15, 0], [0.16, 0.04], [0.125, 0.28], [0.14, 0.5], [0.165, 0.66], [0.13, 0.73], [0.05, 0.77], [0.045, 0.8], [0.075, 0.86], [0.07, 0.94], [0.001, 1]], 12, [seed, 2, sure, 0], 1.15, 0.78, ang); };
  /** A cooking bench of masonry along a wall F, from s0 to s1: a low arch for the wood under it, embers and pots on it. */
  function hearth(F, s0, s1, h, sure, arches = 1) {
    const d = 0.72, m = (s0 + s1) / 2, c = F.P(m, d / 2), H = side(F.P(s0, d), F.P(s1, d)), seed = seedAt(c); I.at(...c); box(I, 'brick', T, c, h, s1 - s0, d, 0.82, F.ang, [seed, 0, sure, 100], 'top');
    for (let k = 0; k < arches; k++) { const x = ((k + 0.5) * (s1 - s0)) / arches, r = Math.min(0.32, (s1 - s0) / arches / 2 - 0.1), G = Math.sign(H.n[0] * F.n[0] + H.n[1] * F.n[1]) > 0 ? H : side(H.b, H.a), pts = [[-r, 0.03], [r, 0.03], ...Array.from({ length: 7 }, (_, j) => [r * Math.cos((j / 6) * Math.PI), 0.3 + r * Math.sin((j / 6) * Math.PI)])]; onWall(G, G === H ? x : G.L - x, h, [[[...pts, pts[0]]]], 'dark', [0, 0, sure, 0], 0.012); }
    for (let k = 0; k < Math.max(1, Math.round((s1 - s0) / 0.75)); k++) { const p = F.P(s0 + 0.4 + k * 0.72, 0.36); if (k % 2) put('pot', p, h + 0.82, seedAt(p), GUESS, 0.9); else { lathe(I, 'bronze', T, p, h + 0.9, [[0.12, 0], [0.18, 0.05], [0.19, 0.13], [0.17, 0.13], [0.001, 0.05]], 10, [90, 2, GUESS, 0]); for (const f of [0, 2.1, 4.2]) block('bronze', [p[0] + 0.12 * Math.cos(f), p[1] + 0.12 * Math.sin(f)], 0.02, 0.02, h + 0.82, 0.09, 0, 90); } }
  }
  /** A seat with a hole over a drain, against a wall F. */
  const seat = (F, s, h, sure) => { const c = F.P(s, 0.28); I.at(...c); box(I, 'brick', T, c, h, 0.8, 0.54, 0.43, F.ang, [70, 0, sure, 100], 'top'); lathe(I, 'dark', T, c, h + 0.432, [[0.11, 0], [0.001, 0.001]], 10, [0, 2, sure, 0]); };

  // ---- painted walls and vaults
  const RED = ['jar', [40, 0, LIKE, 0]], GREEN = ['produce', [120, 0, LIKE, 7]], OCHRE = ['cloth', [30, 0, LIKE, 2]];
  const swag = (w, d, n = 17) => union(...Array.from({ length: n }, (_, k) => {
    // Leaf by leaf along the curve, now to one side and now to the other.
    const x = (k / (n - 1) - 0.5) * w, y = d * ((2 * x) / w) ** 2 - d, a = Math.atan2(8 * d * x, w * w) + (k % 2 ? 0.45 : -0.45), [c, s] = [Math.cos(a), Math.sin(a)], at = (u, v) => [x + c * u - s * v, y + s * u + c * v];
    return [[[at(-0.06, 0), at(0, -0.024), at(0.06, 0), at(0, 0.024), at(-0.06, 0)]]];
  }));
  /** Garlands hung along a wall between its openings, a bird over every other one. */
  function garlands(ring, h, list, at = 1.95) {
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % 4], F = side(q, p), n = Math.max(1, Math.round(F.L / 1.15)), w = F.L / n, cut = inWall(F, list, 0.65);
      for (let k = 0; k < n; k++) { const s = (k + 0.5) * w; if (cut.some((o) => s + w / 2 > o.s0 && s - w / 2 < o.s1 && o.h1 > h + at - 0.4)) continue; onWall(F, s, h + at, swag(w - 0.12, 0.26), ...GREEN, 0.012); if (k % 2) onWall(F, s, h + at - 0.12, figures.bird, ...RED, 0.014, 0.3); }
    });
  }
  /** Shapes on a barrel vault that runs along x over the room (x0, y0, x1, y1), from h up by rise: x along it, y across in the plan. */
  function onVault(P, [x0, y0, x1, y1], h, rise, cx, cy, mp, mat, e, k = 1, out = 0.05) {
    void x0; void x1; const ym = (y0 + y1) / 2, D = (y1 - y0) / 2, z = (y) => h + rise * Math.sqrt(Math.max(0, 1 - ((y - ym) / D) ** 2));
    I.at(...P(cx, cy));
    for (const poly of mp) {
      const { pts, tris } = triangles(poly), b = I.buf(mat, T, pts.length), ids = pts.map((p) => {
        const x = cx + p.x * k, y = cy + p.y * k, g = (z(y + 0.01) - z(y - 0.01)) / 0.02, l = Math.hypot(g, 1), nx = (P.v[0] * g) / l, ny = (P.v[1] * g) / l, [X, Y] = P(x, y);
        b.pos.push(X + nx * out - b.ox, z(y) - out / l, -(Y + ny * out - b.oy)); b.nrm.push(nx, -1 / l, -ny); b.uv.push(p.x * k, p.y * k); b.ext.push(...e); return b.n++;
      });
      for (const [i, j, l] of tris) { const A = pts[i], C = pts[j], E = pts[l], up = (C.x - A.x) * (E.y - A.y) - (C.y - A.y) * (E.x - A.x) > 0; b.idx.push(ids[i], ids[up ? l : j], ids[up ? j : l]); }
    }
  }
  const strip = (x0, y0, x1, y1) => { const n = Math.max(1, Math.ceil((y1 - y0) / 0.16)); return Array.from({ length: n }, (_, k) => { const a = y0 + ((y1 - y0) * k) / n, b = y0 + ((y1 - y0) * (k + 1)) / n; return [[[x0, a], [x1, a], [x1, b], [x0, b], [x0, a]]]; }); };

  // ================================================================== the House of Diana, over its shops
  {
    const P = DIANA, host = 'diana', H = DIANA_FLOORS, h = H[1], up = h + 3.1, row = DIANA_ROWS, S = 0.28;
    const win = (x, y, dir, f = 1, lo = 0.95, hi = 2.45) => door(P(x, y), dir, 1.04, H[f] + hi, { h0: H[f] + lo }), way = (x, y, dir, w = 1, f = 1) => door(P(x, y), dir, w, H[f] + 2.15, { h0: H[f] });
    const well1 = [door(P(26.75, 0.6), P.v, 1.1, 2.7), ...[1, 2, 3].map((f) => win(27.1, S, P.v, f)), way(25.85, 1.75, P.u, 1), { ...way(25.85, 1.75, P.u, 1, 2), fill: 'boards' }, way(25.85, 1.75, P.u, 0.95, 3)];
    well(P, { x0: 26.1, y0: 0.6, x1: 29, y1: 6.9, start: 0.9, levels: H, n: [[16, 9], [9, 8], [9, 8]], top: H[3] + 2.7, doors: well1, kind: 'diana-stairs', host, house: [-1.2, 0, 29.6, 20] });
    // The first floor. The hall at the stairs' head, and north of it two rooms one behind the other; along the street a corridor with
    // three niches in its outer wall, three doors from it into one long room; at the corner a room whose windows began just over the
    // floor; small painted rooms on the street to the west, a kitchen or lavatory over the one below.
    const court = [17.96, 15.99, 14.01, 12.04], niche = [8.1, 12.75, 17.45];
    const D = [
      well1[4], way(20.2, 1.5, P.u), way(23, 6.65, P.v), way(23, 9.8, P.v), way(20.8, 12.85, P.v, 0.9), way(19.75, 15.05, P.u), way(21.8, 15.1, P.u, 0.9), way(4.8, 15.05, P.u, 0.9), way(3.7, 14.2, P.v, 0.9), way(5.8, 1.5, P.u), ...[11.8, 15, 18.2].map((x) => way(x, 2.6, P.v, 1.1)),
      ...row.south.slice(0, 10).map((x, k) => (k < 2 ? win(x, S, P.v, 1, 0.2, 1.25) : win(x, S, P.v))), ...row.west.filter((s) => !DIANA_DARK.includes(s)).map((s) => win(S, 20 - s, P.u, 1, 0.12)),
      ...court.map((x) => win(x, 7 - S, P.v)), ...court.map((x) => win(x, 13.6 + S, P.v)), win(19.4 + S, 8.875, P.u), win(19.4 + S, 11.725, P.u),
      ...niche.map((x, k) => door(P(x, 0.25), P.v, 0.72, h + 1.42, { h0: h, fill: 'back', arch: k === 0 })),
    ];
    const room = (x0, y0, x1, y1, seed, floor, kind, o = {}) => { chamber(P.box(x0, y0, x1, y1), { level: h, h: up, wall: paint(seed, h), floor, ceil: flatCeil(), doors: D, reach: 0.65, kind, host, cell: 1.5, ...o }); return P.box(x0, y0, x1, y1); };
    room(20.4, 0.6, 25.6, 6.4, WHITE, BRICKS(), 'diana-hall'); room(20, 6.9, 25.6, 9.6, 160, BRICKS(LIKE), 'diana-hall'); room(20, 10, 25.6, 12.6, WHITE, HERRING(), 'diana-hall'); room(20, 13.1, 21.6, 17.2, WHITE, HERRING(LIKE), 'diana-hall'); room(5, 14.2, 19.5, 15.9, WHITE, MORTAR(LIKE), 'diana-hall');
    room(6, 0.6, 20, 2.4, 160, BRICKS(LIKE), 'diana-niches');
    room(10.6, 2.8, 19.4, 6.4, 100, TESS(LIKE), 'diana-flat'); room(0.6, 0.6, 5.6, 6.4, 57, { mat: 'mosaic', e: [240, 2, LIKE, 0] }, 'diana-flat'); room(0.6, 14.3, 4.6, 17.2, 160, TESS(), 'diana-flat'); room(0.6, 10.6, 4.6, 14.1, 100, TESS(), 'diana-flat');
    room(22, 13.1, 25.6, 17.2, WHITE, HERRING(LIKE), 'diana-kitchen');
    niche.forEach((x, k) => statue(P(x, 0.44), h, P.ang, 40 + 30 * k));
    // The hall, the long room, the room at the corner.
    { const F = side(P(25.6, 6.9), P(20, 6.9)); chest(P(25.2, 4.9), P.ang + Math.PI / 2, h, 80); bench(P(22.2, 6.1), 1.6, 0.4, P.ang, 'wood', 0.45, GUESS, h); lamp(P(20.8, 5.9), h); cupboard(F, 4.4, h, 60); put('amphora', P(25.25, 9.2), h, 60); put('amphora', P(24.85, 9.25), h, 120); }
    table(P(13.3, 4.9), P.ang, 2, h); table(P(17, 4.5), P.ang + 0.05, 2, h); bed(P(11.6, 5.9), P.ang, h, 60, { cloth: 1 }); lamp(P(18.9, 5.9), h); chest(P(18.95, 3.4), P.ang + Math.PI / 2, h, 110); cupboard(side(P(10.6, 2.8), P(10.6, 6.4)), 1.1, h, 90);
    bed(P(3.3, 5.8), P.ang, h, 95, { cloth: 1, w: 2 }); round3(P(2.4, 3.5), h, 40); stool(P(1.7, 3), P.ang, h, 70); lamp(P(5.2, 5.3), h); cupboard(side(P(5.6, 6.4), P(5.6, 0.6)), 2.6, h, 70);
    // The small painted rooms, one with a cupboard for the household gods.
    bed(P(1.7, 16.75), P.ang, h, 80, { cloth: 3 }); cupboard(side(P(4.6, 14.3), P(0.6, 14.3)), 2.9, h, 100, true); stool(P(3.8, 16.5), P.ang, h, 60); bed(P(3.55, 11.1), P.ang, h, 60, { cloth: 3, w: 1.8 }); chest(P(4.25, 12.9), P.ang + Math.PI / 2, h, 90, 0.8); round3(P(1.4, 12.4), h, 70);
    { const E = side(P(25.6, 17.2), P(25.6, 13.1)); hearth(E, 1.9, 3.7, h, LIKE, 2); seat(side(P(22, 17.2), P(25.6, 17.2)), 0.55, h, LIKE); put('amphora', P(22.4, 13.5), h, 90); put('amphora', P(22.8, 13.45), h, 150); put('pot', P(24, 13.5), h, 40, GUESS, 1.7); }
    // Three floors up, under the roof: a poor room to let.
    const h3 = H[3], P3 = P.box(20.6, 0.6, 25.6, 4.4);
    chamber(P3, { level: h3, h: h3 + 2.6, wall: paint(WHITE, h3, GUESS), floor: MORTAR(), ceil: flatCeil(), doors: [well1[6], win(21.4, S, P.v, 3), win(24.1, S, P.v, 3)], reach: 0.65, kind: 'diana-top', host, cell: 1.2 });
    for (let k = 0; k < 5; k++) { const x = 21.1 + k * 1.05; I.at(...P(x, 2.5)); beam(I, 'wood', T, [...P(x, 0.6), h3 + 2.52], [...P(x, 4.4), h3 + 2.52], 0.14, 0.16, [70 + k * 9, 2, GUESS, 0]); }
    bed(P(21.7, 3.95), P.ang, h3, 120, { cloth: 3, w: 1.75, d: 0.72 }); bed(P(24.65, 3.95), P.ang + Math.PI, h3, 40, { cloth: 0, w: 1.7, d: 0.7 }); chest(P(20.95, 2.2), P.ang + Math.PI / 2, h3, 130, 0.75); put('amphora', P(25.3, 0.9), h3, 90); put('pot', P(22.75, 0.95), h3, 60, GUESS, 1.2); stool(P(22.9, 2.1), P.ang + 0.2, h3, 90); lamp(P(22.9, 2.1), h3, 0.45);
    // (Embers in a pan for the cooking: such rooms had no kitchen.)
    lathe(I, 'bronze', T, P(23.7, 1.5), h3 + 0.12, [[0.15, 0], [0.21, 0.05], [0.22, 0.11], [0.2, 0.11], [0.001, 0.07]], 10, [90, 2, GUESS, 0]); for (const f of [0.4, 2.5, 4.6]) { const c = P(23.7 + 0.15 * Math.cos(f), 1.5 + 0.15 * Math.sin(f)); block('bronze', c, 0.025, 0.025, h3, 0.13, 0, 90); } shelf(P(25.45, 2.9), 0.26, 1, h3 + 1.5, P.ang, 60); put('pot', P(25.45, 2.7), h3 + 1.55, 90, GUESS, 0.7); put('pot', P(25.45, 3.1), h3 + 1.55, 140, GUESS, 0.6);
  }

  // ================================================================== the House of the Painted Vaults
  {
    // It stands alone, with light from all four sides and no court: a corridor through the middle, rooms on both sides, a bar at the
    // north-west corner, the stairs at the north-east. In what order the four rooms on the east lie isn't told; the kitchen stands
    // under the one upstairs, whose drain came down in its corner.
    const P = VOLTE, W = 11.47, L = 19.02, G = VOLTE_G, n = 4, eave = G + 3 * FLOOR_H + 0.3, seed = 74, tone = 112, host = 'volte', h = G, up = G + 3, Q = frame(P(W, L), [-P.u[0], -P.u[1]]), S = 0.28, O = 0.3, c1 = 4.775, c2 = 6.825;
    const way = (x, y, dir, w = 1, f = 0) => door(P(x, y), dir, w, f + 2.2, { h0: f }), win = (x, y, dir, w = 0.95) => door(P(x, y), dir, w, 2.45, { h0: 1.15 }), upper = (x, y, dir) => door(P(x, y), dir, 1.04, h + 2.45, { h0: h + 0.95 });
    const D = [
      door(P(5.8, L - O), P.v, 1.3, 2.75), door(P(5.8, O), P.v, 1.3, 2.75), door(P(O, 7.7), P.u, 1.5, 2.7), door(P(2.6, L - O), P.v, 1.7, 2.85), door(P(O, 16.1), P.u, 1.7, 2.85),
      way(c1, 7.7, P.u, 1.2), way(c1, 3.4, P.u, 1.1), way(2.6, 8.975, P.v, 0.95), way(2.6, 11.35, P.v, 0.95), way(2.6, 13.625, P.v, 0.95), ...[2.4, 5.8, 8.2, 10.9].map((y) => way(c2, y, P.u, 0.95)), door(P(c2, 16.6), P.u, 0.85, 1.78),
      ...[1.6, 3.4, 5.2, 10.2, 12.45].map((y) => win(O, y, P.u)), win(1.7, O, P.v), win(3.5, O, P.v), win(8.96, O, P.v), ...[2.4, 5.8, 8.2, 10.9].map((y) => win(W - O, y, P.u)),
    ];
    const street = door(P(10.015, L - 0.6), P.v, 1.2, 2.7), look = { n, mat: 'brick', tone, seed, sure: LIKE, base: RECORDED, eave, ground: G, kind: 'main' };
    const rows = { n: [2.51, 5.67, 8.87], s: [2.6, 5.8, 8.96], w: [L - 16.76, L - 13.15, L - 9.55, L - 5.95, L - 2.3], e: [2.15, 5.55, 8.35, 11.66, 15.7] }, open = (f) => (f === 1 ? { fill: 'room' } : null);
    const N1 = side(P(W, L), P(0, L)), S1 = side(P(0, 0), P(W, 0)), W1 = side(P(0, L), P(0, 0)), E1 = side(P(W, 0), P(W, L));
    M.at(...P(W / 2, L / 2));
    front(N1, { ...look, row: rows.n, win: open, only: [...holes(N1, D, 0.62), { s0: W - 10.615, s1: W - 9.415, h0: 0, h1: 2.7, r: 0.6, fill: 'room', walk: 1 }] });
    front(S1, { ...look, row: rows.s, win: open, only: holes(S1, D, 0.62) }); front(W1, { ...look, row: rows.w, win: open, only: holes(W1, D, 0.62) }); front(E1, { ...look, row: rows.e, win: open, only: holes(E1, D, 0.62) });
    porch(W1, L - 7.7, 1.55, 2.7, [seed, 0, RECORDED, 0]);
    roof(P.box(0, 0, W, L), { eave, slope: 0.34, most: 99, e: [seed, 2, LIKE, 0], gable: 'brick', tone });
    // Over the door to the stairs, outside, a goddess's head of baked clay.
    { const f = N1.P(W - 10.015, 0.09); M.at(...f); 
      // Her hair, the face before it, a band over the brow, the neck; eyes, nose and mouth.
      const s0 = W - 10.015, e = [230, 2, RECORDED, 0], egg = (out, r, h0, hh, deep) => lathe(M, 'jar', T, N1.P(s0, out), h0, Array.from({ length: 9 }, (_, k) => [Math.max(0.001, r * Math.sin((k * Math.PI) / 8)), (hh * (1 - Math.cos((k * Math.PI) / 8))) / 2]), 14, e, 1, deep, N1.ang), bit = (mat, s, out, w, d, h0, hh) => box(M, mat, T, N1.P(s0 + s, out), h0, w, d, hh, N1.ang, e);
      egg(0.05, 0.2, 3.02, 0.44, 0.55); egg(0.13, 0.125, 3.02, 0.33, 0.75); egg(0.09, 0.19, 3.31, 0.1, 0.75); lathe(M, 'jar', T, N1.P(s0, 0.07), 2.93, [[0.12, 0], [0.07, 0.05], [0.07, 0.16]], 12, e, 1, 0.7, N1.ang);
      for (const x of [-0.05, 0.05]) bit('dark', x, 0.215, 0.04, 0.012, 3.2, 0.016); bit('jar', 0, 0.23, 0.022, 0.035, 3.13, 0.08); bit('dark', 0, 0.212, 0.05, 0.012, 3.092, 0.01); }

    // The ground floor.
    const room = (x0, y0, x1, y1, wall, floor, kind, o = {}) => { const r = P.box(x0, y0, x1, y1); chamber(r, { h: 3.6, wall, floor, ceil: { kind: 'flat', e: [230, 1, LIKE, 0] }, doors: D, reach: 0.65, kind, host, cell: 1.4, ...o }); return r; };
    const X0 = 0.6, X1 = 4.55, X2 = 7.05, X3 = 10.87, g = (s, sure = RECORDED) => paint(s, 0, sure);
    room(5, 0.6, 6.6, 9.8, g(160), TESS(), 'volte-corridor', { open: [2] }); room(5, 9.8, 6.6, 18.42, g(160), HERRING(), 'volte-corridor', { open: [0] });
    room(X0, 6.65, X1, 8.75, g(WHITE), TESS(), 'volte-way'); for (const d of [0.22, 0.42]) laid([[[[d, d], [3.95 - d, d], [3.95 - d, 2.1 - d], [d, 2.1 - d], [d, d]], [[d + 0.07, d + 0.07], [d + 0.07, 2.03 - d], [3.88 - d, 2.03 - d], [3.88 - d, d + 0.07], [d + 0.07, d + 0.07]]]], P(X0, 6.65), P.u, P.v, LEVEL + 0.006, 'mosaic', [90, 2, RECORDED, 0]);
    room(X0, 0.6, X1, 6.2, { ...g(100), dado: { h: 1.05, mat: 'marble', e: [95, 0, RECORDED, 0] } }, { mat: 'mosaic', e: [235, 2, RECORDED, 0] }, 'volte-saloon');
    room(X0, 9.2, X1, 11.2, g(100), TESS(LIKE), 'volte-room'); room(X0, 11.5, X1, 13.4, g(57), TESS(LIKE), 'volte-room');
    const bar = room(X0, 13.85, X1, 18.42, g(WHITE), HERRING(), 'volte-bar'); for (let j = 0; j < 4; j++) { const F = side(bar[(j + 1) % 4], bar[j]), cut = inWall(F, D, 0.65); for (let k = 0; 0.4 + k * 0.6 < F.L - 0.25; k++) { const s = 0.4 + k * 0.6; if (!cut.some((o) => s > o.s0 - 0.25 && s < o.s1 + 0.25)) onWall(F, s, 1.62 + 0.5 * (k % 2), figures.flower, ...RED, 0.012, 0.24); } }
    // The painted vault: yellow, with red and white panels, riders, creatures of the sea and peacocks in them.
    {
      const b = [X2, 0.6, X3, 4.3], v = [2.55, 1.05], xm = (X2 + X3) / 2, ym = 2.45, r = room(...b, g(100), TESS(), 'volte-painted', { h: v[0], ceil: { kind: 'barrel', rise: v[1], mat: 'plaster-in', e: [WHITE, 1, RECORDED, 0] } }), on = (x, y, mp, m, k, out) => onVault(P, b, ...v, x, y, mp, ...m, k, out);
      for (const [y0, y1] of [[-0.62, 0.62], [-1.32, -0.82], [0.82, 1.32]]) for (const [x0, x1] of [[-1.7, -0.72], [-0.58, 0.58], [0.72, 1.7]]) { const mid = Math.abs(y0 + y1) < 0.1; if (mid ? x0 > -1 && x0 < 0 : x0 < -1 || x0 > 0) on(xm, ym, strip(x0, y0, x1, y1), OCHRE); for (const q of [[x0, y0, x1, y0 + 0.035], [x0, y1 - 0.035, x1, y1], [x0, y0, x0 + 0.035, y1], [x1 - 0.035, y0, x1, y1]]) on(xm, ym, strip(...q), RED, 1, 0.056); }
      on(xm, ym - 0.36, figures.rider, RED, 0.75, 0.06); for (const s of [-1, 1]) { on(xm + s * 1.21, ym - 0.3, figures.peacock, GREEN, 0.62, 0.06); on(xm, ym + s * 1.07 - 0.02, figures.dolphin, RED, 0.6, 0.06); on(xm + s * 1.21, ym + 1.05, figures.fish, RED, 0.55, 0.06); on(xm + s * 1.21, ym - 1.05, figures.dolphin, RED, 0.55, 0.06); } void r;
    }
    room(X2, 4.6, X3, 7, g(WHITE), TESS(LIKE), 'volte-room'); { const F = side(P(X2, 7), P(X3, 7)), G2 = side(P(X3, 4.6), P(X2, 4.6)); for (const f of [F, G2]) for (const s of [0.7, 1.95, 3.2]) { onWall(f, s, 1.4, [[[[-0.52, 0], [0.52, 0], [0.52, 1.5], [-0.52, 1.5], [-0.52, 0]], [[-0.49, 0.03], [-0.49, 1.47], [0.49, 1.47], [0.49, 0.03], [-0.49, 0.03]]]], ...RED, 0.012); } }
    garlands(room(X2, 7.3, X3, 9.1, g(WHITE), HERRING(), 'volte-bath'), 0, D); { const c = P(7.55, 7.65); I.at(...c); lathe(I, 'jar', T, c, LEVEL, [[0.26, 0], [0.29, 0.07], [0.24, 0.07], [0.2, 0.012], [0.001, 0.01]], 14, [90, 2, RECORDED, 0]); } basin(P(10.2, 7.95), 1.2, 1.15, 0.62, P.ang, GUESS); put('pot', P(8.9, 8.85), LEVEL, 60, GUESS, 1.3);
    room(X2, 9.4, X3, 12.42, g(WHITE), HERRING(), 'volte-kitchen'); hearth(side(P(X2, 12.42), P(X3, 12.42)), 0.72, 2.92, 0, RECORDED, 1); seat(side(P(X3, 12.42), P(X3, 9.4)), 2.5, 0, RECORDED); { const c = P(10.72, 12.27); I.at(...c); lathe(I, 'jar', T, c, 0, [[0.09, 0], [0.09, 1.2], [0.105, 1.21], [0.105, 1.28], [0.09, 1.29], [0.09, 2.4], [0.105, 2.41], [0.105, 2.48], [0.09, 2.49], [0.09, 3.6]], 10, [60, 2, RECORDED, 0]); } for (let k = 0; k < 3; k++) put('amphora', P(7.35 + 0.36 * k, 9.65), LEVEL, 50 + 40 * k); table(P(8.7, 10.6), P.ang + Math.PI / 2, 0);
    room(X2, 15.02, 8.76, 18.42, g(WHITE), MORTAR(LIKE), 'volte-store', { h: 1.92, ceil: flatCeil(LIKE), cell: 1.7 }); for (let k = 0; k < 4; k++) put(k % 2 ? 'sack' : 'amphora', P(8.45, 15.35 + k * 0.42), LEVEL, 40 + 45 * k); put('basket', P(7.4, 18.1), LEVEL, 80);
    // The bar: a counter faced with marble in the corner, shelves behind it, two tables.
    { const m = (x, y, w, d, h0, hh, mat = 'marble') => { const c = P(x, y); I.at(...c); box(I, mat, T, c, h0, w, d, hh, P.ang, [seedAt(c), 0, LIKE, 0], 'all'); }; m(3.6, 15.75, 1.9, 0.6, 0, 0.98); m(2.95, 14.98, 0.6, 0.94, 0, 0.98); for (const y of [1.15, 1.55, 1.95]) shelf(P(4.38, 14.75), 0.3, 1.3, y, P.ang, 60, LIKE); for (let k = 0; k < 8; k++) put('pot', P(4.38, 14.25 + (k % 4) * 0.33), k < 4 ? 1.2 : 1.6, 40 + 22 * k, GUESS, 0.65); for (let k = 0; k < 2; k++) lathe(I, 'jar', T, P(3.2 + k * 0.6, 15.75), 0.981, [[0.13, 0], [0.14, 0.02], [0.1, 0.03]], 8, [60 + k * 40, 2, GUESS, 0]); }
    table(P(1.3, 14.6), P.ang + Math.PI / 2); R.life?.shop(N1, [W - 3.45, W - 1.75, 2.85], 0.3, 'bar', P(3.8, 14.95));
    // Where the guests ate or waited; the pair of rooms west; a plain one east.
    table(P(2.4, 3.4), P.ang + Math.PI / 2, 2); bench(P(0.9, 3.4), 0.45, 3, P.ang, 'wood', 0.62, GUESS); lamp(P(4.2, 5.8), LEVEL); lamp(P(4.2, 1), LEVEL); bench(P(1.8, 8.5), 1.6, 0.4, P.ang, 'stone', 0.45, LIKE); bed(P(1.06, 10.2), P.ang + Math.PI / 2, LEVEL, 70, { cloth: 1, w: 1.75 }); chest(P(4.2, 10.4), P.ang + Math.PI / 2, LEVEL, 100, 0.8); bed(P(1.06, 12.45), P.ang + Math.PI / 2, LEVEL, 100, { cloth: 3, w: 1.75 }); round3(P(3.9, 12.1), LEVEL, 60);
    bed(P(9.85, 6.5), P.ang + Math.PI, LEVEL, 60, { cloth: 1 }); stool(P(10.4, 5), P.ang, LEVEL, 80); { const c = P(9.6, 3.7); bed(c, P.ang + Math.PI, LEVEL, 90, { cloth: 1, w: 2, d: 0.95 }); round3(P(8.1, 1.3), LEVEL, 50); lamp(P(10.5, 1), LEVEL); }

    // The stairs, seen from the north: their first flight along the east wall, on the landing halfway an altar in its niche.
    const half = LEVEL + (G - LEVEL) / 2, xm = (0.6 + 4.42) / 2, wells = [{ ...street }, upper(8.96, L - S, P.v), upper(W - S, 15.7, P.u), door(P(c2, 17.75), P.u, 1, h + 2.2, { h0: h }), door(Q(xm, 6.1 + 0.4), P.v, 1.3, half + 1.95, { h0: half, fill: 'back', arch: true })];
    well(Q, { x0: 0.6, y0: 0.6, x1: 4.42, y1: 6.1, t: 0.4, start: 1.9, levels: [0, G], n: [[10, 10]], top: G + 3.1, doors: wells, wall: 57, shut: true, kind: 'volte-stairs', host, house: [0, 0, W, L], high: RECORDED });
    { const c = Q(xm, 6.08); I.at(...c); box(I, 'brick', T, c, half, 0.72, 0.5, 0.78, P.ang, [90, 0, RECORDED, 110], 'top'); lathe(I, 'marble', T, c, half + 0.78, [[0.2, 0], [0.23, 0.05], [0.19, 0.05], [0.12, 0.015], [0.001, 0.01]], 14, [60, 2, RECORDED, 0]); lamp(Q(xm - 0.27, 6.1), half, 0.78); }

    // The first floor: the same corridor, rooms to let on both sides, at the end of a short passage a bathroom, a kitchen, a seat.
    const D2 = [wells[3], ...[2.3, 5.95, 9.55, 13.15, 16.2].map((y) => way(c1, y, P.u, 0.9, h)), ...[2.15, 5.55, 10.1].map((y) => way(c2, y, P.u, 0.9, h)), way(8.1, 9.45, P.v, 0.8, h), way(8.1, 10.75, P.v, 0.8, h), upper(5.8, S, P.v), upper(5.8, L - S, P.v), upper(2.6, S, P.v), upper(2.6, L - S, P.v), upper(8.96, S, P.v), ...rows.w.map((s) => upper(S, L - s, P.u)), ...rows.e.slice(0, 4).map((y) => upper(W - S, y, P.u))];
    const over = (x0, y0, x1, y1, s, floor, kind, o = {}) => { const r = P.box(x0, y0, x1, y1); chamber(r, { level: h, h: up, wall: paint(s, h), floor, ceil: flatCeil(), doors: D2, reach: 0.65, kind, host, cell: 1.4, ...o }); return r; };
    over(5, 0.6, 6.6, 18.42, WHITE, HERRING(), 'volte-upper');
    [[0.6, 4], [4.3, 7.6], [7.9, 11.2], [11.5, 14.8], [15.1, 18.42]].forEach(([y0, y1], k) => {
      over(X0, y0, X1, y1, [100, 160, 57, 160, 100][k], TESS(LIKE), 'volte-lodging'); const a = P.ang, y = k === 4 ? y0 + 0.5 : y1 - 0.5, yy = k === 4 ? y1 - 0.45 : y0 + 0.45;
      bed(P(1.65, y), a, h, 50 + 25 * k, { cloth: [1, 3, 1, 2, 3][k] }); if (k % 2) chest(P(3.2, yy), a, h, 80 + 10 * k, 0.8); else round3(P(3.5, yy), h, 30 * k); stool(P(3.5, y), a, h, 60 + 20 * k); if (k === 1) cupboard(side(P(X1, y0), P(X0, y0)), 2.6, h, 95); if (k === 3) cupboard(side(P(X1, y0), P(X0, y0)), 2.7, h, 70, true); lamp(P(0.95, yy), h);
    });
    for (const [y0, y1, k] of [[0.6, 3.7, 0], [4, 7.1, 1]]) { garlands(over(X2, y0, X3, y1, WHITE, TESS(), 'volte-lodging'), h, D2, 2.2); bed(P(9.8, y1 - 0.5), P.ang + Math.PI, h, 70 + 40 * k, { cloth: 1 }); bed(P(9.8, y0 + 0.5), P.ang + Math.PI, h, 100 + 30 * k, { cloth: 3 }); round3(P(8.2, y1 - 0.5), h, 60); lamp(P(7.4, y0 + 0.35), h); }
    over(X2, 9.6, X3, 10.6, WHITE, HERRING(), 'volte-upper', { cell: 1 }); seat(side(P(X3, 10.6), P(X3, 9.6)), 0.5, h, RECORDED);
    over(X2, 7.4, X3, 9.3, WHITE, { mat: 'slabs', e: [60, 2, RECORDED, 0] }, 'volte-bath'); basin(P(10, 8.35), 1.4, 1.5, 0.62, P.ang, GUESS, 0.12, 'marble', h); put('pot', P(7.4, 7.75), h, 90, GUESS, 1.4);
    over(X2, 10.9, X3, 12.42, WHITE, HERRING(LIKE), 'volte-kitchen'); hearth(side(P(X2, 12.42), P(X3, 12.42)), 1.9, 3.6, h, RECORDED, 2); basin(P(7.6, 12.05), 0.9, 0.66, 0.7, P.ang, RECORDED, 0.12, 'marble', h);
    void flat; void quad;
  }
}
