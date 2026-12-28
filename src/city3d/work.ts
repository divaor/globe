// Who is at work outside the 3D city's walls, on each date of the farming year (Phase 4, step 4, docs/pompeii-3d-plan.md): in
// the fields, at the harbour, on the beaches, on the roads. As with the people of the town (day.ts) all of it is worked out
// from the clock alone, so that anyone's place at any moment can be told; country.ts gives bodies to those near the camera.
// Nothing of three.js here: scripts/test/work.mjs tries it on the real land.
//
// What it rests on. The work of each half month: Columella, On Agriculture 11.2. Vines are pruned in winter once the morning's
// cold is off them (11.2.6), dug in the heat only early and late (11.2.55); by the coast the corn is in by the end of July
// (11.2.54), the grapes in the second half of September (11.2.67). Reapers hold the stalks in the left hand and cut them half way
// up (Varro 1.50); a ploughman never makes a furrow longer than 120 feet, nor stops in the middle of one, and has a voice and
// a rod, not a goad (Columella 2.2.25-28). Porters with a jar on the shoulder, a clerk with his tablet at the foot of the plank:
// two reliefs from Portus, a century and more later. Pompeii's own sack-carriers backed men for office (CIL IV 274, 497).
// In winter the sea was closed to all but the bold (Vegetius 4.39). Who works in which field is by chance.
import type { Clip } from './gait';
import type { WorkRole } from './roles';
import { REACH, ROWS, across, back, field, type Crop } from './fields';
import { QUAY, ROADS, SEA, VILLAS, chance, smooth } from './site';
import { reaped, type DateId } from './seasons';

export type Spot = [number, number];
/** What somebody holds; and what they carry on the shoulder. */
export type Tool = 'hoe' | 'sickle' | 'knife' | 'staff' | 'rod' | 'tablet' | 'broom';
export type Burden = 'amphora' | 'sack' | 'grapes' | 'sheaf' | 'jug';
type Hours = [number, number][];

/** Somebody at work. `how`: they stay at a place; go from one place to the next, so long at each, and back again; go to and fro
 * between two ends, laden one way; or come along a road and are gone. */
export interface Hand {
  id: number; role: WorkRole; kind: string; clip: Clip; how: 'stay' | 'steps' | 'round' | 'road' | 'day'; p: Spot[];
  /** which way they face at work (null: the way they went) */ yaw: number | null; /** m/s */ speed: number;
  /** seconds at each place, or at each end, or till the next comes along */ every: number; phase: number;
  /** the hours they are there, as the town counts them (seasons.ts) */ hours: Hours;
  tool?: Tool; burden?: Burden; /** laden on the way back, not out */ home?: boolean; /** a basket stands beside them */ basket?: boolean; /** what they sit on is this high (m) */ stool?: number;
  /** how high the ground is at each place over the group's own level (null: where the land or a floor is) */ high?: (number | null)[];
  /** keeps this far to the right of the line, once past its first few places */ aside?: number;
  /** a whole day indoors, one thing after the other (how: 'day'; tenants.ts) */ day?: Tenant;
}
/** What somebody is at indoors, as their card tells it (folk-cards.ts). */
export type Say = 'asleep' | 'rest' | 'eat' | 'cook' | 'sew' | 'sweep' | 'window' | 'write' | 'talk' | 'play' | 'wash' | 'pray' | 'stand' | 'guests' | 'out';
/** A place with its height: x, z, y. */
export type High = [number, number, number];
/** One thing in a day indoors: the way there from the last (up and down the stairs too), and what they do there till they go on to the
 * next. */
export interface Act {
  /** when they leave the last place (s after midnight) */ from: number; way: High[];
  /** where they then are, if that is a step off the way's end: on a bed, on a stool */ at: High; yaw: number; clip: Clip; say: Say; tool?: Tool; /** carried on the way there */ burden?: Burden;
  /** in the street, or further off: not to be seen */ out?: boolean;
}
export interface Tenant { id: string; house: string; acts: Act[]; /** one of the lives that can be followed (lives.ts), in their room */ life?: string }
/** Two oxen, the plough and the man behind it, up and down a strip of field. */
export interface Team { at: Spot; /** along the furrows */ dir: Spot; /** half a furrow (m) */ half: number; laps: number; hours: Hours; phase: number; seed: number }
/** Animals at grass: sheep, or oxen let out. */
export interface Flock { at: Spot; dir: Spot; n: number; kind: 'ewe' | 'ox'; hours: Hours; seed: number; roam: number; /** a dog with them, here */ dog?: Spot }
/** A boat with a man at the oars, round and round. */
export interface Boat { round: Spot[]; speed: number; phase: number; hours: Hours; id: number; /** the water's height, if not the bay's of AD 79 */ y?: number }
/** Things that only stand there: planks from ship to quay ([from, to] with their heights), a trough for treading. */
export interface Prop { what: 'plank' | 'vat' | 'baskets' | 'stool' | 'mat'; a: Spot; b: Spot; ha: number; hb: number; /** there only then */ hours?: Hours }
/** Those who work together: near enough to each other to be shown or not as one. */
export interface Gang { key: string; at: Spot; r: number; hands: Hand[]; team?: Team; flock?: Flock; boat?: Boat; props?: Prop[]; /** on built ground: looked up in the meshes, from this height (m) */ level?: number; /** indoors: seen only from this near (m) */ near?: number; /** their lamps: x, z, the flame's height, the hours they burn */ lamps?: { at: High; hours: Hours }[] }

