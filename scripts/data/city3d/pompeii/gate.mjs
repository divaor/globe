// Two buildings of Pompeii on their own (Phase 5, step 2): the Herculaneum Gate with its three passages, and the house where
// the aqueduct's water was parted (castellum aquae) by the Vesuvius Gate. build-city.mjs puts them in the town.
//
// The gate, from the excavators' figures (Overbeck and Mau 1884; Breton; Dyer; Mau's plan): 14 m wide and some 18 deep; a
// road of 4.40 m in the middle, vaulted at both ends with an open court between; on either side a passage of 1.35 m for
// people on foot, vaulted all the way, 4 m high at the outer end and 2.90 at the inner one, two arches opening from each on to
// the court. Rubble and brick under white stucco laid out like slabs of marble, over a black foot. How high it was nobody
// knows: what is above the side arches is imagined after other gates. Today the middle arch is gone, the side ones stand.
//
// The water's house, from the plan of 1903 (Notizie degli Scavi) and OpenStreetMap's outline: about 7.7 by 7 m, some 5 m high; its
// front of brick, four pilasters with three blind arches between them on a foot of lava blocks, and in the foot, under the
// middle arch, the three pipes' holes, the middle one higher; a door in the west side. It is nearly whole today.
import { box, drum, floor, quad } from './../mesh.mjs';

const mix = (a, b, t) => a + (b - a) * t;
/** The stucco: a black foot with white above it (colours.ts works both out from this number), and plain white. */
const STUCCO = 92, WHITE = 210;

/** Tools for a building laid out in metres along s and in along t (`P`), drawn into `layer`. `sure(h)`: how sure we are of what is
 * at a height, and `bands` where that changes. */
function builder(M, P, layer, { sure, bands = [] }) {
  const S = (s, t) => P(s, t), dirS = (() => { const a = P(0, 0), b = P(1, 0); return [b[0] - a[0], b[1] - a[1]]; })(), dirT = (() => { const a = P(0, 0), b = P(0, 1); return [b[0] - a[0], b[1] - a[1]]; })();
  /** A standing quad from (x0, lo0..hi0) to (x1, lo1..hi1) on a line, cut where the bands are. */
  const up = (mat, at, n, x0, x1, lo, hi, e) => {
    const cuts = [-Infinity, ...bands, Infinity];
    for (let k = 1; k < cuts.length; k++) {
      const c = (h) => Math.max(cuts[k - 1], Math.min(cuts[k], h)), l = lo.map(c), h = hi.map(c);
      if (h[0] - l[0] < 0.004 && h[1] - l[1] < 0.004) continue;
      quad(M, mat, layer, [[...at(x0), l[0]], [...at(x1), l[1]], [...at(x1), h[1]], [...at(x0), h[0]]], [...n, 0], [[x0, l[0]], [x1, l[1]], [x1, h[1]], [x0, h[0]]], [e[0], e[1], sure((l[0] + h[0] + l[1] + h[1]) / 4), e[2] ?? 0]);
    }
  };
  /** A face from a to b along `axis` ('s' at t = `o`, or 't' at s = `o`), looking `way` (+1 or -1 along the other axis), with
   * arched openings { c, r, spring } from the ground. `top`: a height, or one for each place along it. */
  const face = (mat, axis, o, way, a, b, base, top, arches = [], e = [STUCCO, 1]) => {
    const at = axis === 's' ? (x) => S(x, o) : (x) => S(o, x), n = (axis === 's' ? dirT : dirS).map((v) => v * way), T = typeof top === 'function' ? top : () => top;
    const xs = new Set([a, b]);
    for (let x = Math.ceil(a / 1.5) * 1.5; x < b; x += 1.5) if (x > a + 0.05 && x < b - 0.05) xs.add(x);
    for (const q of arches) for (let k = 0; k <= 10; k++) xs.add(q.c - q.r * Math.cos((k / 10) * Math.PI));
    const X = [...xs].sort((p, q) => p - q);
    for (let i = 1; i < X.length; i++) {
      const [x0, x1] = [X[i - 1], X[i]];
      if (x1 - x0 < 1e-4) continue;
      const m = (x0 + x1) / 2, q = arches.find((r) => Math.abs(m - r.c) < r.r), low = (x) => (q ? Math.max(base, q.spring + Math.sqrt(Math.max(0, q.r ** 2 - (x - q.c) ** 2))) : base);
      up(mat, at, n, x0, x1, [low(x0), low(x1)], [Math.max(low(x0), T(x0)), Math.max(low(x1), T(x1))], e);
    }
  };
  /** The underside of a vault over a passage from t0 to t1 (or, `across`, over an opening from s0 to s1 whose middle is at t = c). */
  const vault = (mat, { c, r, spring }, t0, t1, across = false, e = [WHITE, 3], spring1 = spring) => {
    const at = across ? (x, y) => S(y, x) : (x, y) => S(x, y), dx = across ? dirT : dirS, K = 10, N = Math.max(1, Math.round((t1 - t0) / 1.6));
    for (let j = 0; j < N; j++) for (let k = 0; k < K; k++) {
      const f0 = (k / K) * Math.PI, f1 = ((k + 1) / K) * Math.PI, fm = (f0 + f1) / 2, u0 = j / N, u1 = (j + 1) / N, y0 = mix(t0, t1, u0), y1 = mix(t0, t1, u1), h0 = mix(spring, spring1, u0), h1 = mix(spring, spring1, u1);
      const p = (f, y, h) => [...at(c - r * Math.cos(f), y), h + r * Math.sin(f)];
      quad(M, mat, layer, [p(f0, y0, h0), p(f1, y0, h0), p(f1, y1, h1), p(f0, y1, h1)], [dx[0] * Math.cos(fm), dx[1] * Math.cos(fm), -Math.sin(fm)], [[f0 * r, y0], [f1 * r, y0], [f1 * r, y1], [f0 * r, y1]], [e[0], e[1], sure(spring), 0]);
    }
  };
  const flat = (mat, s0, s1, t0, t1, h, e = [0, 2]) => floor(M, [[[S(s0, t0), S(s1, t0), S(s1, t1), S(s0, t1), S(s0, t0)]]], h, mat, layer, [e[0], e[1], sure(h), 0]);
  /** A block between two places, `ang` along s. */
  const ang = Math.atan2(dirS[1], dirS[0]);
  const block = (mat, s0, s1, t0, t1, h0, h1, e = [WHITE, 0], faces = 'all') => box(M, mat, layer, S((s0 + s1) / 2, (t0 + t1) / 2), h0, s1 - s0, t1 - t0, h1 - h0, ang, [e[0], e[1], sure((h0 + h1) / 2), 0], faces);
  return { S, face, vault, flat, block, ang };
}

