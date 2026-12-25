// What stands outside the walls of a 3D city is built with (Phase 4): frames laid at an angle, floors in squares, outer walls with
// their doors and windows, gabled roofs, heaps of goods, and the sky's light worked out for every corner. Used by build-port.mjs
// (the harbour and the shore) and build-villas.mjs (the road of tombs, the villas, the farm).
import { wall, floor, beam, lathe, quad, tri } from '../mesh.mjs';
import { inter, square, hash } from '../geom.mjs';
import { frontFrame, fillOpenings } from '../facade.mjs';

/** How sure we are, as mesh.mjs has it. */
export const KNOWN = 0, DUG = 1, LIKE = 2, GUESS = 3;
/** Numbers by chance, fixed by a place. */
export const dice = (x, y) => { let i = 0; return () => hash(x, y, 3.7 * ++i); };
export const seedAt = (x, y) => Math.floor(hash(x, y, 5) * 255);
/** A frame: a along its length, b across it to the left. */
export const frame = ([cx, cy], ang) => { const u = [Math.cos(ang), Math.sin(ang)]; return { ang, u, P: (a, b) => [cx + u[0] * a - u[1] * b, cy + u[1] * a + u[0] * b] }; };
export const rect = (P, a0, a1, b0, b1) => [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)];
export const closed = (r) => [[[...r, r[0]]]];
export const nrm = (A, B, D) => { const u = B.map((v, i) => v - A[i]), v = D.map((q, i) => q - A[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); return n.map((x) => (n[2] < 0 ? -x : x) / l); };
export const COL = (h, r) => [[r * 1.15, 0], [r, 0.35], [r * 0.86, h - 0.5], [r * 1.25, h - 0.16], [r * 1.25, h]];
export const AMPHORA = [[0.05, 0], [0.17, 0.35], [0.2, 0.6], [0.15, 0.82], [0.05, 0.96], [0.055, 1.1]];

/** The parts, drawn into the meshes M; `solid`: gets a ring for whatever stands in a walker's way (x east, z south). */
export function kit(M, solid) {
  /** Notes a ring of plan points as in a walker's way. */
  const block = (ring) => solid.push([...ring, ring[0]].map(([x, y]) => [Math.round(x * 10) / 10, Math.round(-y * 10) / 10]));
  /** A floor in squares of `cell` metres, so that the light on it can change. */
  function tiles(mp, h, mat, e, cell = 3, uvOf) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of mp) for (const [x, y] of p[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let y = y0; y < y1; y += cell) for (let x = x0; x < x1; x += cell) { const part = inter([square(x + cell / 2, y + cell / 2, cell / 2, 0)], mp); if (part.length) floor(M, part, h, mat, 'then', e, uvOf); }
  }
  /** Raises what `make` draws by dh. */
  function lift(dh, make) {
    const was = new Map([...M.parts.values()].flat().map((p) => [p, p.n]));
    make();
    for (const p of [...M.parts.values()].flat()) for (let i = was.get(p) ?? 0; i < p.n; i++) p.pos[i * 3 + 1] += dh;
  }
  /** Outer walls round a ring (counter-clockwise), with the doors and windows of each side: sides[i] = [{t0, t1, sill, head,
   * kind, shut}]; `both`: their inner faces as well. */
  function walls(ring, eave, sides, { seed, cert, both = false, base = -1.2, t = 0.45, mat = 'plaster-out', full = true } = {}) {
    block(ring);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], ops = sides[i] ?? [];
      wall(M, a, b, { t, base, top: () => eave, openings: ops, mats: ['plaster-in', mat], faces: [1, 0], seed, cert, layer: 'then', caps: false, noTop: true, step: 2.5, mitre: [1, 1, 0], ...(both ? {} : { one: 1 }) });
      if (ops.length) fillOpenings(M, frontFrame(a, d, [d[1], -d[0]], t / 2), ops.filter((q) => q.kind), { floor: 0, seed, cert, full });
    });
  }
  /** A gabled roof along a, from a0 to a1, b from -hw to hw. */
  function gable(P, a0, a1, hw, eave, rise, { seed, cert, over = 0.55, ends = 'plaster-out', step = 6 }) {
    const e = [seed, 2, cert, 0], drop = (rise * over) / hw, n = Math.max(1, Math.round((a1 - a0) / step));
    for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
      const p = a0 - over + ((a1 - a0 + 2 * over) * k) / n, q = a0 - over + ((a1 - a0 + 2 * over) * (k + 1)) / n;
      const c = [[...P(p, s * (hw + over)), eave - drop], [...P(q, s * (hw + over)), eave - drop], [...P(q, 0), eave + rise], [...P(p, 0), eave + rise]];
      quad(M, 'roof', 'then', c, nrm(c[0], c[1], c[2]), [[0, 0], [1, 0], [1, 1], [0, 1]], e);
    }
    for (const [a, s] of [[a0, -1], [a1, 1]]) {
      const o = P(a + s, 0), c = P(a, 0);
      tri(M, ends, 'then', [[...P(a, -hw), eave], [...P(a, hw), eave], [...c, eave + rise]], [o[0] - c[0], o[1] - c[1], 0], [[0, eave], [2 * hw, eave], [hw, eave + rise]], [seed, 0, cert, 0]);
    }
  }
  /** Amphorae standing close together, na by nb. */
  function amphorae(P, a, b, na, nb, h = 0) {
    if (h <= 0) block(rect(P, a - 0.2, a + na * 0.42, b - 0.2, b + nb * 0.37));
    for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const p = P(a + i * 0.42 + (j % 2) * 0.2, b + j * 0.37); lathe(M, 'amphora', 'then', p, h, AMPHORA, 6, [seedAt(...p), 2, GUESS, 0]); }
  }
  function sacks(P, a, b, n, h = 0) {
    if (h <= 0) block(rect(P, a - 0.4, a + 2.6, b - 0.3, b + 0.5));
    for (let i = 0; i < n; i++) { const p = P(a + (i % 4) * 0.62 + (Math.floor(i / 4) % 2) * 0.25, b + 0.1 * (i % 3)); lathe(M, 'cloth', 'then', p, h + Math.floor(i / 4) * 0.34, [[0.001, 0], [0.26, 0.03], [0.32, 0.17], [0.26, 0.32], [0.001, 0.36]], 8, [seedAt(...p), 2, GUESS, 0], 1.25, 0.8, i); }
  }
  function timber(P, a, b, L, rows, h = 0) {
    block(rect(P, a - L / 2, a + L / 2, b - 0.2, b + 1.6));
    for (let j = 0; j < rows; j++) for (let i = 0; i < 5 - j; i++) { const o = b + (i + j / 2) * 0.34, z = h + 0.16 + j * 0.29; beam(M, 'wood', 'then', [...P(a - L / 2, o), z], [...P(a + L / 2 + 0.3 * (i % 2), o), z], 0.3, 0.3, [40 + i * 30, 2, GUESS, 0]); }
  }
  return { block, tiles, lift, walls, gable, amphorae, sacks, timber };
}