const TAU = Math.PI * 2;
const dist = (a: Spot, b: Spot) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** Turned from one place to another, as the figures count it (0: +z, south). */
export const facing = (a: Spot, b: Spot) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const lines = new WeakMap<Spot[], number[]>();
/** How far along a line each of its corners is. */
function along(p: Spot[]) { let c = lines.get(p); if (!c) { c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + dist(p[i - 1], p[i])); lines.set(p, c); } return c; }

/** Where somebody is `t` seconds after midnight. */
export interface Now { x: number; z: number; /** null: wherever the ground is */ y: number | null; yaw: number | null; /** going, at so many m/s */ go: number; laden: boolean; here: number; /** of a day indoors: what they are at or on their way to, and how they move */ act?: Act; clip?: Clip }
export function handAt(h: Hand, t: number, out: Now = { x: 0, z: 0, y: null, yaw: null, go: 0, laden: false, here: 1 }): Now {
  const { p } = h, high = h.high ?? [], u = t + h.phase;
  const place = (i: number) => { out.x = p[i][0]; out.z = p[i][1]; out.y = high[i] ?? null; out.go = 0; };
  if (h.day) return dayAt(h.day.acts, h.speed, t, out);
  out.here = 1; out.laden = false; out.yaw = h.yaw;
  if (h.how === 'stay' || p.length < 2) { place(0); return out; }
  if (h.how === 'steps') {
    // There and back again: 0, 1, 2, 1, 0 ...
    const n = 2 * p.length - 2, k = Math.floor(u / h.every), at = (j: number) => { const m = ((j % n) + n) % n; return m < p.length ? m : n - m; };
    const a = at(k - 1), b = at(k), L = dist(p[a], p[b]), s = (u - k * h.every) * h.speed;
    if (s >= L) { place(b); return out; }
    const f = s / L;
    out.x = p[a][0] + (p[b][0] - p[a][0]) * f; out.z = p[a][1] + (p[b][1] - p[a][1]) * f; out.y = null;
    // (A step or two is taken as they work.)
    out.go = L > 0.7 ? h.speed : 0;
    if (L > 0.7) out.yaw = facing(p[a], p[b]);
    return out;
  }
  const c = along(p), L = c[c.length - 1], trip = L / h.speed, whole = h.how === 'road' ? trip + h.every : 2 * (trip + h.every), w = ((u % whole) + whole) % whole;
  let s: number, dir = 1;
  if (h.how === 'road') {
    if (w >= trip) { place(p.length - 1); out.here = 0; return out; }
    s = w * h.speed; out.laden = !!h.burden; out.here = Math.min(1, s / 1.5, (L - s) / 1.5);
  } else if (w < h.every) { place(0); out.laden = false; return out; } else if (w < h.every + trip) { s = (w - h.every) * h.speed; out.laden = !h.home; } else if (w < 2 * h.every + trip) { place(p.length - 1); out.yaw = h.yaw === null ? null : facing(p[p.length - 2], p[p.length - 1]); return out; } else { s = L - (w - 2 * h.every - trip) * h.speed; dir = -1; out.laden = !!h.home; }
  let i = 1;
  while (i < p.length - 1 && c[i] < s) i++;
  const f = (s - c[i - 1]) / (c[i] - c[i - 1] || 1), dx = (p[i][0] - p[i - 1][0]) / (c[i] - c[i - 1] || 1), dz = (p[i][1] - p[i - 1][1]) / (c[i] - c[i - 1] || 1);
  // To the right of the way they go: with z south, right of (dx, dz) is (-dz, dx).
  const free = high.findIndex((q, k) => k > 0 && (q ?? null) === null), from = free < 0 ? (high.length ? L : 0) : c[Math.max(0, free - 1)], by = (h.aside ?? 0) * dir * smooth(from, from + 1.2, s) * smooth(L, L - 1.5, s);
  out.x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f - dz * by; out.z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f + dx * by;
  const ya = high[i - 1] ?? null, yb = high[i] ?? null;
  out.y = ya !== null && yb !== null ? ya + (yb - ya) * f : null;
  out.go = h.speed; out.yaw = Math.atan2(dx * dir, dz * dir);
  if (h.burden === undefined) out.laden = false;
  return out;
}
/** How long it takes to sit or lie down, or to get up again (s); how much further a metre up or down the stairs is than one on the flat. */
const SETTLE = 1.1, CLIMB = 1.7;
const far = (a: High, b: High) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), effort = (a: High, b: High) => Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] - a[2]) * CLIMB);
const settling = (a: High, b: High) => (far(a, b) > 0.05 ? SETTLE : 0);
/** How long the way to something takes, with getting up from the last and sitting down (s). */
export const wayTakes = (last: Act, a: Pick<Act, 'way' | 'at'>, speed: number) => settling(last.at, a.way[0]) + a.way.reduce((n, p, i) => n + (i ? effort(a.way[i - 1], p) : 0), 0) / speed + settling(a.way[a.way.length - 1], a.at);
/** Where somebody is in a day indoors, `t` seconds after midnight. */
export function dayAt(acts: Act[], speed: number, t: number, out: Now): Now {
  let i = acts.length - 1;
  while (i > 0 && acts[i].from > t) i--;
  const a = acts[i], last = acts[i ? i - 1 : acts.length - 1], { way } = a, end = way[way.length - 1], put = (p: High, q: High, f: number) => { out.x = p[0] + (q[0] - p[0]) * f; out.z = p[1] + (q[1] - p[1]) * f; out.y = p[2] + (q[2] - p[2]) * f; };
  let s = t - a.from;
  out.here = 1; out.go = 0; out.laden = false; out.yaw = a.yaw; out.act = a; out.clip = a.clip;
  // The first thing of the day goes on from the last of the day before.
  if (i) {
    const up = settling(last.at, way[0]);
    if (s < up) { put(last.at, way[0], smooth(0, up, s)); out.yaw = last.yaw; out.clip = 'stand'; return out; }
    s = (s - up) * speed;
    for (let k = 1; k < way.length; k++) {
      const p = way[k - 1], q = way[k], l = effort(p, q);
      if (s < l) { put(p, q, s / l); out.yaw = Math.atan2(q[0] - p[0], q[1] - p[1]); out.go = speed; out.laden = !!a.burden; out.clip = out.laden ? 'carry' : 'walk'; return out; }
      s -= l;
    }
    s /= speed;
    const down = settling(end, a.at);
    if (s < down) { put(end, a.at, smooth(0, down, s)); return out; }
  }
  put(a.at, a.at, 0);
  if (a.out) out.here = 0;
  return out;
}
/** Whether it is the time of day for it. */
export const atWork = (hours: Hours, hour: number) => hours.some(([a, b]) => hour >= a && hour < b);

