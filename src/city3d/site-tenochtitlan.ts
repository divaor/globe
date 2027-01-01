// The land and the lake round Tenochtitlan in 3D (Phase 7, docs/pompeii-3d-plan.md), in metres east (x) and south (z) of the Great
// Temple; heights above the island's streets. Plain numbers, as site.ts has them for Pompeii: the app draws the land from it
// (scenery.ts, through landscapes.ts), and scripts/data/city3d/tenochtitlan/land.mjs paints it.
// Three things lie here one over the other: near the city the shore of Prem's plans (scripts/data/city3d/tenochtitlan/prem.ts, under a licence of its own:
// so it comes with the town's list, and isn't part of the app's code); further off the lakes and the mountains of relief.mjs, a height
// every 600 m, which comes the same way; and three hills by the shore, too small for that, drawn by hand. The island itself isn't in the land: it stands on its own ground (build-plan.mjs), and between its plots one
// sees the lake.
// @ts-expect-error TS5097: Node reads this file as it is (tenochtitlan/land.mjs), and there an import needs its ending.
import { blotches, edgeDist, inRing, smooth, type Epoch, type P2 } from './site.ts';

/** The lake under the island's streets in the autumn, after the rains (m): an estimate, no source gives it. Today there is none: the
 * water is far below the ground, out of sight. */
export const LAKE = -1.4;
export const SEA_TENOCHTITLAN: Record<Epoch, number> = { then: LAKE, now: -60 };
const south = (l: P2[]) => l.map(([x, y]) => [x, -y] as P2), shut = (l: P2[]) => [...l, l[0]];

/** The relief as relief.mjs writes it; and with the lines of the shore, x east and y north: the mainland's (round the west, from the
 * north), the peninsula's of Iztapalapa, the rocky island's with the springs and the city's own (rings, left open). */
