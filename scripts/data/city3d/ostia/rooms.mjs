// Ostia in 3D, step 3 (Phase 6, docs/pompeii-3d-plan.md): rooms to walk into. A room is an outline with a floor, walls with their
// doors and windows, and a ceiling: flat, a vault or a dome. Everything here goes into a file of its own (rooms-<mark>.bin), loaded
// once the town is on the screen; its light is reckoned by rays (skylight.mjs, indoors). Used by build-plan.mjs, houses.mjs,
// fill.mjs, places.mjs.
import { MILL, beam, box, lathe, quad } from '../mesh.mjs';
import { hash, inRing, ringArea } from '../geom.mjs';
import { shut } from './plots.mjs';

const T = 'then', LIKE = 2, GUESS = 3;
/** A level just over the street's pavement: a room's floor. */
export const LEVEL = 0.03;
const AMPHORA = [[0.05, 0], [0.18, 0.4], [0.17, 0.72], [0.05, 0.96], [0.06, 1.1]], POT = [[0.07, 0], [0.13, 0.12], [0.08, 0.24], [0.1, 0.28]], SACK = [[0.001, 0], [0.27, 0.03], [0.32, 0.18], [0.24, 0.34], [0.001, 0.38]], BASKET = [[0.17, 0], [0.25, 0.26], [0.22, 0.26], [0.001, 0.2]];
/** Do two outlines without hollows overlap? */
export function meet(A, B) {
  for (const [p, q] of [[A, B], [B, A]]) for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], n = [b[1] - a[1], a[0] - b[0]], L = Math.hypot(...n) || 1, far = (r) => r.map((v) => ((v[0] - a[0]) * n[0] + (v[1] - a[1]) * n[1]) / L);
    if (Math.min(...far(q)) > Math.max(...far(p)) - 0.02 || Math.max(...far(q)) < Math.min(...far(p)) + 0.02) return false;
  }
  return true;
}
/** Room inside a plot: what is already taken, its court, its own outline. */
export function placer(ring, court = null) {
  const r = shut(ringArea(shut(ring)) > 0 ? ring : ring.toReversed()), taken = court ? [court] : [];
  return {
    taken,
    /** Whether a four-cornered piece fits; if so it is taken. wide: the same with its walls. */
    fit(piece, wide = piece) {
      const mids = piece.flatMap((p, i) => { const q = piece[(i + 1) % piece.length]; return [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]]; });
      if (!mids.every((p) => inRing(p, r)) || taken.some((t) => meet(t, wide))) return false;
      taken.push(piece);
      return true;
    },
  };
}

