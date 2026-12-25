// What everyone who walks in the 3D cities shares (people.ts, crowd.ts): a line to walk along, the ground under it, and
// how they turn.
import type { City3DView } from './viewer';
import type { Spot } from './walkmap';

export type Rand = () => number;
export const pick = <T>(r: () => number, a: T[]) => a[Math.floor(r() * a.length)];
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** One of several, some likelier than others. */
export function weighted<T>(r: Rand, a: [T, number][]): T { let x = r() * a.reduce((s, q) => s + q[1], 0); for (const [v, w] of a) if ((x -= w) <= 0) return v; return a[0][0]; }

/** A line to walk along, in three.js coordinates (x, z), with its length; `y`: the pavements' height. */
export class Lane {
  readonly cum: number[] = [0];
  constructor(readonly pts: [number, number][], readonly y: number) {
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  get len() { return this.cum[this.cum.length - 1]; }
  at(s: number): { x: number; z: number; dx: number; dz: number } {
    s = Math.max(0, Math.min(this.len, s));
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < s) i++;
    const a = this.pts[i - 1], b = this.pts[i], L = this.cum[i] - this.cum[i - 1] || 1, t = (s - this.cum[i - 1]) / L;
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / L, dz: (b[1] - a[1]) / L };
  }
}

const STEP = 0.35, FINE = 0.04;
/** The ground under those who walk near by: down into the street where a pavement ends, and up again. Looked up in the
 * meshes, a few places a frame, and remembered; until then, and far away, the pavement's height will do. Always looked up
 * where somebody is, not at the middle of the square it is remembered for: beside a bench or a counter that can lie on top
 * of it, and whoever stood there was lifted on to it. */
export function feet(view: City3DView, of: 'then' | 'now') {
  let left = 0, mapped = !!view.walkMap;
  /** By squares for those who walk; and by the place itself for those who stand. */
  const known = new Map<number, number>(), still = new Map<string, number>();
  const key = (x: number, z: number) => (Math.round(x / STEP) + 8192) * 16384 + Math.round(z / STEP) + 8192;
  const spot = (x: number, z: number) => `${Math.round(x / FINE)},${Math.round(z / FINE)}`;
  const height = (x: number, z: number, y: number) => {
    left--;
    // (Somebody behind a counter, or half in a wall by the walkers' map: the ground they came from.)
    const map = view.walkMap, [px, pz]: Spot = (map?.holds([x, z]) && map.near(of, [x, z], 0.8)) || [x, z], g = view.groundAt(px, pz, of, y + 0.9);
    return g === null || Math.abs(g - y) > 0.7 ? y : g;
  };
  const look = (x: number, z: number, y: number) => { const k = key(x, z); if (left > 0 && !known.has(k)) known.set(k, height(x, z, y)); };
  return {
    // (What was looked up before the map came is looked up again.)
    frame() {
      left = 5;
      if (known.size > 60000 || mapped !== !!view.walkMap) known.clear();
      if (still.size > 20000 || mapped !== !!view.walkMap) still.clear();
      mapped = !!view.walkMap;
    },
    /** Where you stand, on foot (not while you only look on, following someone). */
    you: () => { const f = view.focus(); return f.dist || view.following ? null : f; },
    /** The ground's height where someone is on their way; (dx, dz): the way they go, to look a step ahead. */
    at(w: { x: number; z: number; lod: number }, y: number, dx = 0, dz = 0) {
      if (w.lod < 2) { look(w.x, w.z, y); look(w.x + dx * STEP, w.z + dz * STEP, y); }
      return known.get(key(w.x, w.z)) ?? y;
    },
    /** And where someone stands. */
    under(w: { x: number; z: number; lod: number }, y: number) {
      const k = spot(w.x, w.z), was = still.get(k);
      if (was !== undefined) return was;
      if (w.lod >= 2 || left <= 0) return known.get(key(w.x, w.z)) ?? y;
      const g = height(w.x, w.z, y);
      still.set(k, g);
      return g;
    },
  };
}
export type Feet = ReturnType<typeof feet>;

/** Turned a little at a time, the shorter way round. */
export function turnTo(w: { yaw: number }, yaw: number, dt: number) {
  let d = (yaw - w.yaw) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
  w.yaw += dt > 0 ? d * Math.min(1, dt * 5) : d;
}