// ================================================================== the plough
/** How wide the turn at the end of a furrow is (its radius, m), how far the next furrow lies from the last, and the oxen's pace
 * (m/s); how far behind the yoke the share cuts and the man walks. */
export const TURNING = 2.4, FURROW = 0.42, PACE = 0.66, SHARE = 2.75, MAN = 3.75;
/** Where a team's yoke is (or what comes so far behind it), and which way it goes there. */
export function teamAt(m: Team, t: number, behind = 0): { x: number; z: number; dx: number; dz: number; s: number } {
  const A = 2 * m.half, R = TURNING, P = 2 * A + 2 * Math.PI * R, s = (t + m.phase) * PACE - behind, lap = Math.floor(s / P), q = s - lap * P, side: Spot = [m.dir[1], -m.dir[0]];
  // Each time round a little further across the field, and back again after so many laps; the move is made in the turns.
  const over = (l: number) => { const n = 2 * m.laps, k = ((l % n) + n) % n; return (k <= m.laps ? k : n - k) * FURROW - (m.laps * FURROW) / 2; };
  let a: number, b: number, ha: number, hb: number, by = over(lap);
  if (q < A) { a = -m.half + q; b = -R; ha = 1; hb = 0; } else if (q < A + Math.PI * R) { const k = (q - A) / R; a = m.half + R * Math.sin(k); b = -R * Math.cos(k); ha = Math.cos(k); hb = Math.sin(k); } else if (q < 2 * A + Math.PI * R) { a = m.half - (q - A - Math.PI * R); b = R; ha = -1; hb = 0; } else { const k = (q - 2 * A - Math.PI * R) / R; a = -m.half - R * Math.sin(k); b = R * Math.cos(k); ha = -Math.cos(k); hb = -Math.sin(k); by += (over(lap + 1) - by) * smooth(0, Math.PI, k); }
  return { x: m.at[0] + m.dir[0] * a + side[0] * (b + by), z: m.at[1] + m.dir[1] * a + side[1] * (b + by), dx: m.dir[0] * ha + side[0] * hb, dz: m.dir[1] * ha + side[1] * hb, s };
}

// ================================================================== animals at grass
/** Where one of a flock is: it eats at one place for half a minute, then goes on a step or two with the others. */
export function beastAt(f: Flock, i: number, t: number): { x: number; z: number; yaw: number; go: number } {
  const c = (k: number) => chance(i, k, f.seed), gap = f.kind === 'ox' ? 3.4 : 1.3, T = 20 + 22 * c(1), u = t + 60 * c(2), k = Math.floor(u / T), ring = gap * Math.sqrt(i + 0.6), a = i * 2.399963;
  const spot = (n: number): Spot => { const d = f.roam * Math.sin((n * T) / 900 + f.seed), j = 0.24 * gap; return [f.at[0] + f.dir[0] * d + Math.cos(a) * ring + (chance(i, n, f.seed + 7) - 0.5) * 2 * j, f.at[1] + f.dir[1] * d + Math.sin(a) * ring + (chance(i, n, f.seed + 8) - 0.5) * 2 * j]; };
  const p = spot(k - 1), q = spot(k), L = dist(p, q), v = f.kind === 'ox' ? 0.5 : 0.42, s = Math.min(L, (u - k * T) * v), yaw = facing(p, q);
  return { x: p[0] + ((q[0] - p[0]) * s) / (L || 1), z: p[1] + ((q[1] - p[1]) * s) / (L || 1), yaw, go: s < L ? v : 0 };
}

// ================================================================== the fields
/** The working day, and the days of the great heat, which leave out its middle. */
const DAY: Hours = [[6.7, 11.7], [12.8, 16.9]], HEAT: Hours = [[6.3, 10.6], [14.1, 17.2]], WARM: Hours = [[8.5, 11.7], [12.7, 16.5]], EARLY: Hours = [[6.3, 8.9], [15.3, 17.2]], LIGHT: Hours = [[6.6, 17]];
const MEN = ['worker', 'porter', 'worker', 'porter', 'old'], ALL = ['worker', 'woman', 'porter', 'girl', 'woman', 'boy', 'worker'];