/** I: the rooms' own meshes; B: the builder (houses.mjs) that draws into them; life: where the shops are noted (life.mjs). */
export function roomer(I, B, life = null) {
  const { side } = B, known = [], above = [];
  const at = (p, k) => hash(p[0], p[1], k), seedAt = (p, k = 5) => Math.floor(at(p, k) * 255), ccw = (r) => (ringArea(shut(r)) > 0 ? r : r.toReversed());
  /** What a tap on it says: kind `room-<kind>` of the cards; `o`: a corner, `f`, `l`: which way deep and wide; tall: from and to how
   * high, of what lies over the ground floor (upstairs.mjs): a list of its own. */
  const record = (kind, ring, host, tall) => {
    let i = 0, best = 0; ring.forEach((a, k) => { const b = ring[(k + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; i = k; } });
    const a = ring[i], b = ring[(i + 1) % ring.length], f = [(b[0] - a[0]) / best, (b[1] - a[1]) / best], l = [-f[1], f[0]], d = ring.map((p) => (p[0] - a[0]) * f[0] + (p[1] - a[1]) * f[1]), q = ring.map((p) => (p[0] - a[0]) * l[0] + (p[1] - a[1]) * l[1]);
    (tall ? above : known).push({ kind, o: a, f, l, box: [Math.min(...d), Math.max(...d), Math.min(...q), Math.max(...q), ...(tall ?? [])], host });
  };

  /** A four-cornered surface in squares of about `cell` metres, so that the light can change across it. P: [x, y, h] from the
   * lower left on round; uv0: the texture's coordinates at the first corner. */
  function sheet(mat, P, n, e, { cell = 2, uv0 = [0, 0], swap = false } = {}) {
    const [a, b, c, d] = P, len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), U = Math.max(len(a, b), len(d, c)), V = Math.max(len(a, d), len(b, c));
    if (U < 0.01 || V < 0.01) return;
    const nx = Math.max(1, Math.round(U / cell)), ny = Math.max(1, Math.round(V / cell)), M = I.buf(mat, T, (nx + 1) * (ny + 1)), i0 = M.n, l = Math.hypot(...n) || 1;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const s = i / nx, t = j / ny, p = [0, 1, 2].map((k) => (a[k] * (1 - s) + b[k] * s) * (1 - t) + (d[k] * (1 - s) + c[k] * s) * t), uv = [uv0[0] + U * s, uv0[1] + V * t];
      M.pos.push(p[0] - M.ox, p[2], -(p[1] - M.oy)); M.nrm.push(n[0] / l, n[2] / l, -n[1] / l); M.uv.push(...(swap ? [uv[1], uv[0]] : uv)); M.ext.push(e[0], e[1], e[2], e[3] ?? 0); M.n++;
    }
    const x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], up = (x[1] * y[2] - x[2] * y[1]) * n[0] + (x[2] * y[0] - x[0] * y[2]) * n[1] + (x[0] * y[1] - x[1] * y[0]) * n[2] >= 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = i0 + j * (nx + 1) + i, m = k + nx + 1; if (up) M.idx.push(k, k + 1, m + 1, k, m + 1, m); else M.idx.push(k, m + 1, k + 1, k, m, m + 1); }
  }
  const upright = (F, mat, s0, s1, h0, h1, e, t = 0, cell = 2) => { if (s1 - s0 > 0.01 && h1 - h0 > 0.01) sheet(mat, [[...F.P(s0, t), h0], [...F.P(s1, t), h0], [...F.P(s1, t), h1], [...F.P(s0, t), h1]], [F.n[0], F.n[1], 0], e, { cell, uv0: [s0, h0] }); };
  const level = (mat, ring, h, e, down = false, cell = 2) => sheet(mat, ring.map((p) => [...p, h]), [0, 0, down ? -1 : 1], e, { cell });
  /** A round or many-sided surface about its middle: a floor, or a dome that rises towards it. */
  function round(ring, zOf, mat, e, down, rings = 3) {
    const r = ccw(ring), c = [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length], n = r.length, M = I.buf(mat, T, n * rings + 1), i0 = M.n, sg = down ? -1 : 1;
    const put = (p, h, nn) => { const l = Math.hypot(...nn); M.pos.push(p[0] - M.ox, h, -(p[1] - M.oy)); M.nrm.push(nn[0] / l, nn[2] / l, -nn[1] / l); M.uv.push(p[0] - c[0], p[1] - c[1]); M.ext.push(e[0], e[1], e[2], e[3] ?? 0); M.n++; };
    put(c, zOf(0), [0, 0, sg]);
    for (let k = 1; k <= rings; k++) for (const p of r) { const q = k / rings, R = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1, g = (zOf(Math.min(1, q + 0.02)) - zOf(q - 0.02)) / (0.04 * R); put([c[0] + (p[0] - c[0]) * q, c[1] + (p[1] - c[1]) * q], zOf(q), down ? [((p[0] - c[0]) / R) * Math.max(-3, g), ((p[1] - c[1]) / R) * Math.max(-3, g), -1] : [0, 0, 1]); }
    const id = (k, i) => i0 + 1 + (k - 1) * n + (i % n), tri = (a, b, d) => (down ? M.idx.push(a, d, b) : M.idx.push(a, b, d));
    for (let i = 0; i < n; i++) { tri(i0, id(1, i), id(1, i + 1)); for (let k = 1; k < rings; k++) { tri(id(k, i), id(k + 1, i), id(k + 1, i + 1)); tri(id(k, i), id(k + 1, i + 1), id(k, i + 1)); } }
  }

  /** The doors and windows that lie in one side of a room: each is a place in the plan, in the middle of the wall's thickness. */
  function inWall(F, doors, reach = 1.7) {
    return doors.flatMap((d) => {
      const x = [d.p[0] - F.a[0], d.p[1] - F.a[1]], s = x[0] * F.d[0] + x[1] * F.d[1], t = x[0] * F.n[0] + x[1] * F.n[1];
      if (t > 0.06 || t < -(d.reach ?? reach) || s < d.w / 2 - 0.03 || s > F.L - d.w / 2 + 0.03 || (d.dir && Math.abs(d.dir[0] * F.n[0] + d.dir[1] * F.n[1]) < 0.9)) return [];
      return [{ ...d, s0: Math.max(0, s - d.w / 2), s1: Math.min(F.L, s + d.w / 2), h0: d.h0 ?? 0, h1: d.h1, r: Math.max(0, -t) }];
    });
  }
  /** One wall of a room, seen from within, up to `h`, round its openings; above, to where the ceiling meets it. */
  function inner(F, h, wall, holes, { top, cell = 2, foot = LEVEL, floorMat = 'floor', floorAux = 0 } = {}) {
    const { mat, e } = wall, low = holes.filter((o) => o.h0 < h - 0.1).sort((a, b) => a.s0 - b.s0), high = holes.filter((o) => o.h0 >= h - 0.1);
    // (Under a flat ceiling a little higher than that: no light through the seam.)
    const lo = Math.min(h, ...low.map((o) => o.h0)), hi = Math.max(foot, ...low.map((o) => o.h1)), up = top ? h : h + 0.03;
    // (wall.dado: {h, mat, e}: marble or another colour up to that height.)
    const dado = wall.dado, f = (s0, s1, h0, h1) => { const a = Math.max(foot, h0), b = Math.min(up, h1); if (!dado || a >= dado.h) upright(F, mat, s0, s1, a, b, e, 0, cell); else { upright(F, dado.mat, s0, s1, a, Math.min(b, dado.h), dado.e, 0, cell); if (b > dado.h) upright(F, mat, s0, s1, dado.h, b, e, 0, cell); } };
    if (!low.length) f(0, F.L, foot, up); else {
      f(0, F.L, foot, lo); f(0, F.L, hi, up);
      // (Its pieces overlap by a centimetre, and reach one into the openings: rounded to whole ones, their corners let a hair of daylight through.)
      const o1 = 0.01, l1 = lo - o1, h1 = hi + o1;
      let s = 0; for (const o of low) { if (o.s0 > s) f(Math.max(0, s - o1), Math.min(F.L, o.s0 + o1), l1, h1); f(o.s0, o.s1, l1, o.h0 > foot + 0.05 ? o.h0 + o1 : o.h0); f(o.s0, o.s1, o.h1 - o1, h1); s = Math.max(s, o.s1); } if (F.L > s) f(Math.max(0, s - o1), F.L, l1, h1);
    }
    if (top) {
      // Under a vault: in strips, each as high as the ceiling there.
      const cuts = [...new Set([...Array.from({ length: 13 }, (_, k) => (F.L * k) / 12), ...high.flatMap((o) => [o.s0, o.s1])])].filter((s) => s >= 0 && s <= F.L).sort((a, b) => a - b);
      for (let k = 1; k < cuts.length; k++) {
        const [a, b] = [cuts[k - 1], cuts[k]], o = high.find((w) => (a + b) / 2 > w.s0 && (a + b) / 2 < w.s1), za = top(F.P(a)) + 0.15, zb = top(F.P(b)) + 0.15, piece = (l0, l1, u0, u1) => { if (u0 > l0 + 0.01 || u1 > l1 + 0.01) sheet(mat, [[...F.P(a), l0], [...F.P(b), l1], [...F.P(b), Math.max(l1, u1)], [...F.P(a), Math.max(l0, u0)]], [F.n[0], F.n[1], 0], e, { cell: 3, uv0: [a, l0] }); };
        if (b - a < 0.02) continue;
        // (A little lower and higher than need be: no light through the seams.)
        if (!o) piece(h - 0.03, h - 0.03, za, zb); else { piece(h - 0.03, h - 0.03, Math.min(o.h0, za), Math.min(o.h0, zb)); piece(Math.max(h, o.h1), Math.max(h, o.h1), za, zb); }
      }
    }
    for (const o of holes) {
      const j = [e[0], 3, e[2], e[3]], jm = o.jamb ?? mat;
      if (o.r > 0.02) {
        for (const [s, sg] of [[o.s0, 1], [o.s1, -1]]) sheet(jm, [[...F.P(s, 0), Math.max(foot, o.h0)], [...F.P(s, -o.r), Math.max(foot, o.h0)], [...F.P(s, -o.r), o.h1], [...F.P(s, 0), o.h1]], [F.d[0] * sg, F.d[1] * sg, 0], j, { cell: 1.5, uv0: [0, o.h0] });
        sheet(o.h0 > foot + 0.3 ? jm : floorMat, [F.P(o.s0, 0), F.P(o.s1, 0), F.P(o.s1, -o.r), F.P(o.s0, -o.r)].map((p) => [...p, Math.max(foot, o.h0)]), [0, 0, 1], [e[0], 2, e[2], o.h0 > foot + 0.3 ? 0 : floorAux]);
        sheet(jm, [F.P(o.s0, 0), F.P(o.s1, 0), F.P(o.s1, -o.r), F.P(o.s0, -o.r)].map((p) => [...p, o.h1]), [0, 0, -1], j);
      }
      if (o.arch) B.archHead(F, jm, o.s0, o.s1, o.h1 - (o.s1 - o.s0) / 2, j, 0.012, Math.max(0.05, o.r));
      if (o.fill === 'back') upright(F, jm, o.s0, o.s1, Math.max(foot, o.h0), o.h1, j, -o.r); // (a niche)
      if (o.fill === 'boards') upright(F, 'wood', o.s0, o.s1, Math.max(foot, o.h0), o.h1, [seedAt(F.P(o.s0), 8), 0, e[2], 0], -Math.max(0.03, o.r * 0.6));
      if (o.bars) for (let k = 1; k < o.bars; k++) beam(I, 'wood', T, [...F.P(o.s0 + ((o.s1 - o.s0) * k) / o.bars, -o.r), o.h0], [...F.P(o.s0 + ((o.s1 - o.s0) * k) / o.bars, -o.r), o.h1], 0.09, 0.09, [60, 2, e[2], 0]);
    }
  }
  /** A room. ring: its inner outline; o: {h: how high its walls are, wall: {mat, e}, floor: {mat, e} or null, ceil: {kind: 'flat' |
   * 'barrel' (along the first side; across: along the second) | 'cross' | 'dome' | 'none', rise, mat, e}, doors, open: sides without a
   * wall, level, cell, kind, host}. */
  function chamber(ring, o) {
    const r = ccw(ring), c = [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length], { h, wall, floor, doors = [], cell = 2, level: lv = LEVEL } = o, ceil = { kind: 'flat', mat: 'plaster-in', e: [230, 1, wall.e[2], 0], rise: 1, ...o.ceil };
    I.at(...c);
    // (A vault runs along the first side as it was given.)
    const u = r.length === 4 ? side(r[0], r[1]) : null, v = u && side(r[1], r[2]), turn = ringArea(shut(ring)) > 0 ? 0 : 1, along = ceil.kind === 'barrel' ? (!!turn === !!ceil.across ? 'u' : 'v') : '';
    const arc = (x) => Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(x)) ** 2)), part = (p, F) => (((p[0] - F.a[0]) * F.d[0] + (p[1] - F.a[1]) * F.d[1]) / F.L) * 2 - 1;
    const top = !u || !['barrel', 'cross'].includes(ceil.kind) ? null : ceil.kind === 'cross' ? (p) => h + ceil.rise * Math.max(arc(part(p, u)), arc(part(p, v))) : (p) => h + ceil.rise * arc(part(p, along === 'u' ? v : u));
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length], F = side(b, a);
      if (F.L < 0.05 || o.open?.includes(i)) return;
      inner(F, h, o.walls?.[i] ?? wall, inWall(F, doors, o.reach), { top, cell, foot: lv, floorMat: floor?.mat ?? 'floor', floorAux: floor?.e[3] ?? 0 });
    });
    if (floor) { if (r.length === 4) level(floor.mat, r, lv, floor.e, false, cell); else round(r, () => lv, floor.mat, floor.e, false); }
    if (ceil.kind === 'flat') {
      if (r.length === 4) level(ceil.mat, r, h, ceil.e, true, cell * 1.5); else round(r, () => h, ceil.mat, ceil.e, true);
      // Unseen, above it and a little wider: shade for the walls' top edge, where the ceiling itself is too near to give any.
      if (r.length === 4 && !o.bare) level('wood', r.map((p, i) => { const a = r[(i + 3) % 4], b = r[(i + 1) % 4], la = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, lb = Math.hypot(p[0] - b[0], p[1] - b[1]) || 1; return [p[0] + (0.1 * (p[0] - a[0])) / la + (0.1 * (p[0] - b[0])) / lb, p[1] + (0.1 * (p[1] - a[1])) / la + (0.1 * (p[1] - b[1])) / lb]; }), h + 0.15, [0, 2, ceil.e[2], 0], true, 50);
    }
    else if (ceil.kind === 'dome') round(r, (q) => h + ceil.rise * Math.sqrt(Math.max(0, 1 - q * q)), ceil.mat, ceil.e, true, 6);
    else if (top) {
      const nx = ceil.kind === 'cross' ? 16 : along === 'u' ? Math.max(1, Math.round(u.L / 3)) : 12, ny = ceil.kind === 'cross' ? 16 : along === 'u' ? 12 : Math.max(1, Math.round(v.L / 3)), G = (i, j) => { const s = i / nx, t = j / ny, p = [(r[0][0] * (1 - s) + r[1][0] * s) * (1 - t) + (r[3][0] * (1 - s) + r[2][0] * s) * t, (r[0][1] * (1 - s) + r[1][1] * s) * (1 - t) + (r[3][1] * (1 - s) + r[2][1] * s) * t]; return [...p, top(p)]; };
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const P = [G(i, j), G(i + 1, j), G(i + 1, j + 1), G(i, j + 1)], x = [0, 1, 2].map((k) => P[2][k] - P[0][k]), y = [0, 1, 2].map((k) => P[3][k] - P[1][k]), n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) || 1, sg = n[2] > 0 ? -1 : 1;
        quad(I, ceil.mat, T, P, n.map((q) => (q * sg) / l), [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], ceil.e);
      }
    }
    if (o.kind) record(o.kind, r, o.host, lv > 1 ? [lv, h + (top || ceil.kind === 'dome' ? ceil.rise : 0)] : null);
    return r;
  }

  // ---- what stands in them
  const put = (kind, p, h, seed, sure = GUESS, k = 1) => { const [mat, prof, seg] = kind === 'amphora' ? ['amphora', AMPHORA, 6] : kind === 'pot' ? ['jar', POT, 6] : kind === 'sack' ? ['cloth', SACK, 7] : ['basket', BASKET, 7]; lathe(I, mat, T, p, h, prof.map(([r, y]) => [r * k, y * k]), seg, [seed, 2, sure, 0]); };
  const shelf = (c, w, d, h, ang, seed, sure = GUESS, mat = 'wood', t = 0.05) => box(I, mat, T, c, h, w, d, t, ang, [seed, 2, sure, 0]);
  const block = (mat, c, w, d, h0, h, ang, seed, sure = GUESS, aux = 0) => box(I, mat, T, c, h0, w, d, h, ang, [seed, 2, sure, aux], 'top');
  /** Steps going up from a place along d: n of them, `w` wide, each `run` deep and `rise` high. */
  function steps(c, d, w, n, run, rise, e, mat = 'slabs', h0 = LEVEL, solid = true, M = I) {
    const m = [-d[1], d[0]], P = (s, t) => [c[0] + d[0] * s + m[0] * t, c[1] + d[1] * s + m[1] * t];
    for (let k = 0; k < n; k++) {
      const s0 = k * run, s1 = s0 + run, lo = h0 + k * rise, hi = lo + rise;
      quad(M, mat, T, [[...P(s0, -w / 2), lo], [...P(s0, w / 2), lo], [...P(s0, w / 2), hi], [...P(s0, -w / 2), hi]], [-d[0], -d[1], 0], [[0, lo], [w, lo], [w, hi], [0, hi]], [e[0], 0, e[2], mat === 'slabs' ? 1 : 0]);
      quad(M, mat, T, [[...P(s0, -w / 2), hi], [...P(s0, w / 2), hi], [...P(s1, w / 2), hi], [...P(s1, -w / 2), hi]], [0, 0, 1], [[0, 0], [w, 0], [w, run], [0, run]], e);
      if (solid) for (const t of [-1, 1]) quad(M, mat, T, [[...P(s0, (t * w) / 2), h0], [...P(s1, (t * w) / 2), h0], [...P(s1, (t * w) / 2), hi], [...P(s0, (t * w) / 2), hi]], [m[0] * t, m[1] * t, 0], [[0, 0], [run, 0], [run, hi], [0, hi]], [e[0], 0, e[2], 0]);
    }
  }

  /** Stairs to the floor above, from p along d: the first two steps can be walked on, the rest only seen (up there nothing is drawn). */
  function climb(p, d, w, D, e) {
    const n = 9, run = D / n; I.at(...p); steps(p, d, w, 2, run, 0.19, e, 'slabs', LEVEL, false);
    steps([p[0] + d[0] * run * 2, p[1] + d[1] * run * 2], d, w, n - 2, run, 0.19, e, 'ashlar', LEVEL + 0.38, false); return LEVEL + n * 0.19;
  }

  /** A shop behind an opening of a front F: s0 to s1 along it, its front wall's inner face `r` in, D deep. Its goods by a die.
   * face: the front the opening itself is in, half a metre thick, where that is another one (behind a covered walk). */
  function shop(F, s0, s1, open, r, D, sure, { h = 3.3, seed = seedAt(F.P(s0), 71), host, trade, face } = {}) {
    const Q = (s, y) => F.P(s, -r - y), ring = [Q(s0, D), Q(s1, D), Q(s1, 0), Q(s0, 0)], c = Q((s0 + s1) / 2, D / 2), die = (k) => at(c, k), W = s1 - s0, mid = (open[0] + open[1]) / 2;
    const paint = [225, 225, 160, 160, 100, 57][Math.floor(die(50) * 6)], w = { mat: 'plaster-in', e: [paint, 1, sure, 0] };
    chamber(ring, { h, wall: w, floor: { mat: 'floor', e: [seed, 2, sure, 0] }, ceil: { kind: 'flat', mat: 'wood', e: [seed, 2, sure, 0] }, doors: [{ p: F.P(mid, -r), w: open[1] - open[0], h1: open[2] }], cell: 2.4 });
    const kind = trade ?? (die(51) < 0.2 ? 'bar' : die(51) < 0.4 ? 'food' : die(51) < 0.55 ? 'oil' : die(51) < 0.7 ? 'cloth' : die(51) < 0.86 ? 'craft' : 'pots'), sg = die(52) < 0.5 ? 1 : -1, wall = sg > 0 ? s1 : s0, far = sg > 0 ? s0 : s1, on = (k) => seedAt(c, k);
    record(`shop-${kind}`, ring, host);
    if (kind === 'bar' || kind === 'food') {
      // A masonry counter across the front, a way in left beside it.
      // (Wide enough for a walker beside it: 1.35 m of the opening, not of the wall.)
      const gate = sg > 0 ? open[0] : open[1], a = wall - sg * 0.02, b = sg > 0 ? Math.max(far + 1.25, gate + 1.35) : Math.min(far - 1.25, gate - 1.35), L = Math.max(0, sg * (a - b));
      if (L > 0.9) block('counter', Q((a + b) / 2, 0.42), L, 0.62, 0, 0.92, F.ang, on(60));
      if (kind === 'bar') for (let k = 0; k < Math.min(3, Math.floor(L / 0.7)); k++) lathe(I, 'jar', T, Q(a - sg * (0.5 + k * 0.7), 0.42), 0.921, [[0.2, 0], [0.22, 0.03], [0.17, 0.035], [0.15, 0.01]], 8, [on(61), 2, GUESS, 0]);
      else for (let k = 0; k < Math.min(3, Math.floor(L / 0.7)); k++) { const p = Q(a - sg * (0.45 + k * 0.62), 0.42); put('basket', p, 0.92, on(62 + k)); lathe(I, 'produce', T, p, 1.1, [[0.21, 0], [0.13, 0.08], [0.001, 0.11]], 6, [on(66 + k), 2, GUESS, 0]); }
    }
    const back = D - 0.2, half = Math.min(W - 0.5, 2.6) / 2, m = (s0 + s1) / 2;
    // Where its keeper stands: behind the counter, behind the table, or in the middle.
    life?.shop(face ?? F, open, face ? 0.5 : r, kind, kind === 'bar' || kind === 'food' ? Q(m + sg * 0.55, 1.18) : kind === 'craft' && D > 2.6 ? Q(m + sg * W * 0.12, D * 0.45 + 0.66) : Q(m, D * 0.47));
    if (kind === 'oil') for (let i = 0; i < Math.min(5, Math.floor((W - 0.4) / 0.4)); i++) for (let j = 0; j < 2; j++) put('amphora', Q(s0 + 0.35 + i * 0.4 + j * 0.18, D - 0.3 - j * 0.36), LEVEL, on(70 + i));
    else {
      for (const y of kind === 'cloth' ? [0.55, 1.1, 1.65] : [1.05, 1.6]) shelf(Q(m, back), half * 2, 0.36, y, F.ang, on(63));
      for (const y of [1.1, 1.65]) for (let k = 0; k < 4; k++) { const p = Q(m - half + 0.3 + (k * (half * 2 - 0.6)) / 3, back); if (die(80 + k + y * 7) < 0.25) continue; if (kind === 'cloth') block('cloth', p, 0.42, 0.3, y, 0.1 + 0.18 * die(90 + k), F.ang, on(100 + k + Math.round(y * 9))); else put('pot', p, y, on(110 + k), GUESS, 0.8 + 0.4 * die(95 + k)); }
    }
    if (kind === 'craft' && D > 2.6) { const p = Q(m + sg * W * 0.12, D * 0.45); block('wood', p, 1.7, 0.7, 0.74, 0.07, F.ang, on(64)); for (const [x, y] of [[-0.75, -0.25], [0.75, -0.25], [0.75, 0.25], [-0.75, 0.25]]) beam(I, 'wood', T, [...Q(m + sg * W * 0.12 + x, D * 0.45 + y), 0], [...Q(m + sg * W * 0.12 + x, D * 0.45 + y), 0.75], 0.07, 0.07, [on(65), 2, GUESS, 0]); put('basket', Q(wall - sg * 0.45, 0.6), LEVEL, on(67)); }
    if (kind === 'food' || kind === 'oil') for (let k = 0; k < 2; k++) put('sack', Q(far + sg * 0.5, D - 0.5 - k * 0.65), LEVEL, on(68 + k));
    return kind;
  }
  /** A bakery open to the street: its mills in a row from front to back, each turned by a donkey, and the oven at the end where
   * there is room for one. The mills stood in the bakers' back rooms; here they can be seen from the street. */
  function bakery(F, s0, s1, open, r, D, sure, { h = 3.6, host } = {}) {
    const Q = (s, y) => F.P(s, -r - y), ring = [Q(s0, D), Q(s1, D), Q(s1, 0), Q(s0, 0)], m = (s0 + s1) / 2, seed = seedAt(F.P(m), 74), e = [seed, 2, sure, 0], mid = (open[0] + open[1]) / 2;
    chamber(ring, { h, wall: { mat: 'plaster-in', e: [160, 1, sure, 0] }, floor: { mat: 'paving', e: [seed, 7, sure, 0] }, ceil: { kind: 'flat', mat: 'wood', e }, doors: [{ p: F.P(mid, -r), w: open[1] - open[0], h1: open[2] }], cell: 1.6 });
    record('shop-mill', ring, host);
    const hours = life?.shop(F, open, r, 'mill', Q(s0 + 0.5, 0.55)), oven = D > 7.6, n = Math.max(1, Math.floor((D - 1.1 - (oven ? 1.7 : 0)) / 3));
    for (let k = 0; k < n; k++) { const p = Q(m, 2.7 + k * 3); I.at(...p); lathe(I, 'mill', T, p, LEVEL, MILL.lower, 14, [seedAt(p), 2, LIKE, 0]); life?.mill(p, [Math.round(100 * Math.max(0.5, hours[0] - 1.5)) / 100, 13.2]); }
    if (oven) {
      const c = Q(m, D - 0.62), O = side(Q(m - 1.15, D - 1.24), Q(m + 1.15, D - 1.24)), G = O.n[0] * F.n[0] + O.n[1] * F.n[1] > 0 ? O : side(O.b, O.a);
      block('brick', c, 2.3, 1.22, 0, 1.75, F.ang, seed, sure, 110); upright(G, 'dark', G.L / 2 - 0.42, G.L / 2 + 0.42, 0.85, 1.35, [seed, 0, sure, 0], 0.012);
    }
    for (let k = 0; k < 3; k++) put('sack', Q(s1 - 0.35, 0.5 + k * 0.5), LEVEL, seedAt(Q(s1, k), 75)); put('basket', Q(s0 + 0.45, 1.25), LEVEL, seed);
    return true;
  }
  /** An open door with steps that go up to the flats: 1.4 m wide, to a door above. */
  function stairway(F, c, r, D, sure, h) {
    const w = 0.72, Q = (s, y) => F.P(s, -r - y), ring = [Q(c - w, D), Q(c + w, D), Q(c + w, 0), Q(c - w, 0)], seed = seedAt(F.P(c), 72);
    chamber(ring, { h, wall: { mat: 'plaster-in', e: [at(c === 0 ? [r, D] : F.P(c), 73) < 0.6 ? 225 : 160, 1, sure, 0] }, floor: { mat: 'floor', e: [seed, 2, sure, 0] }, ceil: { kind: 'flat', mat: 'plaster-in', e: [230, 1, sure, 0] }, doors: [{ p: F.P(c, -r), w: 1.4, h1: 2.7 }], kind: 'stairs' });
    const hi = climb(Q(c, 0.1), [-F.n[0], -F.n[1]], w * 2, D - 1, [seed, 2, sure, 0]), y = D - 0.9; level('ashlar', [Q(c - w, D), Q(c + w, D), Q(c + w, y), Q(c - w, y)], hi, [seed, 2, sure, 0]);
    const W = side(Q(c + w, D), Q(c - w, D)); upright(W.n[0] * F.n[0] + W.n[1] * F.n[1] > 0 ? W : side(Q(c - w, D), Q(c + w, D)), 'wood', 0.25, 1.19, hi, hi + 2, [seed, 0, sure, 0], 0.03);
  }
  /** A way through a house between two openings: ring [a0, a1, b1, b0], its ends a and b left open. */
  function passage(ring, h, sure, { mat = 'plaster-in', seed = 225, floorMat = 'slabs', kind, host } = {}) {
    const r = ccw(ring), open = r.map((p, i) => i).filter((i) => { const q = r[(i + 1) % 4], is = (a, b) => (p2(r[i], a) && p2(q, b)) || (p2(r[i], b) && p2(q, a)); return is(ring[0], ring[1]) || is(ring[2], ring[3]); });
    chamber(r, { h, wall: { mat, e: [seed, 1, sure, mat === 'brick' ? 120 : 0] }, floor: { mat: floorMat, e: [seed, 2, sure, 0] }, open, kind, host });
  }
  const p2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.02;
  return { B, sheet, upright, level, round, inWall, inner, chamber, record, known, above, wells: [], put, shelf, block, steps, climb, shop, bakery, stairway, passage, seedAt, side, I, life };
}
export { GUESS, LIKE };
