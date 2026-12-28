// What stands in the way in a 3D city's streets, and the way round it: the fountains and water basins (docs/pompeii-3d-plan.md).
// People's ways follow the middle of the pavements (streets.ts), and the basins stand on them, against the houses: people went
// straight through the stone and the water. Nothing of three.js here, so that scripts/test/detour.mjs can try it on the real towns.
import type { Spot } from './streets';

/** A basin as a box on the ground: its middle, the way its long side runs, half its length and half its depth (m). Its back, where
 * the water comes in and the house stands, is on the side of +v, `v` being (-u.z, u.x). */
export interface Block { c: Spot; u: Spot; a: number; b: number }

/** Room for a body beside the stone; how far before it and past it people leave their line (m). */
const BODY = 0.36, LEAD = 1.7;
/** Behind it is the wall of a house: only where there is no other way (m, added to that way's length). */
const BACK = 6;

/** The basins of a town's places (`box`: Ostia's, whose outlines for a tap are wider than the stone). `now`: those of today. */
export function basins(places: { id: string; kind: string; at: [number, number]; poly?: [number, number][][]; box?: [number, number][]; epoch?: string }[], now = false): Block[] {
  const out: Block[] = [];
  for (const p of places) {
    if (p.kind !== 'fountain' && p.kind !== 'basin') continue;
    // (Those we have put at the crossings of Pompeii's buried part stood there then, if at all.)
    if (now && (p.epoch === 'then' || p.id.startsWith('fi'))) continue;
    const r = p.box ?? p.poly?.[0];
    // (The great fountains with statues, no boxes, stand apart from where people walk.)
    if (!r || r.length > 5 || (!p.box && Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]) > 4)) continue;
    const q = r.slice(0, 4).map(([x, y]): Spot => [x, -y]), c: Spot = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2], L = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), D = Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]);
    // The place itself is the middle of the water; with the spout behind it, the box's own middle lies further back.
    let u: Spot = [(q[1][0] - q[0][0]) / L, (q[1][1] - q[0][1]) / L];
    if ((c[0] - p.at[0]) * -u[1] + (c[1] + p.at[1]) * u[0] < 0) u = [-u[0], -u[1]];
    out.push({ c, u, a: L / 2, b: D / 2 });
  }
  return out;
}

/** A place as a block has it: along it, and across (+: its back). */
const inOf = (k: Block, p: Spot): Spot => { const x = p[0] - k.c[0], z = p[1] - k.c[1]; return [x * k.u[0] + z * k.u[1], -x * k.u[1] + z * k.u[0]]; };
const outOf = (k: Block, [s, t]: Spot): Spot => [k.c[0] + s * k.u[0] - t * k.u[1], k.c[1] + s * k.u[1] + t * k.u[0]];
/** Where a straight line is inside a box round the origin: from and to which share of it; null if nowhere. */
function within(p: Spot, q: Spot, a: number, b: number): [number, number] | null {
  let t0 = 0, t1 = 1;
  for (const [o, d, r] of [[p[0], q[0] - p[0], a], [p[1], q[1] - p[1], b]]) {
    if (Math.abs(d) < 1e-9) { if (Math.abs(o) >= r) return null; continue; }
    const m = (-r - o) / d, n = (r - o) / d;
    t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n));
  }
  return t1 - t0 > 1e-6 ? [t0, t1] : null;
}
const d2 = (p: Spot, q: Spot) => Math.hypot(p[0] - q[0], p[1] - q[1]);

/** Somebody standing close to the stone goes straight away from it first: the place beside theirs at a body's room (their own if it has that). */
function away([s, t]: Spot, a: number, b: number): Spot {
  if (Math.abs(s) >= a || Math.abs(t) >= b) return [s, t];
  return Math.abs(s) - a > Math.abs(t) - b ? [s < 0 ? -a : a, t] : [s, t < 0 ? -b : b];
}
/** The corners to go by from one place to another round a box (both in its own frame): the shortest way, not behind it. */
function corners(p: Spot, q: Spot, a: number, b: number): Spot[] {
  const at: Spot[] = [[-a, -b], [a, -b], [a, b], [-a, b]], free = (x: Spot, y: Spot) => !within(x, y, a - 0.02, b - 0.02);
  if (free(p, q)) return [];
  let best: Spot[] = [], least = Infinity;
  for (let first = 0; first < 4; first++) for (const turn of [1, 3]) for (let n = 1; n <= 3; n++) {
    const way = Array.from({ length: n }, (_, i) => (first + i * turn) % 4), pts = [p, ...way.map((i) => at[i]), q];
    if (!pts.every((x, i) => !i || free(pts[i - 1], x))) continue;
    const len = pts.reduce((l, x, i) => (i ? l + d2(pts[i - 1], x) : l), way.includes(2) && way.includes(3) ? BACK : 0);
    if (len < least) { least = len; best = way.map((i) => at[i]); }
  }
  return best;
}

