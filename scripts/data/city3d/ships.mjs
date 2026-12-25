// The ships of the 3D cities (Phase 4 and Phase 6, step 4, docs/pompeii-3d-plan.md): hulls, a merchant ship, a fisherman's boat, and the
// barge that was towed up the Tiber. Drawn into the meshes M in plan metres, the water at the height `water`. Used by
// pompeii/build-port.mjs and ostia/quay.mjs.
import { beam, box, lathe, quad } from './mesh.mjs';
import { hash } from './geom.mjs';

const LIKE = 2, GUESS = 3; // how sure we are (mesh.mjs)
const seedAt = (x, y) => Math.floor(hash(x, y, 5) * 255);
/** A frame: a along its length, b across it to the left. */
const frame = ([cx, cy], ang) => { const u = [Math.cos(ang), Math.sin(ang)]; return { ang, u, P: (a, b) => [cx + u[0] * a - u[1] * b, cy + u[1] * a + u[0] * b] }; };

export function shipyard(M) {
  /** A hull, `L` long and `B` broad: high stem and stern, round belly; open inside, or with a deck at `deck` (from the keel). */
  function hull(c, ang, L, B, D, { h, seed, cert = GUESS, deck = null, rise = 0.55, wales = 2 }) {
    const f = frame(c, ang), [S, K] = L > 12 ? [18, 6] : [12, 4], e = [seed, 2, cert, 0];
    // At t from the stern (-1) to the bow (1): half the breadth, the keel's height, the rail's.
    const wide = (t) => (B / 2) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), t < 0 ? 2.6 : 2.2)), 0.62), keel = (t) => D * 0.95 * Math.pow(Math.abs(t), 4), rail = (t) => D * (1 + rise * Math.pow(Math.abs(t), t < 0 ? 2.2 : 2.8));
    const point = (t, k, inn) => {
      const q = k / K, w = Math.max(0.03, wide(t) - inn), lo = keel(t) + inn, y = lo + (rail(t) - lo) * Math.pow(q, 1.35), x = w * Math.sin((Math.min(1, 0.12 + q * 1.02) * Math.PI) / 2) * (k ? 1 : 0.02);
      return [(t * L) / 2 * (1 + 0.05 * q * Math.abs(t)), x, y];
    };
    const at = (t, k, s, inn) => { const [a, b, y] = point(t, k, inn); return [...f.P(a, s * b), h + y]; };
    const normal = (P4, out) => {
      const u = P4[1].map((v, i) => v - P4[0][i]), v = P4[3].map((q, i) => q - P4[0][i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, g = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? -1 : 1;
      return n.map((x) => (x * g) / l);
    };
    for (let i = 0; i < S; i++) {
      const t0 = -1 + (2 * i) / S, t1 = -1 + (2 * (i + 1)) / S, mid = f.P(((t0 + t1) * L) / 4, 0);
      for (const s of [-1, 1]) {
        for (let k = 0; k < K; k++) for (const inn of [0, 0.07]) {
          const P4 = [at(t0, k, s, inn), at(t1, k, s, inn), at(t1, k + 1, s, inn), at(t0, k + 1, s, inn)], m = [0, 1, 2].map((q) => (P4[0][q] + P4[2][q]) / 2), o = [m[0] - mid[0], m[1] - mid[1], m[2] - (h + D * 1.2)];
          quad(M, 'wood', 'then', P4, normal(P4, inn ? o.map((v) => -v) : o), [[(t0 * L) / 2, k * 0.4], [(t1 * L) / 2, k * 0.4], [(t1 * L) / 2, k * 0.4 + 0.4], [(t0 * L) / 2, k * 0.4 + 0.4]], e);
        }
        quad(M, 'wood', 'then', [at(t0, K, s, 0), at(t1, K, s, 0), at(t1, K, s, 0.07), at(t0, K, s, 0.07)], [0, 0, 1], [[0, 0], [1, 0], [1, 0.1], [0, 0.1]], e);
        // The wales: thicker planks along the side.
        for (let w = 0; w < wales; w++) { const k = K - 0.35 - w * 1.1; beam(M, 'wood', 'then', at(t0, k, s, -0.03), at(t1, k, s, -0.03), 0.07, 0.14, [(seed + 60) % 255, 2, cert, 0]); }
        if (deck !== null && Math.abs(t0 + t1) < 1.86) {
          const y = (t) => Math.max(deck, keel(t) + 0.1), w = (t) => Math.max(0.02, wide(t) * 0.97);
          quad(M, 'wood', 'then', [[...f.P((t0 * L) / 2, 0), h + y(t0)], [...f.P((t1 * L) / 2, 0), h + y(t1)], [...f.P((t1 * L) / 2, s * w(t1)), h + y(t1)], [...f.P((t0 * L) / 2, s * w(t0)), h + y(t0)]], [0, 0, 1], [[(t0 * L) / 2, 0], [(t1 * L) / 2, 0], [(t1 * L) / 2, w(t1)], [(t0 * L) / 2, w(t0)]], [(seed + 90) % 255, 2, cert, 0]);
        }
      }
    }
    return { f, wide, rail, keel };
  }
  /** A merchant ship of the time (corbita): decked, a mast with a square sail, a small foremast leaning out, two steering
   * oars, a goose's head at the stern, a deckhouse. sail: 'furled' or 'set'. The water is at height 0. */
  function ship(x, y, ang, L, sail) {
    const cert = GUESS, seed = seedAt(x, y), B = L * 0.31, D = L * 0.17, e = [seed, 2, cert, 0], deck = D * 0.82, base = -D * 0.44;
    const { f, rail, wide } = hull([x, y], ang, L, B, D, { h: base, seed, cert, deck, wales: 3 });
    // The deckhouse aft, and the hatch.
    const top = base + deck;
    box(M, 'wood', 'then', f.P(-L * 0.3, 0), top, L * 0.16, B * 0.5, 1.5, ang, [(seed + 30) % 255, 2, cert, 0]);
    box(M, 'wood', 'then', f.P(-L * 0.3, 0), top + 1.5, L * 0.18, B * 0.58, 0.1, ang, e);
    box(M, 'wood', 'then', f.P(-L * 0.02, 0), top, L * 0.13, B * 0.36, 0.28, ang, [(seed + 60) % 255, 2, cert, 0]);
    // The mast, its stays, the yard: two spars lashed together, turned a little.
    const H = L * 0.78, ma = L * 0.09, my = top + H * 0.82, W = L * 0.62;
    lathe(M, 'wood', 'then', f.P(ma, 0), top, [[0.19, 0], [0.17, H * 0.5], [0.09, H]], 8, e);
    const rope = (p, q) => beam(M, 'cloth', 'then', p, q, 0.04, 0.04, [90, 2, cert, 2]), head = [...f.P(ma, 0), top + H * 0.95];
    rope(head, [...f.P(L * 0.5, 0), base + rail(1)]); rope(head, [...f.P(-L * 0.47, 0), base + rail(-0.95)]);
    for (const s of [-1, 1]) for (const k of [-1.2, 0, 1.2]) rope(head, [...f.P(ma + k, s * wide(0.18) * 0.98), base + rail(0.18)]);
    const turn = sail === 'set' ? 0.35 : 0.12, ya = (k) => f.P(ma + 0.25 + k * Math.sin(turn), k * Math.cos(turn));
    for (const s of [-1, 1]) beam(M, 'wood', 'then', [...ya(0), my], [...ya((s * W) / 2), my + 0.25], 0.16, 0.16, e);
    if (sail === 'furled') {
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const a = (s * W * k) / 12.6, b = (s * W * (k + 1)) / 12.6, r = 0.42 - 0.03 * k; beam(M, 'cloth', 'then', [...ya(a), my - 0.28 + 0.04 * k], [...ya(b), my - 0.25 + 0.04 * k], r, r * 0.9, [seed, 2, cert, 0]); }
    } else {
      const n = 10, m = 7, drop = H * 0.62;
      const cloth = (i, j) => { const u = -1 + (2 * i) / n, v = j / m, belly = L * 0.1 * (1 - u * u * 0.8) * Math.sin(Math.min(1, v * 1.06) * Math.PI * 0.93), p = ya(((u * W) / 2) * (0.98 - 0.04 * v)); return [p[0] + f.u[0] * belly, p[1] + f.u[1] * belly, my - 0.05 + 0.25 * Math.abs(u) - drop * v]; };
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) quad(M, 'cloth', 'then', [cloth(i, j), cloth(i + 1, j), cloth(i + 1, j + 1), cloth(i, j + 1)], [f.u[0], f.u[1], 0.1], [[(i * W) / n, j], [((i + 1) * W) / n, j], [((i + 1) * W) / n, j + 1], [(i * W) / n, j + 1]], [seed, 2, cert, 0]);
      for (const u of [0, n]) rope(cloth(u, m), [...f.P(-L * 0.2, u ? wide(-0.4) : -wide(-0.4)), base + rail(-0.4)]);
    }
    // The foremast, leaning forward over the bow.
    beam(M, 'wood', 'then', [...f.P(L * 0.36, 0), top], [...f.P(L * 0.52, 0), top + H * 0.34], 0.13, 0.13, e);
    // The goose's head at the stern; the steering oars.
    const st = base + rail(-1), neck = [[-0.5, 0], [-0.54, 0.7], [-0.53, 1.35], [-0.48, 1.8], [-0.44, 1.75]];
    for (let k = 1; k < neck.length; k++) beam(M, 'plaster-in', 'then', [...f.P(neck[k - 1][0] * L, 0), st - 0.2 + (neck[k - 1][1] * L) / 18], [...f.P(neck[k][0] * L, 0), st - 0.2 + (neck[k][1] * L) / 18], 0.3 - 0.04 * k, 0.3 - 0.04 * k, [0, 2, cert, 0]);
    for (const s of [-1, 1]) {
      beam(M, 'wood', 'then', [...f.P(-L * 0.4, s * (wide(-0.8) + 0.25)), base + rail(-0.8) + 0.6], [...f.P(-L * 0.47, s * (wide(-0.8) + 0.5)), -0.5], 0.12, 0.12, e);
      beam(M, 'wood', 'then', [...f.P(-L * 0.45, s * (wide(-0.8) + 0.42)), 0.5], [...f.P(-L * 0.48, s * (wide(-0.8) + 0.55)), -0.9], 0.55, 0.07, e);
    }
  }
  /** A fisherman's boat, as the one found on the beach of Herculaneum (9 m long): benches, oars laid in. */
  function boat(x, y, ang, L, h, cert = LIKE) {
    const seed = seedAt(x, y), B = L * 0.26, D = L * 0.115, { f, wide } = hull([x, y], ang, L, B, D, { h, seed, cert, rise: 0.7, wales: 1 });
    for (const t of [-0.5, -0.15, 0.2, 0.5]) box(M, 'wood', 'then', f.P((t * L) / 2, 0), h + D * 0.72, 0.24, wide(t) * 1.9, 0.05, ang, [(seed + 40) % 255, 2, cert, 0]);
    for (const s of [-0.12, 0.14]) beam(M, 'wood', 'then', [...f.P(-L * 0.34, s * B), h + D * 0.84], [...f.P(L * 0.3, s * B * 1.6), h + D * 0.86], 0.06, 0.06, [(seed + 80) % 255, 2, cert, 0]);
  }
  /** The barge that brought the goods up to Rome (navis codicaria): low and broad, round at both ends, a stout mast set forward for
   * the tow rope and no sail up, a cabin and a steering oar aft; as the painting of the "Isis Geminiana" from Ostia (Vatican) and a
   * relief of men towing one show it. Its length is a guess. load: draws its cargo, given f.P and the deck's height. */
  function barge(x, y, ang, L, load) {
    const cert = LIKE, seed = seedAt(x, y), B = L * 0.29, D = L * 0.115, e = [seed, 2, cert, 0], deck = D * 0.72, base = -D * 0.42, top = base + deck;
    const { f, rail, wide } = hull([x, y], ang, L, B, D, { h: base, seed, cert, deck, rise: 0.42, wales: 2 });
    box(M, 'wood', 'then', f.P(-L * 0.31, 0), top, L * 0.13, B * 0.52, 1.35, ang, [(seed + 40) % 255, 2, cert, 0]);
    box(M, 'wood', 'then', f.P(-L * 0.31, 0), top + 1.35, L * 0.15, B * 0.6, 0.1, ang, e);
    const H = L * 0.46, ma = L * 0.2, head = [...f.P(ma, 0), top + H * 0.94], rope = (p, q) => beam(M, 'cloth', 'then', p, q, 0.045, 0.045, [90, 2, cert, 2]);
    lathe(M, 'wood', 'then', f.P(ma, 0), top, [[0.2, 0], [0.18, H * 0.6], [0.11, H]], 8, e);
    rope(head, [...f.P(-L * 0.24, 0), top + 1.45]); rope(head, [...f.P(L * 0.47, 0), base + rail(0.94)]);
    for (const s of [-1, 1]) rope(head, [...f.P(ma - 0.6, s * wide(0.34) * 0.98), base + rail(0.34)]);
    // The steering oar on one side, the capstan before the cabin.
    beam(M, 'wood', 'then', [...f.P(-L * 0.38, wide(-0.8) + 0.25), base + rail(-0.8) + 0.7], [...f.P(-L * 0.47, wide(-0.8) + 0.5), -0.5], 0.12, 0.12, e);
    beam(M, 'wood', 'then', [...f.P(-L * 0.45, wide(-0.8) + 0.42), 0.35], [...f.P(-L * 0.48, wide(-0.8) + 0.55), -0.8], 0.55, 0.07, e);
    lathe(M, 'wood', 'then', f.P(-L * 0.2, 0), top, [[0.16, 0], [0.12, 0.3], [0.17, 0.75], [0.001, 0.78]], 8, [(seed + 90) % 255, 2, cert, 0]);
    load?.(f, top, L, B);
  }
  return { hull, ship, boat, barge };
}