export interface Relief { x0: number; z0: number; cell: number; w: number; h: number; data: string }
export interface Valley { relief: Relief; shore: P2[]; peninsula: P2[]; springs: P2[]; island: P2[] }
let relief: (Omit<Relief, 'data'> & { y: Float32Array }) | null = null;
let island: P2[] = [], west: P2[] = [], east: P2[] = [], springs: P2[] = [], edges: ReturnType<typeof pieces> = [];
/** What the land is made of: to be called before anything is asked of it. */
export function setValley({ relief: r, ...v }: Valley) {
  island = south(v.island); east = south(v.peninsula); springs = south(v.springs);
  west = [...south(v.shore), [-1150, 16000], [-60000, 16000], [-60000, -60000], [4080, -60000]];
  edges = [south(v.shore), shut(east), shut(springs)].flatMap(pieces);
  const s = atob(r.data), y = new Float32Array(s.length);
  for (let i = 0; i < y.length; i++) { const b = s.charCodeAt(i); y[i] = b < 32 ? (b - 32) / 10 : ((b - 32) / 223) ** 2 * 3300; }
  relief = { x0: r.x0, z0: r.z0, cell: r.cell, w: r.w, h: r.h, y };
}
/** How high the ground is over the lake's level, less than 0 in the lakes (m). */
function over(x: number, z: number) {
  if (!relief) return 1.2;
  const { x0, z0, cell, w, h, y } = relief, u = Math.max(0, Math.min(w - 1.001, (x - x0) / cell)), v = Math.max(0, Math.min(h - 1.001, (z - z0) / cell)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * w + i;
  return (y[k] * (1 - a) + y[k + 1] * a) * (1 - b) + (y[k + w] * (1 - a) + y[k + w + 1] * a) * b;
}

/** Hills by the shore: where, how high (m), how far they reach. */
const HILLS: [number, number, number, number][] = [[-5300, 1620, 45, 330], [1620, -5760, 60, 420], [5170, -690, 42, 330]];
export const hill = (x: number, z: number) => { let h = 0; for (const [cx, cz, top, r] of HILLS) { const d = Math.hypot(x - cx, z - cz); if (d < r) h = Math.max(h, top * smooth(r, r * 0.1, d) * (0.85 + 0.3 * blotches(x / 90, z / 90, 61))); } return h; };

/** Where Prem's plan of the lake holds: west, north, east and south of it the relief does. */
const FRAME = { w: -7300, n: -10000, e: 6700, s: 13100 };
/** A line in pieces of a few corners: only those near a place are measured. */
const pieces = (l: P2[]) => { const out: { at: P2[]; box: [number, number, number, number] }[] = []; for (let i = 0; i < l.length - 1; i += 4) { const at = l.slice(i, i + 5), xs = at.map((p) => p[0]), zs = at.map((p) => p[1]); out.push({ at, box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] }); } return out; };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The land round Tenochtitlan in one of the two times. */
export function tenochtitlan(epoch: Epoch) {
  const then = epoch === 'then', sea = SEA_TENOCHTITLAN[epoch];
  const framed = (x: number, z: number) => x > FRAME.w && x < FRAME.e && z > FRAME.n && z < FRAME.s;
  /** How far in from the lake's shore (negative: out in it), up to `far`; 1519. */
  const bank = (x: number, z: number, far = 1500) => {
    if (!framed(x, z)) return over(x, z) > 0 ? far : -far;
    let d = far;
    for (const { at, box: b } of edges) if (x > b[0] - d && x < b[1] + d && z > b[2] - d && z < b[3] + d) d = Math.min(d, edgeDist([x, z], at));
    return inRing([x, z], west) || inRing([x, z], east) || inRing([x, z], springs) ? d : -d;
  };
  const height = (x: number, z: number): number => {
    const o = over(x, z), up = hill(x, z);
    // (Today the city stands on the lake's bed: one level, then the slopes.)
    if (!then) return Math.max(0, o - 5) + up;
    if (!framed(x, z)) return LAKE + (o < 0 ? Math.min(o, -0.6) : o);
    if (inRing([x, z], island)) return LAKE - 1;
    const s = bank(x, z);
    if (s < 0) return LAKE - Math.min(2.4, 0.2 - s * 0.006);
    return LAKE + Math.min(1.5, 0.1 + s * 0.012) + Math.max(0, o - 4) * smooth(120, 1200, s) + up;
  };
  /** Whether the ground turns sharply near a place: the lake's shore. */
  const sharp = (x: number, z: number, near: number): boolean => then && framed(x, z) && Math.abs(bank(x, z, near + 20)) < near + 6;
  /** The colour of the land where its map doesn't reach: sRGB, 0 to 1. */
  const colour = (x: number, z: number, y: number): [number, number, number] => {
    if (then && y < LAKE - 0.15) return [0.2, 0.28, 0.27];
    const n = blotches(x / 260, z / 260, 5), w = blotches(x / 2300, z / 2300, 9), m = (a: number[], b: number[], t: number) => a.map((v, i) => mix(v, b[i], t)) as [number, number, number];
    let c = then ? m([0.46, 0.47, 0.27], [0.6, 0.55, 0.34], n) : m([0.55, 0.53, 0.5], [0.64, 0.6, 0.54], n);
    // Dry scrub and oaks on the slopes, pine woods above, then tall grass; bare ash and snow on the volcanoes' tops.
    c = m(c, m([0.4, 0.42, 0.25], [0.5, 0.47, 0.3], w), smooth(50, 200, y));
    c = m(c, m([0.17, 0.25, 0.15], [0.24, 0.32, 0.18], n), smooth(260, 620, y + 200 * (w - 0.5)));
    c = m(c, [0.49, 0.46, 0.31], smooth(1560, 1900, y + 160 * (n - 0.5)));
    c = m(c, [0.35, 0.31, 0.29], smooth(2100, 2400, y + 160 * (w - 0.5)));
    c = m(c, [0.93, 0.94, 0.96], then ? smooth(2080, 2300, y + 240 * (n - 0.5)) : 0.8 * smooth(2640, 2860, y + 200 * (n - 0.5)));
    return c;
  };
  return { height, colour, shore: () => 1, sea, sharp, bank };
}
/** The map of the land (tenochtitlan/land.mjs): its middle, and how far it reaches to each side of that (m). */
export const MAP_TENOCHTITLAN = { mid: [-1400, 0] as P2, reach: 4800 };