/** The same way, but round whatever stands in it. */
export function round(line: Spot[], blocks: readonly Block[]): Spot[] {
  for (const k of blocks) {
    const a = k.a + BODY, b = k.b + BODY, far = Math.hypot(a, b);
    // (Once past it a way hardly ever comes back to it.)
    for (let from = 1, turns = 0; turns < 4; turns++) {
      let i = from, hit: [number, number] | null = null, p: Spot = [0, 0], q: Spot = [0, 0];
      for (; i < line.length; i++) {
        if (Math.min(line[i - 1][0], line[i][0]) > k.c[0] + far || Math.max(line[i - 1][0], line[i][0]) < k.c[0] - far || Math.min(line[i - 1][1], line[i][1]) > k.c[1] + far || Math.max(line[i - 1][1], line[i][1]) < k.c[1] - far) continue;
        p = inOf(k, line[i - 1]); q = inOf(k, line[i]);
        if ((hit = within(p, q, a, b))) break;
      }
      if (!hit) break;
      // Out of it again, perhaps some corners further on.
      let j = i, last = hit;
      for (let n = i + 1; n < line.length; n++) {
        const h = within(inOf(k, line[n - 1]), inOf(k, line[n]), a, b);
        if (h) { j = n; last = h; } else if (n > j + 2) break;
      }
      const mix = (n: number, t: number): Spot => [line[n - 1][0] + (line[n][0] - line[n - 1][0]) * t, line[n - 1][1] + (line[n][1] - line[n - 1][1]) * t];
      // A few steps before it and after, along the way itself, and there from its line and back to it.
      let s = i, S = mix(i, hit[0]), left = LEAD;
      while (left > 0) { const l = d2(line[s - 1], S); if (l > left) { S = [S[0] + ((line[s - 1][0] - S[0]) * left) / l, S[1] + ((line[s - 1][1] - S[1]) * left) / l]; break; } left -= l; S = line[s - 1]; if (s === 1) break; s--; }
      let e = j, E = mix(j, last[1]);
      left = LEAD;
      while (left > 0) { const l = d2(E, line[e]); if (l > left) { E = [E[0] + ((line[e][0] - E[0]) * left) / l, E[1] + ((line[e][1] - E[1]) * left) / l]; break; } left -= l; E = line[e]; if (e === line.length - 1) break; e++; }
      const p1 = away(inOf(k, S), a, b), q1 = away(inOf(k, E), a, b), way = [p1, ...corners(p1, q1, a, b), q1].map((c) => outOf(k, c)), before = line.slice(0, s), after = line.slice(e);
      const add = (list: Spot[], x: Spot) => { if (!list.length || d2(list[list.length - 1], x) > 0.02) list.push(x); };
      const out = before;
      add(out, S); for (const c of way) add(out, c); add(out, E);
      from = out.length;
      after.forEach((x) => add(out, x));
      line = out;
    }
  }
  return line;
}

/** Somebody pushed aside by others: not into the stone, but along it (x, z). Null: nothing is in the way. */
export function beside(p: Spot, blocks: readonly Block[]): Spot | null {
  for (const k of blocks) {
    const a = k.a + BODY - 0.08, b = k.b + BODY - 0.08;
    if (Math.abs(p[0] - k.c[0]) > a + b || Math.abs(p[1] - k.c[1]) > a + b) continue;
    const [s, t] = inOf(k, p);
    if (Math.abs(s) >= a || Math.abs(t) >= b) continue;
    // Out by the nearest side, never by its back.
    return outOf(k, t + b <= a - Math.abs(s) ? [s, -b] : [s < 0 ? -a : a, t]);
  }
  return null;
}
/** A pavement's line, with its ends out of the stone too. */
export const clearOf = (line: Spot[], blocks: readonly Block[]) => round(line.map((p) => beside(p, blocks) ?? p), blocks);
/** Where one stands to draw water, `off` its edge and so far along it; and the way to face. */
export function atBasin(k: Block, along: number, off: number): { p: Spot; yaw: number } {
  const p = outOf(k, [along, -(k.b + off)]), to = outOf(k, [along * 0.4, 0]);
  return { p, yaw: Math.atan2(to[0] - p[0], to[1] - p[1]) };
}