/** Half the road's width, the piers' and the side passages' far sides, half the whole. */
const ROAD = 2.2, PIER = 3.9, SIDE = 5.25, HALF = 7;
/** How deep it is; the outer block's and the inner block's ends towards the court. */
export const DEEP = 18.1;
const OUT = 5.2, IN = DEEP - 5.2;
export const GATE = { half: HALF, deep: DEEP };

/** The Herculaneum Gate. P(s, t): from the middle of its outer front along it, and in towards the town; `street`: the height of the
 * road, `walk`: of the pavements that lead through the sides. */
export function herculaneumGate(M, P, { SURE, street, walk, noise }) {
  M.at(...P(0, DEEP / 2));
  const side = (PIER + SIDE) / 2, r1 = (SIDE - PIER) / 2, wide = { c: 0, r: ROAD, spring: 4.3 };
  // The side passages' arches: 4 m high at the outer end, 2.90 at the inner one (from their own floor).
  const outer = (sg) => ({ c: sg * side, r: r1, spring: walk + 4 - r1 }), inner = (sg) => ({ c: sg * side, r: r1, spring: walk + 2.9 - r1 });
  const mid = (OUT + IN) / 2, bays = [mid - 1.9, mid + 1.9].map((c) => ({ c, r: 0.95, spring: walk + 1.55 }));
  {
    // ---- AD 79. Sure as far up as it stands; the vaults and what is over them like other gates; the top imagined.
    const TOP = 9.4, AISLE = 5.5, g = builder(M, P, 'then', { sure: (h) => (h < 4.6 ? SURE.recorded : h < 7 ? SURE.similar : SURE.imagined), bands: [4.6, 7] });
    const base = -0.4;
    for (const [t0, t1, sideArch] of [[0, OUT, outer], [IN, DEEP, inner]]) {
      const front = t0 === 0 ? t0 : t1, back = t0 === 0 ? t1 : t0, way = t0 === 0 ? -1 : 1;
      // Its front, the three arches in it; the back over the court; the flanks.
      g.face('plaster-out', 's', front, way, -HALF, HALF, base, TOP, [sideArch(-1), wide, sideArch(1)]);
      g.face('plaster-out', 's', back, -way, -ROAD, ROAD, base, TOP, [wide], [WHITE, 0]);
      for (const sg of [-1, 1]) { const [a, b] = sg < 0 ? [-HALF, -ROAD] : [ROAD, HALF]; g.face('plaster-out', 's', back, -way, a, b, AISLE, TOP, [], [WHITE, 0]); g.face('plaster-out', 't', sg * HALF, sg, t0, t1, base, TOP, [], [STUCCO, 0]); }
      // The road under it: its sides and its vault.
      for (const sg of [-1, 1]) g.face('plaster-out', 't', sg * ROAD, -sg, t0, t1, base, wide.spring);
      g.vault('plaster-out', wide, t0, t1);
      g.flat('ashlar', -HALF, HALF, t0, t1, TOP);
      // A moulding over the side arches, a cornice at the top.
      for (const [h, d, z] of [[5.35, 0.1, 0.16], [6.95, 0.14, 0.2], [TOP - 0.42, 0.16, 0.18], [TOP - 0.24, 0.28, 0.26]]) {
        for (const [a, b] of h < 6.6 ? [[-HALF, -ROAD - 0.02], [ROAD + 0.02, HALF]] : [[-HALF - d, HALF + d]]) g.block('plaster-out', a, b, front + (way < 0 ? -d : 0), front + (way < 0 ? 0 : d), h, h + z);
        if (h > 6.6) { g.block('plaster-out', -HALF - d, HALF + d, back - (way < 0 ? 0 : d), back + (way < 0 ? d : 0), h, h + z); for (const sg of [-1, 1]) g.block('plaster-out', sg < 0 ? -HALF - d : HALF, sg < 0 ? -HALF : HALF + d, t0, t1, h, h + z); }
      }
      // The stucco laid out like slabs of marble: standing panels between the arches, a course of lying ones over them.
      const slab = (a, b, h0, h1) => g.block('plaster-out', a, b, front + (way < 0 ? -0.035 : 0), front + (way < 0 ? 0 : 0.035), h0, h1);
      for (const sg of [-1, 1]) for (const [a, b] of [[ROAD + 0.16, PIER - 0.12], [SIDE + 0.12, HALF - 0.12]]) for (const [h0, h1] of [[1.55, 2.95], [3.1, 4.4], [4.55, 5.2]]) slab(...(sg < 0 ? [-b, -a] : [a, b]), h0, h1);
      for (let k = 0; k < 7; k++) slab(-HALF + 0.12 + k * 2, -HALF + 1.94 + k * 2, 7.4, 8.75);
    }
    for (const sg of [-1, 1]) {
      // The pier between road and passage, its two arches on to the court; the passage's far wall; its vault all the way; the terrace over it.
      const at = (s) => sg * s;
      g.face('plaster-out', 't', at(ROAD), -sg, OUT, IN, base, AISLE, bays); g.face('plaster-out', 't', at(PIER), sg, 0, DEEP, base, walk + 2.6, bays, [STUCCO, 0]);
      g.face('plaster-out', 't', at(SIDE), -sg, 0, DEEP, base, walk + 2.6, [], [STUCCO, 0]);
      // (Its walls up to the vault, which comes down towards the town.)
      const hi = outer(1).spring, lo = inner(1).spring, spring = (t) => mix(hi, lo, t / DEEP);
      for (const [s, w] of [[PIER, sg], [SIDE, -sg]]) g.face('plaster-out', 't', at(s), w, 0, DEEP, walk + 2.6, spring, [], [WHITE, 0]);
      g.vault('plaster-out', { c: at(side), r: r1, spring: hi }, 0, DEEP, false, [WHITE, 3], lo);
      for (const b of bays) { const [a, c] = sg < 0 ? [-PIER, -ROAD] : [ROAD, PIER]; g.vault('plaster-out', b, a, c, true); for (const e of [-1, 1]) g.face('plaster-out', 's', b.c + e * b.r, -e, a, c, base, b.spring, [], [STUCCO, 0]); }
      g.face('plaster-out', 't', at(HALF), sg, OUT, IN, base, AISLE, [], [STUCCO, 0]);
      const [a, c] = sg < 0 ? [-HALF, -ROAD] : [ROAD, HALF];
      g.flat('ashlar', a, c, OUT, IN, AISLE);
      g.block('plaster-out', sg < 0 ? -ROAD : ROAD - 0.12, sg < 0 ? -ROAD + 0.12 : ROAD, OUT, IN, AISLE - 0.24, AISLE);
    }
    // The leaves of the gate towards the town, folded back against its sides.
    for (const sg of [-1, 1]) g.block('wood', sg < 0 ? -ROAD : ROAD - 0.14, sg < 0 ? -ROAD + 0.14 : ROAD, IN + 0.5, IN + 2.6, street + 0.05, street + 4, [40, 2]);
  }
  {
    // ---- Today: the side arches at both ends with what stands over them, broken off; the walls between, open to the sky.
    const g = builder(M, P, 'now', { sure: () => SURE.survives }), base = -0.4, E = [30, 0];
    for (const sg of [-1, 1]) {
      const [a, b] = sg < 0 ? [-HALF, -ROAD] : [ROAD, HALF], high = sg < 0 ? 4.6 : 5.5;
      for (const [t0, t1, q] of [[0, OUT, outer(sg)], [IN, DEEP, inner(sg)]]) {
        const top = (x) => high + 0.7 * noise(x * 0.8 + t0, 5) - 0.3, H = high - 0.3;
        for (const [t, w] of [[t0, -1], [t1, 1]]) g.face('ruin', 's', t, w, a, b, base, (x) => (Math.abs(x) === HALF || Math.abs(x) === ROAD ? H : top(x)), [q], [30, 1]);
        for (const [s, w] of [[a, -1], [b, 1]]) g.face('ruin', 't', s, w, t0, t1, base, H, [], [30, 1]);
        for (const [s, w] of [[PIER, sg], [SIDE, -sg]]) g.face('ruin', 't', sg * s, w, t0, t1, base, q.spring, [], E);
        g.vault('ruin', q, t0, t1, false, [30, 2]);
        // (Its broken top, from the front's line to the back's.)
        const xs = []; for (let x = a; x < b - 0.01; x = Math.min(b, Math.floor(x / 1.5 + 1.0001) * 1.5)) xs.push(x); xs.push(b);
        const h = (x) => (x === a || x === b ? H : top(x));
        for (let i = 1; i < xs.length; i++) quad(M, 'ruin', 'now', [[...P(xs[i - 1], t0), h(xs[i - 1])], [...P(xs[i], t0), h(xs[i])], [...P(xs[i], t1), h(xs[i])], [...P(xs[i - 1], t1), h(xs[i - 1])]], [0, 0, 1], [[xs[i - 1], t0], [xs[i], t0], [xs[i], t1], [xs[i - 1], t1]], [30, 2, SURE.survives, 0]);
      }
      // Between them the pier with its two openings, broken off over them, and the outer wall.
      const low = (x) => 3.6 + 0.8 * noise(x * 0.7 + sg * 9, 6), wallAt = (s0, s1, arches) => {
        const [p, q] = sg < 0 ? [-s1, -s0] : [s0, s1];
        for (const [s, w] of [[p, -1], [q, 1]]) g.face('ruin', 't', s, w, OUT, IN, base, low, arches, [30, 1]);
        for (const o of arches) { g.vault('ruin', o, p, q, true, [30, 2]); for (const e of [-1, 1]) g.face('ruin', 's', o.c + e * o.r, -e, p, q, base, o.spring, [], E); }
        const N = 6; for (let i = 0; i < N; i++) { const x0 = mix(OUT, IN, i / N), x1 = mix(OUT, IN, (i + 1) / N); quad(M, 'ruin', 'now', [[...P(p, x0), low(x0)], [...P(q, x0), low(x0)], [...P(q, x1), low(x1)], [...P(p, x1), low(x1)]], [0, 0, 1], [[p, x0], [q, x0], [q, x1], [p, x1]], [30, 2, SURE.survives, 0]); }
      };
      wallAt(ROAD, PIER, bays); wallAt(SIDE, HALF, []);
    }
  }
  // The pavements through the sides, up to where the town's own begin.
  const both = builder(M, P, 'both', { sure: () => SURE.survives });
  for (const sg of [-1, 1]) both.flat('sidewalk', sg < 0 ? -SIDE : PIER, sg < 0 ? -PIER : SIDE, -0.6, DEEP + 0.1, walk);
}