/** By rays through what stands near, out to 26 m: 1 is what open, level ground gets; the ground and walls throw a fifth back.
 * `apart`: each part's by itself; `back`: how much comes off what is met (more among white walls, indoors). */
export function light(parts, apart = false, back = 0.09) {
  const CELL = 1, REACH = 26, grid = new Map(), T = [];
  for (const p of parts) for (let i = 0; i < p.idx.length; i += 3) {
    const v = [0, 1, 2].map((k) => { const q = p.idx[i + k] * 3; return [p.pos[q] + p.ox, p.pos[q + 1] + p.oh, p.pos[q + 2] - p.oy]; }), n = T.length, xs = v.map((q) => q[0]), zs = v.map((q) => q[2]);
    T.push(v);
    for (let a = Math.floor(Math.min(...xs) / CELL); a <= Math.floor(Math.max(...xs) / CELL); a++) for (let b = Math.floor(Math.min(...zs) / CELL); b <= Math.floor(Math.max(...zs) / CELL); b++) {
      const key = a * 100003 + b, l = grid.get(key);
      if (l) l.push(n); else grid.set(key, [n]);
    }
  }
  const seen = new Int32Array(T.length);
  let no = 0;
  const meets = (o, d, [A, B, D]) => {
    const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], px = d[1] * e2[2] - d[2] * e2[1], py = d[2] * e2[0] - d[0] * e2[2], pz = d[0] * e2[1] - d[1] * e2[0], det = e1[0] * px + e1[1] * py + e1[2] * pz;
    if (Math.abs(det) < 1e-9) return false;
    const s = [o[0] - A[0], o[1] - A[1], o[2] - A[2]], u = (s[0] * px + s[1] * py + s[2] * pz) / det;
    if (u < 0 || u > 1) return false;
    const qx = s[1] * e1[2] - s[2] * e1[1], qy = s[2] * e1[0] - s[0] * e1[2], qz = s[0] * e1[1] - s[1] * e1[0], v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
    if (v < 0 || u + v > 1) return false;
    const k = (e2[0] * qx + e2[1] * qy + e2[2] * qz) / det;
    return k > 0.02 && k < REACH;
  };
  const hit = (o, d) => {
    no++;
    const dx = d[0] || 1e-9, dz = d[2] || 1e-9, sa = Math.sign(dx), sb = Math.sign(dz), da = Math.abs(CELL / dx), db = Math.abs(CELL / dz);
    let a = Math.floor(o[0] / CELL), b = Math.floor(o[2] / CELL), t = 0, ta = ((sa > 0 ? a + 1 : a) * CELL - o[0]) / dx, tb = ((sb > 0 ? b + 1 : b) * CELL - o[2]) / dz;
    while (t < REACH) {
      for (const n of grid.get(a * 100003 + b) ?? []) { if (seen[n] === no) continue; seen[n] = no; if (meets(o, d, T[n])) return true; }
      if (ta < tb) { a += sa; t = ta; ta += da; } else { b += sb; t = tb; tb += db; }
    }
    return false;
  };
  const all = [];
  for (const p of parts) {
    const own = new Uint8Array(p.n), done = new Map(), RAYS = ['amphora', 'wood', 'cloth', 'jar', 'stone'].includes(p.mat) ? 20 : 48;
    for (let i = 0; i < p.n; i++) {
      const N = [p.nrm[i * 3], p.nrm[i * 3 + 1], p.nrm[i * 3 + 2]], P = [p.pos[i * 3] + p.ox, p.pos[i * 3 + 1] + p.oh, p.pos[i * 3 + 2] - p.oy], key = [...P, ...N].map((v) => Math.round(v * 50)).join();
      let s = done.get(key);
      if (s === undefined) {
        const u = Math.abs(N[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], t1 = [u[1] * N[2] - u[2] * N[1], u[2] * N[0] - u[0] * N[2], u[0] * N[1] - u[1] * N[0]], l = Math.hypot(...t1) || 1, a = t1.map((v) => v / l), b = [N[1] * a[2] - N[2] * a[1], N[2] * a[0] - N[0] * a[2], N[0] * a[1] - N[1] * a[0]], o = P.map((v, k) => v + N[k] * 0.06), turn = hash(P[0], P[1], P[2]) * 6.283;
        s = 0;
        for (let k = 0; k < RAYS; k++) { const r = Math.sqrt((k + 0.5) / RAYS), f = turn + k * 2.39996, c = Math.sqrt(1 - r * r), x = r * Math.cos(f), y = r * Math.sin(f), d = [0, 1, 2].map((q) => a[q] * x + b[q] * y + N[q] * c); s += hit(o, d) ? back : d[1] > 0 ? 1 : 0.2; }
        s /= RAYS;
        done.set(key, s);
      }
      own[i] = Math.round(Math.sqrt(Math.min(1, s)) * 127);
    }
    // As light.mjs keeps it: each as its difference from the one four before.
    all.push(Buffer.from(own.map((v, i) => (v - (i > 3 ? own[i - 4] : 0)) & 255)));
  }
  return apart ? all : Buffer.concat(all);
}
