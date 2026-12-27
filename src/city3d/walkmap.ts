// Where a walker can go: the ground within reach of the streets, through the doors, worked out ahead of time from the
// town's meshes (scripts/data/city3d/walk.mjs, which describes the file). A tap on the ground walked straight at it and
// stopped at the first wall, so whoever had gone into a house could only leave by lining up its doors one by one; now
// the way there is found on this map, and so is the way out to the street. It also knows the open ground no street leads
// to (a temple's court, the amphitheatre's arena), so that a walker can be set down where the camera is.
import type { Time } from './townlight';

/** A place on the ground: x and z in metres, as the scene has them. */
export type Spot = [number, number];

/** The furthest a way is looked for outside the box round its ends (m), and the most squares looked at. */
const ROOM = 45, MOST = 1_500_000;

export class WalkMap {
  /** Of each time: the streets and all they lead to, and the walled-in ground, where a way never crosses from one to the
   * other. */
  private constructor(private readonly bits: Record<Time, [Uint8Array, Uint8Array]>, readonly w: number, readonly h: number, private readonly x0: number, private readonly z0: number, private readonly cell: number, private readonly stride: number) {}

  static read(buf: ArrayBuffer): WalkMap {
    const [version, w, h, x0, z0, cell] = new Int32Array(buf, 0, 6), stride = Math.ceil(w / 8), n = stride * h;
    if (version !== 2 || buf.byteLength !== 32 + 4 * n) throw new Error('not a walkers’ map');
    const [then, now, thenIn, nowIn] = [0, 1, 2, 3].map((k) => {
      const b = new Uint8Array(buf, 32 + k * n, n);
      for (let i = stride; i < n; i++) b[i] ^= b[i - stride];
      return b;
    });
    return new WalkMap({ then: [then, thenIn], now: [now, nowIn] }, w, h, x0 / 100, z0 / 100, cell / 100, stride);
  }

  /** Several maps, one after the other in a file: the floors upstairs (Ostia). */
  static readAll(buf: ArrayBuffer): WalkMap[] {
    const out: WalkMap[] = [];
    for (let at = 0; at < buf.byteLength; ) {
      const [, w, h] = new Int32Array(buf.slice(at, at + 24)), n = 32 + 4 * Math.ceil(w / 8) * h;
      out.push(WalkMap.read(buf.slice(at, at + n)));
      at += n;
    }
    return out;
  }

  /** A coarse map of open country, one time's: `n` squares each way of `cell` metres from (x0, z0), as `free` says. */
  static country(time: Time, n: [number, number], [x0, z0]: Spot, cell: number, free: (i: number, j: number) => boolean): WalkMap {
    const [w, h] = n, stride = Math.ceil(w / 8), bits = new Uint8Array(stride * h), none = new Uint8Array(stride * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (free(i, j)) bits[j * stride + (i >> 3)] |= 1 << (i & 7);
    const both: [Uint8Array, Uint8Array] = [bits, none], no: [Uint8Array, Uint8Array] = [none, none];
    return new WalkMap(time === 'then' ? { then: both, now: no } : { then: no, now: both }, w, h, x0, z0, cell, stride);
  }

  private open(b: Uint8Array, i: number, j: number) {
    return i >= 0 && j >= 0 && i < this.w && j < this.h && (b[j * this.stride + (i >> 3)] >> (i & 7) & 1) === 1;
  }

  /** The ground a place is on: what the streets lead to, or else the walled-in. */
  private ground(time: Time, [x, z]: Spot) {
    const [streets, courts] = this.bits[time], i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell);
    return this.open(streets, i, j) ? streets : this.open(courts, i, j) ? courts : null;
  }

  /** Whether the streets lead to a place. */
  fromStreet(time: Time, p: Spot) { return this.ground(time, p) === this.bits[time][0]; }

  /** The nearest place to one that a walker can stand at, `reach` metres off at most; `on`: on the ground that this
   * other place is on. */
  near(time: Time, [x, z]: Spot, reach: number, on?: Spot | null): Spot | null {
    const only = on && this.ground(time, on), [streets, courts] = only ? [only, only] : this.bits[time], { cell, x0, z0 } = this, ci = Math.floor((x - x0) / cell), cj = Math.floor((z - z0) / cell);
    if (this.open(streets, ci, cj) || this.open(courts, ci, cj)) return [x, z];
    let best: Spot | null = null, bd = reach;
    for (let r = 1; r * cell <= bd + cell; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i += Math.abs(j) === r ? 1 : 2 * r) {
      if (!this.open(streets, ci + i, cj + j) && !this.open(courts, ci + i, cj + j)) continue;
      const q: Spot = [x0 + (ci + i + 0.5) * cell, z0 + (cj + j + 0.5) * cell], d = Math.hypot(q[0] - x, q[1] - z);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }

  /** Whether the map covers a place at all: outside it, only the walls themselves say. */
  holds([x, z]: Spot) {
    return x > this.x0 && z > this.z0 && x < this.x0 + this.w * this.cell && z < this.z0 + this.h * this.cell;
  }

  /** Places along the map's edge, five metres apart, that one can stand at. */
  edge(time: Time): Spot[] {
    const { cell, x0, z0, w, h } = this, [streets, courts] = this.bits[time], step = Math.max(1, Math.round(5 / cell)), out: Spot[] = [];
    const add = (i: number, j: number) => { if (this.open(streets, i, j) || this.open(courts, i, j)) out.push([x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell]); };
    for (let i = 1; i < w; i += step) { add(i, 1); add(i, h - 2); }
    for (let j = 1; j < h; j += step) { add(1, j); add(w - 2, j); }
    return out;
  }

  /** Whether one can walk straight from (just about) one place to another. */
  clear(time: Time, p: Spot, q: Spot) {
    const a = this.near(time, p, 0.8), c = this.near(time, q, 0.8);
    const b = a && this.ground(time, a);
    return !!b && !!c && this.straight(b, a, c);
  }

  private straight(b: Uint8Array, p: Spot, q: Spot) {
    const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / (this.cell / 2)) || 1;
    for (let k = 0; k <= n; k++) {
      if (!this.open(b, Math.floor((p[0] + ((q[0] - p[0]) * k) / n - this.x0) / this.cell), Math.floor((p[1] + ((q[1] - p[1]) * k) / n - this.z0) / this.cell))) return false;
    }
    return true;
  }