/** The house of the water. P(s, t): from the middle of its front (towards the town) along it, and back; `w`, `d`: how wide and deep;
 * `base`: the ground's height. */
export function castellum(M, P, { SURE, w, d, base }) {
  M.at(...P(0, d / 2));
  const TOP = base + 5, FOOT = base + 1.2, n = 3, pil = 0.46, bay = (w - 4 * pil) / n, r = bay / 2, spring = base + 3.15, deep = 0.24;
  const arches = [-1, 0, 1].map((k) => ({ c: k * (bay + pil), r, spring }));
  for (const layer of ['then', 'now']) {
    const now = layer === 'now', g = builder(M, P, layer, { sure: () => (now ? SURE.survives : SURE.recorded) }), brick = [60, 1], rough = [30, 1], H = w / 2;
    // The front: brick, the arches a hand's breadth deep in it.
    g.face('brick', 's', 0, -1, -H, H, FOOT, TOP, arches, brick);
    for (const a of arches) {
      g.face('brick', 's', deep, -1, a.c - r - 0.01, a.c + r + 0.01, FOOT, spring + r + 0.02, [], brick);
      g.vault('brick', a, 0, deep, false, [60, 2]);
      for (const e of [-1, 1]) g.face('brick', 't', a.c + e * r, -e, 0, deep, FOOT, spring, [], brick);
    }
    // The pilasters' heads: two courses of brick that stand out.
    for (const k of [-1.5, -0.5, 0.5, 1.5]) { const c = k * (bay + pil); for (const [h, out] of [[spring - 0.1, 0.05], [spring - 0.02, 0.08]]) g.block('brick', c - pil / 2 - out, c + pil / 2 + out, -out, 0.02, h, h + 0.07, brick); }
    // The slits that let some light in, one in each outer arch.
    for (const k of [0, 2]) g.block('wood', arches[k].c - 0.09, arches[k].c + 0.09, deep - 0.012, deep + 0.05, spring - 0.75, spring + 0.25, [60, 1]);
    // The other sides, of rubble with corners of brick; the door in the west side, a window over it.
    g.face('ruin', 't', -H, -1, 0, d, base - 0.5, TOP, [], rough); g.face('ruin', 't', H, 1, 0, d, base - 0.5, TOP, [], rough); g.face('ruin', 's', d, 1, -H, H, base - 0.5, TOP, [], rough);
    for (const [s, t] of [[-H, 0], [-H, d - 0.45], [H - 0.02, 0], [H - 0.02, d - 0.45]]) g.block('brick', s - 0.02, s + 0.04, t, t + 0.45, base - 0.5, TOP - 0.01, brick, 'sides');
    g.block('wood', -H - 0.05, -H + 0.02, 3.2, 4.1, base, base + 2.05, [40, 2]); g.block('stone', -H - 0.09, -H + 0.02, 3.1, 4.2, base + 2.05, base + 2.2, [90, 2]);
    // The foot of lava blocks before the front, and in it the three pipes, the middle one higher.
    g.block('stone', -H - 0.06, H + 0.06, -0.12, 0.02, base - 0.4, FOOT, [80, 2]);
    for (const [k, h, q] of [[-1, 0.42, 0.125], [0, 0.82, 0.15], [1, 0.42, 0.125]]) {
      // (The pipe's end in AD 79, a ring of metal; then and now the dark hole, whose colour is a painted wall's black foot, colours.ts.)
      const a = g.ang + Math.PI / 2, ax = [Math.cos(a), Math.sin(a), 0], at = (o) => [...P(k * 0.7, -0.12 - o), base + h], cert = now ? SURE.survives : SURE.recorded;
      if (!now) drum(M, 'bronze', layer, at(0.02), ax, q + 0.025, 0.08, 14, [60, 1, cert, 0]);
      drum(M, 'plaster-in', layer, at(now ? 0 : 0.03), ax, q, 0.07, 14, [60, 1, cert, 0]);
    }
    // The top: two courses that stand out, and flat; how it was roofed nobody says.
    for (const [h, out] of [[TOP - 0.3, 0.06], [TOP - 0.2, 0.12]]) g.block('brick', -H - out, H + out, -out, d + out, h, h + 0.1, brick);
    g.block('brick', -H - 0.04, H + 0.04, -0.04, d + 0.04, TOP - 0.1, TOP + 0.06, brick, 'sides');
    floor(M, [[[P(-H - 0.04, -0.04), P(H + 0.04, -0.04), P(H + 0.04, d + 0.04), P(-H - 0.04, d + 0.04), P(-H - 0.04, -0.04)]]], TOP + 0.06, 'ashlar', layer, [0, 2, now ? SURE.survives : SURE.imagined, 0]);
  }
}