/** How the fields are worked on a date: of the fields of a crop, the share where somebody is at it. */
type Kind = 'prune' | 'dig' | 'pick' | 'hoe' | 'weed' | 'reap' | 'plough' | 'olives' | 'fruit' | 'garden' | 'sheep' | 'oxen';
const WORK: Record<DateId, Partial<Record<Crop, [Kind, number][]>>> = {
  january: { vines: [['prune', 0.55]], wheat: [['hoe', 0.35]], fallow: [['sheep', 0.35]], olives: [['olives', 0.6]], orchard: [['prune', 0.3]], cabbage: [['garden', 0.6]], onions: [['garden', 0.5]], salad: [['garden', 0.5]], pasture: [['sheep', 0.6], ['oxen', 0.15]] },
  april: { vines: [['dig', 0.45]], wheat: [['weed', 0.35]], ploughed: [['plough', 0.8]], fallow: [['sheep', 0.35]], orchard: [['dig', 0.3]], cabbage: [['garden', 0.7]], onions: [['garden', 0.6]], salad: [['garden', 0.6]], pasture: [['sheep', 0.65], ['oxen', 0.15]] },
  july: { vines: [['dig', 0.25]], wheat: [['reap', 1]], stubble: [['reap', 1]], ploughed: [['plough', 0.5]], orchard: [['fruit', 0.35]], cabbage: [['garden', 0.7]], onions: [['garden', 0.6]], salad: [['garden', 0.6]], pasture: [['sheep', 0.2], ['oxen', 0.3]] },
  september: { vines: [['pick', 0.7]], stubble: [['sheep', 0.3]], ploughed: [['plough', 0.4]], orchard: [['fruit', 0.6]], cabbage: [['garden', 0.6]], onions: [['garden', 0.5]], salad: [['garden', 0.6]], pasture: [['sheep', 0.35], ['oxen', 0.2]] },
  october: { vines: [['pick', 0.14]], stubble: [['sheep', 0.35]], ploughed: [['plough', 0.8]], orchard: [['fruit', 0.35]], cabbage: [['garden', 0.6]], onions: [['garden', 0.5]], salad: [['garden', 0.5]], pasture: [['sheep', 0.5], ['oxen', 0.15]] },
};