  /** The shortest way on foot from one place to the nearest of others, as the corners to walk by (the last is where it
   * ends); null if there is none near enough. `room`: how far round about it may go (m). */
  way(time: Time, from: Spot, to: Spot[], room = ROOM): Spot[] | null {
    const { cell, x0, z0 } = this, start = this.near(time, from, Math.max(1.2, cell * 1.5)), b = start && this.ground(time, start);
    if (b) to = to.filter((t) => this.ground(time, t) === b);
    if (!start || !b || !to.length) return null;
    if (to.length === 1 && this.straight(b, start, to[0])) return [to[0]];
    // The squares looked at: a box round both ends, with room to go round about.
    const xs = [from[0], ...to.map((t) => t[0])], zs = [from[1], ...to.map((t) => t[1])];
    const i0 = Math.max(0, Math.floor((Math.min(...xs) - room - x0) / cell)), i1 = Math.min(this.w - 1, Math.ceil((Math.max(...xs) + room - x0) / cell));
    const j0 = Math.max(0, Math.floor((Math.min(...zs) - room - z0) / cell)), j1 = Math.min(this.h - 1, Math.ceil((Math.max(...zs) + room - z0) / cell));
    const w = i1 - i0 + 1, h = j1 - j0 + 1, n = w * h;
    if (w < 1 || h < 1 || n > MOST * 4) return null;
    const at = ([x, z]: Spot) => (Math.floor((z - z0) / cell) - j0) * w + Math.floor((x - x0) / cell) - i0;
    const spot = (k: number): Spot => [x0 + ((k % w) + i0 + 0.5) * cell, z0 + (Math.floor(k / w) + j0 + 0.5) * cell];
    const goals = new Set(to.map(at)), one = to.length === 1 ? to[0] : null;
    // A*, straight and slantwise; the queue is a heap of [how far in all, square].
    const cost = new Float32Array(n).fill(Infinity), came = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    const keys: number[] = [], heap: number[] = [];
    const push = (k: number, f: number) => {
      let i = heap.length;
      while (i > 0) { const up = (i - 1) >> 1; if (keys[up] <= f) break; heap[i] = heap[up]; keys[i] = keys[up]; i = up; }
      heap[i] = k; keys[i] = f;
    };
    const pop = () => {
      const top = heap[0], k = heap.pop()!, f = keys.pop()!, m = heap.length;
      let i = 0;
      while (m) {
        let c = 2 * i + 1;
        if (c >= m) break;
        if (c + 1 < m && keys[c + 1] < keys[c]) c++;
        if (keys[c] >= f) break;
        heap[i] = heap[c]; keys[i] = keys[c]; i = c;
      }
      if (m) { heap[i] = k; keys[i] = f; }
      return top;
    };
    const left = (k: number) => { if (!one) return 0; const p = spot(k); return Math.hypot(p[0] - one[0], p[1] - one[1]) / cell; };
    const s = at(start);
    cost[s] = 0; push(s, left(s));
    let end = -1;
    for (let looked = 0; heap.length && looked < MOST; looked++) {
      const k = pop();
      if (done[k]) continue;
      done[k] = 1;
      if (goals.has(k)) { end = k; break; }
      const i = k % w, j = Math.floor(k / w);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const a = i + di, c = j + dj;
        if ((!di && !dj) || a < 0 || c < 0 || a >= w || c >= h || !this.open(b, a + i0, c + j0)) continue;
        // Not slantwise past a corner.
        if (di && dj && (!this.open(b, a + i0, j + j0) || !this.open(b, i + i0, c + j0))) continue;
        const o = c * w + a, f = cost[k] + (di && dj ? Math.SQRT2 : 1);
        if (f >= cost[o]) continue;
        cost[o] = f; came[o] = k; push(o, f + left(o));
      }
    }
    if (end < 0) return null;
    // The squares walked over, back to front; then only the corners that are needed.
    const line: Spot[] = [one ?? spot(end)];
    for (let k = came[end]; k >= 0 && k !== s; k = came[k]) line.push(spot(k));
    line.push(start);
    line.reverse();
    const out: Spot[] = [];
    for (let i = 0; i < line.length - 1; ) {
      let j = line.length - 1;
      while (j > i + 1 && !this.straight(b, line[i], line[j])) j = i + Math.max(1, Math.floor((j - i) * 0.8));
      out.push(line[j]); i = j;
    }
    return out;
  }
}