/** Those at work in the field a place lies in, if any; `at`: what stands at a place on that date. */
export function fieldGang(x: number, z: number, date: DateId, at: (x: number, z: number) => Crop): Gang | null {
  const f = field(x, z), [i, j] = f.id, c = (k: number) => chance(i * 7 + k, j, 40), r = (k: number, m: number) => chance(i * 31 + k, j * 17 + m, 41);
  const dirU = back(1, 0) as Spot, dirV = back(0, 1) as Spot, P = (a: number, b: number): Spot => [f.mid[0] + dirU[0] * a + dirV[0] * b, f.mid[1] + dirU[1] * a + dirV[1] * b];
  const id = (n: number) => ((i + 200) * 401 + (j + 200)) * 16 + n, key = `f${i},${j}`, up = Math.atan2(dirV[0], dirV[1]), over = Math.atan2(dirU[0], dirU[1]);
  // A part of the field where the crop is whole, tried here and there; so wide and so long.
  const clear = (crops: Crop[], w: number, l: number, tries = 9): Spot | null => {
    for (let k = 0; k < tries; k++) {
      const a = (r(k, 1) - 0.5) * Math.max(0, f.w - w - 6), b = (r(k, 2) - 0.5) * Math.max(0, f.long - l - 6);
      let ok = true;
      for (let u = -1; u <= 1 && ok; u += 0.5) for (let v = -1; v <= 1 && ok; v += 0.25) if (!crops.includes(at(...P(a + (u * w) / 2, b + (v * l) / 2)))) ok = false;
      if (ok) return [a, b];
    }
    return null;
  };
  const hand = (n: number, role: WorkRole, clip: Clip, p: Spot[], more: Partial<Hand>, kinds = MEN): Hand => ({ id: id(n), role, kind: kinds[Math.floor(r(n, 3) * kinds.length)], clip, how: p.length > 1 ? 'steps' : 'stay', p, yaw: 0, speed: 0.8, every: 9, phase: 900 * r(n, 4), hours: DAY, ...more });
  const gang = (m: Spot, rad: number, more: Partial<Gang>): Gang => ({ key, at: P(...m), r: rad, hands: [], ...more });

  // The field's own crop: that of the place asked about.
  const crop = at(x, z), jobs = WORK[date][crop];
  if (!jobs) return null;
  let t = c(1), job: Kind | null = null;
  for (const [k, share] of jobs) { if (t < share) { job = k; break; } t -= share; }
  if (!job) return null;
  if (job === 'reap') {
    // Those who reap stand in a line where the corn still is; behind them it is bound and set up.
    const cut = reaped(f) - f.long / 2, wide = Math.min(f.w - 12, 26);
    if (reaped(f) <= 0 || reaped(f) >= f.long || wide < 9) return null;
    for (let k = 0; k < 7; k++) {
      const a0 = (r(k, 5) - 0.5) * (f.w - wide - 8), n = Math.min(8, Math.floor(wide / 2.7)), row = Array.from({ length: n }, (_, m) => a0 + (m - (n - 1) / 2) * 2.7);
      if (!row.every((a) => at(...P(a, cut + 2.8)) === 'wheat' && at(...P(a, cut - 3.2)) === 'stubble')) continue;
      const hands = row.map((a, m) => hand(m, 'reaper', 'reap', [0, 1, 2, 3].map((q) => P(a - 0.75 + q * 0.5, cut - 0.55)), { yaw: up, every: 7 + 2 * r(m, 6), speed: 0.35, tool: 'sickle', hours: HEAT }));
      for (let m = 0; m < 3; m++) hands.push(hand(10 + m, 'binder', 'pick', [0, 1, 2].map((q) => P(a0 + (m - 1) * wide * 0.3 + (q - 1) * wide * 0.1, cut - 5.5 - 2.5 * r(m, 7 + q))), { yaw: up + 2 * r(m, 8), every: 24, hours: HEAT }, ALL));
      // (Between two of them, back to where the sheaves are set up.)
      hands.push(hand(14, 'binder', 'stand', [P(a0 - wide * 0.15, cut - 4), P(a0 - wide * 0.15, cut - 22)], { how: 'round', burden: 'sheaf', yaw: null, every: 9, speed: 0.95, aside: 0.12, hours: HEAT }));
      return gang([a0, cut - 6], wide / 2 + 14, { hands });
    }
    return null;
  }
  if (job === 'plough') {
    // 120 feet: 35.5 m.
    const m = clear([crop], 15, 46);
    if (!m) return null;
    const hours = date === 'july' ? HEAT : DAY, team: Team = { at: P(...m), dir: dirV, half: 16, laps: 14, hours, phase: 5000 * c(3), seed: id(0) };
    return gang(m, 27, { team, hands: [hand(1, 'ploughman', 'plough', [P(...m)], { tool: 'rod', hours })] });
  }
  if (job === 'sheep' || job === 'oxen') {
    const n = job === 'oxen' ? 3 + Math.floor(3 * c(4)) : 13 + Math.floor(12 * c(4)), m = clear(crop === 'stubble' ? ['stubble'] : crop === 'fallow' ? ['fallow'] : ['pasture'], 16, 34);
    if (!m) return null;
    const flock: Flock = { at: P(...m), dir: dirV, n, kind: job === 'oxen' ? 'ox' : 'ewe', hours: LIGHT, seed: 50 + Math.floor(900 * c(5)), roam: 8, ...(job === 'sheep' ? { dog: P(m[0] + 7.6, m[1] + 3) } : {}) };
    return gang(m, 24, { flock, hands: [hand(1, 'shepherd', c(6) < 0.35 ? 'sit' : 'lean', [P(m[0] + 8.5, m[1] + 1)], { yaw: over + Math.PI, tool: 'staff', hours: LIGHT, ...(c(6) < 0.35 ? { stool: 0.4, tool: undefined } : {}) }, ['worker', 'old', 'boy'])] });
  }
  // Along the rows of vines: a worker stands in the gap, turned to the row, and goes on from vine to vine.
  const rowAt = (m: Spot, n: number) => { const [u] = across(...P(...m)), k = Math.floor(u / ROWS.vines.gap) + n; return (k + 0.5) * ROWS.vines.gap; };
  const vineAt = (m: Spot, n: number) => { const [, v] = across(...P(...m)), k = Math.floor(v / ROWS.vines.step) + n; return (k + 0.5) * ROWS.vines.step; };
  if (crop === 'vines') {
    const m = clear(['vines'], 14, 24);
    if (!m) return null;
    if (job === 'dig') {
      // The earth between the rows turned over with the hoe, backwards down the gap.
      const hands = [0, 1, 2, 3].map((n) => { const u = rowAt(m, n - 2) + ROWS.vines.gap / 2, v = vineAt(m, -3 + Math.floor(5 * r(n, 9))); return hand(n, 'digger', 'hoe', Array.from({ length: 9 }, (_, q) => back(u, v + q * 0.55) as Spot), { yaw: up, every: 7.5, speed: 0.3, tool: 'hoe', hours: date === 'july' ? EARLY : DAY }); });
      return gang(m, 13, { hands });
    }
    const side = (n: number, q: number, u: number): Spot => back(u + 0.66, vineAt(m, q) + 0.12 * (n % 3)) as Spot, prune = job === 'prune', many = prune ? 5 : date === 'october' ? 3 : 7;
    const hands = Array.from({ length: many }, (_, n) => { const u = rowAt(m, (n % 5) - 2), q0 = -7 + Math.floor(n / 5) * 8 + Math.floor(3 * r(n, 9)); return hand(n, prune ? 'pruner' : 'vintager', prune ? 'prune' : 'pick', Array.from({ length: 6 }, (_, q) => side(n, q0 + q, u)), { yaw: over + Math.PI, every: 17 + 9 * r(n, 10), speed: 0.7, ...(prune ? { tool: 'knife' as Tool, hours: WARM } : { basket: true }) }, prune ? MEN : ALL); });
    // The full baskets go down the row to the way between the fields, where a cart can come.
    if (!prune) for (let n = 0; n < (date === 'october' ? 1 : 3); n++) { const u = rowAt(m, n * 2 - 2) + ROWS.vines.gap / 2 + 0.4, v = vineAt(m, 0); hands.push(hand(10 + n, 'grapes', 'pick', [back(u, v) as Spot, back(u, v + (f.long / 2 - m[1]) * 0.9 + 1.5) as Spot], { how: 'round', yaw: null, every: 11, speed: 0.95, burden: 'grapes', aside: 0.18 })); }
    return gang(m, 16, { hands });
  }
  if (job === 'olives' || job === 'fruit' || job === 'prune' || job === 'dig') {
    const gap = crop === 'olives' ? 9.2 : 6.6, m = clear([crop], gap * 2, gap * 2.4);
    if (!m) return null;
    // Round the trees, which stand in rows (land.mjs), each worker at one, going round its crown.
    const [cu, cv] = across(...P(...m)), tree = (a: number, b: number): Spot => back((Math.floor(cu / gap) + a + 0.5) * gap, (Math.floor(cv / gap) + b + 0.5) * gap) as Spot, R = crop === 'olives' ? 1.95 : 1.45;
    const hands: Hand[] = [];
    for (let n = 0; n < (job === 'dig' ? 3 : 5); n++) {
      const q = tree((n % 3) - 1, Math.floor(n / 3)), a0 = r(n, 11) * TAU, ring = [0, 1, 2, 3].map((k): Spot => [q[0] + Math.cos(a0 + k * 0.75) * R, q[1] + Math.sin(a0 + k * 0.75) * R]), low = job === 'olives' && n % 2 === 1;
      const h = job === 'dig' ? hand(n, 'digger', 'hoe', ring, { tool: 'hoe', every: 21, speed: 0.5 }) : job === 'prune' ? hand(n, 'pruner', 'pluck', ring, { tool: 'knife', every: 31, speed: 0.6, hours: WARM }) : hand(n, job === 'olives' ? 'olives' : 'plucker', low ? 'pick' : 'pluck', ring, { every: 26 + 9 * r(n, 12), speed: 0.6, basket: true, hours: date === 'july' ? HEAT : date === 'january' ? WARM : DAY }, ALL);
      // (Turned to the tree at the place each one starts from: the others are a little to either side of it.)
      h.yaw = facing(ring[1], q);
      hands.push(h);
    }
    return gang(m, gap * 2 + 3, { hands });
  }
  // Corn hoed in January and weeded in April; beds of vegetables, dug and watered.
  const garden = job === 'garden', m = clear(garden ? ['cabbage', 'onions', 'salad'] : ['wheat'], 10, 16);
  if (!m) return null;
  const hoeing = job !== 'weed', hands = Array.from({ length: garden ? 2 : 4 }, (_, n) => hand(n, garden ? 'gardener' : hoeing ? 'digger' : 'weeder', hoeing ? 'hoe' : 'pick', Array.from({ length: 8 }, (_, q) => P(m[0] + (garden ? (n - 0.5) * 5.1 : (n - 1.5) * 2.4), m[1] + q * 0.6 - 2 + 1.4 * r(n, 13))), { yaw: up, every: hoeing ? 8 : 12, speed: 0.35, ...(hoeing ? { tool: 'hoe' as Tool } : {}), hours: date === 'july' ? EARLY : date === 'january' ? WARM : DAY }, garden ? ALL : MEN));
  if (garden) hands.push(hand(5, 'gardener', 'pick', [P(m[0] + 1.6, m[1] - 7), P(m[0] + 1.6, m[1] + 6)], { how: 'steps', yaw: over, every: 19, speed: 0.8, basket: true }, ALL));
  return gang(m, 13, { hands });
}

/** The same for a whole field, by its middle: a road, a house or the town's wall may take that, so by the first crop found from there
 * outwards. */
export function gangAt(mid: { x: number; z: number }, date: DateId, at: (x: number, z: number) => Crop): Gang | null {
  const f = field(mid.x, mid.z), u = back(1, 0), v = back(0, 1);
  for (const b of [0, 0.22, -0.22, 0.4, -0.4]) for (const a of [0, 0.25, -0.25]) {
    const x = mid.x + u[0] * a * f.w + v[0] * b * f.long, z = mid.z + u[1] * a * f.w + v[1] * b * f.long;
    if (at(x, z) !== 'none') return fieldGang(x, z, date, at);
  }
  return null;
}

/** The fields within so many metres of a place, each once. */
export function* fieldsNear(x: number, z: number, R: number): Generator<{ key: string; x: number; z: number }> {
  const seen = new Set<string>(), step = 22;
  for (let a = -R; a <= R; a += step) for (let b = -R; b <= R; b += step) {
    if (a * a + b * b > R * R || Math.abs(x + a) > REACH || Math.abs(z + b) > REACH) continue;
    const f = field(x + a, z + b), key = f.id.join();
    if (seen.has(key)) continue;
    seen.add(key);
    yield { key, x: f.mid[0], z: f.mid[1] };
  }
}

// ================================================================== the harbour, the beaches, the roads, the farms
/** What the harbour's builder says of it (port.json): the ships at the quay and where nets hang, x east, y north. */
export interface Port { ships?: [number, number, number, number][]; nets?: [number, number][] }
const flip = ([x, y]: Spot): Spot => [x, -y];

export function scenes(date: DateId, port: Port): Gang[] {
  const out: Gang[] = [], winter = date === 'january', DECK = SEA.then + QUAY + 0.15;
  let n = 0;
  const hand = (role: WorkRole, clip: Clip, p: Spot[], more: Partial<Hand> = {}, kinds = MEN): Hand => { n++; return { id: 9_000_000 + n, role, kind: kinds[Math.floor(chance(n, 3, 60) * kinds.length)], clip, how: p.length > 1 ? 'round' : 'stay', p, yaw: 0, speed: 0.9, every: 5, phase: 700 * chance(n, 4, 60), hours: DAY, ...more }; };

  // ---- The quay. Each ship has a plank over its rail, half way between the hatch and the deckhouse aft.
  (port.ships ?? []).slice(0, 4).forEach(([sx, sy, a, L], k) => {
    if (winter && k !== 2) return; // (the sea is closed: only what comes down the river)
    const B = L * 0.31, D = L * 0.17, x = sx - Math.cos(a) * 0.15 * L, edge = sy > -470 ? -445 : -487, deck = SEA.then + 0.38 * D, rail = SEA.then + 0.6 * D + 0.06, side = sy + (B / 2) * 0.97;
    const pile: Spot = ([[-205, -434.4], [-80.5, -476.2], [38, -475], [131, -476]] as Spot[])[k], load: Burden = k % 2 ? 'amphora' : 'sack', out_ = k % 2 === 1;
    const p = [[x, sy + B * 0.12], [x, side], [x, edge + 0.55], [x, edge + 3.2], pile].map((q) => flip(q as Spot)), high = [deck, rail, DECK + 0.05, null, null], speed = 0.86, every = 4;
    const cycle = 2 * (along(p)[4] / speed + every), busy = (2 * along(p)[2]) / speed + every, many = Math.max(2, Math.min(5, Math.floor(cycle / (busy + 4)))), first = 300 * chance(k, 1, 61);
    const hands = Array.from({ length: many }, (_, i) => hand('docker', i % 2 ? 'stand' : 'stand', p, { high, speed, every, burden: load, home: out_, yaw: null, aside: 0.42, phase: first + (cycle * i) / many }, ['porter', 'worker', 'porter']));
    hands.push(hand('clerk', 'tally', [flip([x + 1.9, edge + 3])], { yaw: facing(flip([x + 1.9, edge + 3]), flip([x, edge + 1])), tool: 'tablet' }, ['citizen', 'worker']));
    hands.push(hand('sailor', 'stand', [flip([x + Math.cos(a) * 0.5, sy - B * 0.24])], { yaw: 0.6 + k, high: [deck] }, ['worker']));
    const plank = (i: number): Prop => ({ what: 'plank', a: p[i], b: p[i + 1], ha: high[i]!, hb: high[i + 1]! });
    out.push({ key: `ship${k}`, at: flip([x, edge + 4]), r: 18, hands, props: [plank(0), plank(1)], level: DECK });
  });
  // Others along it, and two pairs in talk before the taverns.
  const quay: Spot[] = [[-119, -479.5], [-40, -478.6], [60, -479.4], [90, -478.4], [97, -476.4], [111, -476.4], [118, -478.4], [176, -479.6]].map((q) => flip(q as Spot));
  const walkers = Array.from({ length: winter ? 3 : 7 }, (_, i) => hand(i % 3 === 0 ? 'docker' : 'sailor', 'stand', i % 2 ? quay : [...quay].reverse(), { how: 'road', every: 20, speed: 0.95 + 0.2 * chance(i, 5, 61), aside: 0.9, burden: i % 3 ? undefined : i % 2 ? 'sack' : 'amphora', phase: i * 61, hours: LIGHT }, ['worker', 'porter', 'citizen', 'old']));
  const pair = (x: number, y: number, yaw: number, role: WorkRole, kinds: string[]) => [hand(role, 'talk', [flip([x, y])], { yaw, hours: LIGHT }, kinds), hand(role, 'listen', [flip([x + 0.95 * Math.sin(yaw), y - 0.95 * Math.cos(yaw)])], { yaw: yaw + Math.PI, hours: LIGHT }, kinds)];
  out.push({ key: 'quay', at: flip([30, -479]), r: 155, hands: [...walkers, ...pair(150, -466.5, 1.2, 'sailor', ['worker', 'citizen']), ...pair(118, -481, 2.6, 'sailor', ['citizen', 'old'])], level: DECK });
  // Two boats on the lagoon, rowed between the ships.
  const oval = (x: number, y: number, a: number, b: number, turn: number) => Array.from({ length: 40 }, (_, i): Spot => { const k = (i / 40) * TAU, u = Math.cos(k) * a, v = Math.sin(k) * b; return flip([x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)]); });
  ([[-70, -543, 30, 15, 0.1], [28, -548, 26, 14, -0.15], [-185, -521, 30, 14, 0.1]] as const).forEach(([x, y, a, b, turn], i) => {
    if (winter && i === 1) return;
    const h = hand('boatman', 'scull', [flip([x, y])], { hours: LIGHT }, ['worker', 'old']);
    out.push({ key: `boat${i}`, at: flip([x, y]), r: Math.max(a, b) + 4, hands: [h], boat: { round: oval(x, y, a, b, turn), speed: 0.95 + 0.12 * i, phase: 100 * i, hours: LIGHT, id: h.id } });
  });

  // ---- The beaches: nets on their poles, somebody mending each.
  (port.nets ?? []).forEach(([x, y], i) => {
    const hands = [hand('netmender', 'mend', [flip([x + 1.05, y + 0.4])], { yaw: -Math.PI / 2, stool: 0.4, hours: LIGHT }, ['old', 'worker', 'worker'])];
    if (i % 2) hands.push(hand('netmender', i % 3 ? 'mend' : 'stand', [flip([x + 1.15, y - 1.7])], { yaw: -Math.PI / 2, ...(i % 3 ? { stool: 0.4 } : {}), hours: LIGHT }, ['worker', 'boy', 'girl']));
    out.push({ key: `net${i}`, at: flip([x, y]), r: 4, hands });
  });

  // ---- The roads: people coming to town and going home.
  const road = (id: string, to: number) => ROADS.find((r) => r.id === id)!.line.slice(0, to) as Spot[];
  const travel = (key: string, line: Spot[], many: number, level?: number, aside = 1.05) => {
    const L = along(line)[line.length - 1], back_ = [...line].reverse(), trip = L / 0.95;
    // (In step with each other: spread over the time one of them takes.)
    const hands = Array.from({ length: many }, (_, i) => hand('traveller', 'stand', i % 2 ? line : back_, { how: 'road', every: 25, speed: 0.95 + 0.14 * (chance(i, 7, 62) - 0.5), aside: aside + 0.4 * (chance(i, 8, 62) - 0.5), phase: ((i + 0.5 * chance(i, 9, 62)) * trip) / (many / 2), burden: ([undefined, 'sack', undefined, undefined, 'grapes', undefined, undefined] as const)[i % 7], hours: LIGHT }, ['worker', 'woman', 'porter', 'citizen', 'old', 'veiled', 'boy']));
    const mid = line[Math.floor(line.length / 2)];
    out.push({ key, at: mid, r: Math.max(...line.map((q) => dist(q, mid))) + 4, hands, ...(level !== undefined ? { level } : {}) });
  };
  travel('tombs', [...road('tombs', 5), ...road('superior', 9)], 24, 0, 1.2);
  travel('tombs-west', road('tombs', 9).slice(4), 6, 0, 1.2);
  travel('marina', road('marina', 5), 8);
  travel('stabiae', [...road('stabiae', 4), [240, 430], [186, 466]], 12);
  // At the tomb of Naevoleia Tyche, and on the way there: a family with something for the dead.
  const tomb = flip([-749.8, 264.3]), before: Spot[] = [[-748.6, 270.4], [-747.6, 269.9], [-749.7, 270.9]].map((q) => flip(q as Spot));
  out.push({ key: 'mourners', at: before[0], r: 3, hands: [['matron'], ['veiled'], ['girl']].map((k, i) => hand('mourner', i ? 'stand' : 'listen', [before[i]], { yaw: facing(before[i], tomb), hours: [[8, 11], [14, 16.5]] }, k)), level: 0 });

  // ---- The farm at Villa Regina, and the yard of the Mysteries.
  const inside = (v: keyof typeof VILLAS) => (a: number, b: number): Spot => { const { at, turn } = VILLAS[v], c = Math.cos(turn), s = Math.sin(turn); return flip([at[0] + a * c - b * s, at[1] + a * s + b * c]); };
  const G = inside('regina'), level = -8.15, turnTo = (a: Spot, b: Spot) => facing(a, b), farm: Hand[] = [], props: Prop[] = [];
  const at = (role: WorkRole, clip: Clip, a: number, b: number, la: number, lb: number, more: Partial<Hand> = {}, kinds = MEN) => farm.push(hand(role, clip, [G(a, b)], { yaw: turnTo(G(a, b), G(la, lb)), hours: LIGHT, ...more }, kinds));
  at('farmhand', 'sweep', 12.4, 12.4, 16, 12.4, {}, ['woman', 'old']);
  if (date === 'september' || date === 'october') {
    // Must into the jars in the yard, or the new wine looked after there.
    at('farmhand', 'pick', 14.2, 6.1, 14.6, 4.8);
    at('steward', 'tally', 16.4, 7.4, 14.6, 5.4, { tool: 'tablet' }, ['citizen']);
  } else if (date === 'january') { at('farmhand', 'mend', 17.7, 11.9, 14, 11.9, { stool: 0.4 }); at('farmhand', 'mend', 16.5, 12.6, 14, 11.4, { stool: 0.4 }); } else at('farmhand', 'counter', 17.4, 12.1, 14, 12.1, {}, ['woman', 'worker']);
  if (date === 'september') {
    // (On the treading floor, a step up beside the press.)
    const step = level + 0.47;
    props.push({ what: 'vat', a: G(8.4, 15.4), b: G(10.4, 15.4), ha: step, hb: step });
    for (const q of [8.85, 9.95]) at('treader', 'tread', q, 15.4, q + 12, 15.4, { high: [step + 0.04] }, ['worker', 'porter']);
    farm.push(hand('grapes', 'pick', [G(-6, 9.5), G(-2.4, 14), G(2, 20)], { burden: 'grapes', yaw: null, every: 8, aside: 0.4 }));
  }
  out.push({ key: 'regina', at: G(14, 10), r: 24, hands: farm, props, level });
  const M = inside('misteri'), yard: Hand[] = [];
  const put = (role: WorkRole, clip: Clip, a: Spot, look: Spot, more: Partial<Hand> = {}, kinds = MEN) => yard.push(hand(role, clip, [M(...a)], { yaw: turnTo(M(...a), M(...look)), hours: LIGHT, ...more }, kinds));
  // (Under the colonnade round its court.)
  put('steward', 'talk', [24.6, 14.1], [24.6, 13], {}, ['citizen']); put('farmhand', 'listen', [24.6, 13], [24.6, 14.1]);
  put('farmhand', 'sweep', [35.6, 17], [35.6, 13], {}, ['woman', 'worker']);
  out.push({ key: 'misteri', at: M(28, 15), r: 12, hands: yard, level: 0 });
  return out;
}

/** The carts and pack animals on the road past the tombs and on towards Vesuvius: that way (x east, z south), from the gate. */
export function upRoad(): Spot[] {
  const a = ROADS.find((r) => r.id === 'tombs')!.line, b = ROADS.find((r) => r.id === 'superior')!.line;
  return [...a.slice(0, 5), ...b.slice(1, 12)] as Spot[];
}
