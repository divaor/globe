// Who is at work in Ostia besides those of the streets and shops (Phase 6, step 4, docs/pompeii-3d-plan.md): porters between the
// ships on the Tiber and the landing, clerks and sailors, boatmen on the river, merchants before the offices of the Square of the
// Guilds, people resting in the baths, the firemen in their barracks and on their rounds by night, and the people upstairs (tenants.ts). As outside Pompeii's walls
// (work.ts) all of it goes by the clock alone; country.ts gives bodies to those near the camera. Nothing of three.js here:
// scripts/test/ostia-life.mjs tries it on the town's own files.
//
// What it rests on. Porters with a sack on the shoulder on a barge's gangway, a clerk among them: the painting of the "Isis
// Geminiana" from a tomb on the Via Laurentina. The firemen, a detachment from Rome for four months at a time: their barracks behind
// the Baths of Neptune. Who stands where, and when, is made up.
import type { Clip } from './gait';
import type { WorkRole } from './roles';
import { chance } from './site';
import { tenantScenes } from './tenants';
import { facing, type Burden, type Gang, type Hand, type Prop, type Spot } from './work';

/** A ship at the landing, as scripts/data/city3d/ostia/quay.mjs has it, in plan metres: which way it points, how long and broad it
 * is, which way the landing is (n) and the bank runs (d), how far from its middle to the landing's edge, how high its deck and
 * rail are, how far along (d) its plank is. */
export interface Berth { kind: 'ship' | 'barge' | 'boat'; load: 'amphora' | 'sack'; at: Spot; ang: number; L: number; B: number; n: Spot; d: Spot; edge: number; deck: number; rail: number; plank: number }
/** What the scenes need of the town's file. */
export interface OstiaPlan {
  ships?: Berth[]; /** how high the landing is (m) */ landing?: number; /** along it, clear of the ships' goods; and places on the river, with the way it runs */ bank?: Spot[][]; ferries?: [number, number, number][]; /** cranes: the foot, the hook */ cranes?: [number, number, number, number][];
  rooms?: string[]; houses?: { h?: string; o: Spot; f: Spot; l: Spot; r: number[][] }[]; streets: { name: string; lines: Spot[][] }[];
}

const LIGHT: [number, number][] = [[5.3, 11.6], [13.2, 18.6]], DAY: [number, number][] = [[6, 18]], TAU = Math.PI * 2;
const flip = ([x, y]: Spot): Spot => [x, -y];

export function ostiaScenes(town: OstiaPlan): Gang[] {
  const out: Gang[] = [], water = -3, low = town.landing ?? -1.75;
  let n = 0;
  const hand = (role: WorkRole, clip: Clip, p: Spot[], more: Partial<Hand> = {}, kinds = ['worker', 'porter', 'worker', 'old']): Hand => { n++; return { id: 9_500_000 + n, role, kind: kinds[Math.floor(chance(n, 3, 70) * kinds.length)], clip, how: p.length > 1 ? 'round' : 'stay', p, yaw: 0, speed: 0.9, every: 5, phase: 700 * chance(n, 4, 70), hours: LIGHT, ...more }; };
  const long = (p: Spot[]) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };
  /** Two in talk, a step apart (plan metres; which way the first one looks). */
  const pair = (at: Spot, ang: number, role: WorkRole, kinds: string[], hours = DAY): Hand[] => {
    const a = flip(at), b = flip([at[0] + 0.95 * Math.cos(ang), at[1] + 0.95 * Math.sin(ang)]), yaw = facing(a, b);
    return [hand(role, 'talk', [a], { yaw, hours }, kinds), hand(role, 'listen', [b], { yaw: yaw + Math.PI, hours }, kinds)];
  };

  // ---- The ships: what came by sea goes ashore, what goes up to Rome goes into the barges.
  (town.ships ?? []).forEach((s, k) => {
    if (s.kind === 'boat') return;
    const P = (a: number, b: number): Spot => [s.at[0] + s.d[0] * a + s.n[0] * b, s.at[1] + s.d[1] * a + s.n[1] * b], x = s.plank, side = (s.B / 2) * 0.97, way = x < 0 ? 1 : -1;
    const p = [P(x, side * 0.25), P(x, side), P(x, s.edge + 0.5), P(x, s.edge + 2.6), P(x + 2.4, s.edge + 4.3)].map(flip), high = [s.deck, s.rail, low + 0.05, null, null], speed = 0.86, every = 4;
    const cycle = 2 * (long(p) / speed + every), busy = (2 * long(p.slice(0, 3))) / speed + every, many = Math.max(2, Math.min(5, Math.floor(cycle / (busy + 4)))), load: Burden = s.load;
    const hands = Array.from({ length: many }, (_, i) => hand('docker', 'stand', p, { high, speed, every, burden: load, home: s.kind === 'barge', yaw: null, aside: 0.42, phase: 300 * chance(k, 1, 71) + (cycle * i) / many }, ['porter', 'worker', 'porter']));
    const desk = flip(P(x - 1.9 * way, s.edge + 2.7));
    hands.push(hand('clerk', 'tally', [desk], { yaw: facing(desk, p[2]), tool: 'tablet' }, ['citizen', 'worker']));
    hands.push(hand(s.kind === 'barge' ? 'boatman' : 'sailor', 'stand', [flip(P(x + (s.kind === 'barge' ? 1.6 : 0.6) * way, -s.B * 0.24))], { yaw: 0.6 + k, high: [s.deck], hours: DAY }, ['worker']));
    const plank = (i: number): Prop => ({ what: 'plank', a: p[i], b: p[i + 1], ha: high[i]!, hb: high[i + 1]! });
    out.push({ key: `ship${k}`, at: p[3], r: 14, hands, props: [plank(0), plank(1)], level: low });
  });
  // Along the landing, up and down; some of them with a load of their own.
  (town.bank ?? []).forEach((line, k) => {
    const l = line.map(flip), L = long(l), many = Math.round(L / 26);
    if (L < 20) return;
    out.push({ key: `bank${k}`, at: l[Math.floor(l.length / 2)], r: L / 2 + 6, level: low, hands: Array.from({ length: many }, (_, i) => hand((['sailor', 'docker', 'boatman', 'merchant'] as const)[i % 4], 'stand', i % 2 ? l : [...l].reverse(), { how: 'road', every: 14, speed: 0.92 + 0.2 * chance(i, 5, 72), aside: 0.5, burden: i % 4 === 1 ? (i % 8 === 1 ? 'sack' : 'amphora') : undefined, phase: ((i + 0.4 * chance(i, 6, 72)) * (L / 0.95 + 14)) / many, hours: DAY }, i % 4 === 3 ? ['citizen'] : ['worker', 'porter', 'worker', 'old'])) });
  });
  // At the cranes: one at the rope, one who looks how it goes.
  (town.cranes ?? []).forEach(([x, y, tx, ty], k) => {
    const L = Math.hypot(tx - x, ty - y) || 1, u: Spot = [(tx - x) / L, (ty - y) / L], at = (a: number, b: number): Spot => flip([x + u[0] * a - u[1] * b, y + u[1] * a + u[0] * b]), hook = flip([tx, ty]);
    out.push({ key: `crane${k}`, at: at(0, 0), r: 6, level: 0, hands: [hand('docker', 'look', [at(-0.3, 1.5)], { yaw: facing(at(-0.3, 1.5), hook) }), hand('docker', 'counter', [at(-1.9, -0.7)], { yaw: facing(at(-1.9, -0.7), at(0, 0)) })] });
  });
  // The river: boats rowed to and fro.
  (town.ferries ?? []).forEach(([x, y, ang], i) => {
    const c = Math.cos(ang), s = Math.sin(ang), a = 26 + 8 * chance(i, 1, 73), b = 9 + 3 * chance(i, 2, 73), round = Array.from({ length: 40 }, (_, k): Spot => { const t = (k / 40) * TAU, u = Math.cos(t) * a, v = Math.sin(t) * b; return flip([x + u * c - v * s, y + u * s + v * c]); });
    const h = hand('boatman', 'scull', [flip([x, y])], { hours: DAY }, ['worker', 'old']);
    out.push({ key: `ferry${i}`, at: flip([x, y]), r: a + 4, hands: [h], boat: { round, speed: 0.92 + 0.14 * chance(i, 3, 73), phase: 90 * i, hours: DAY, id: h.id, y: water } });
  });

  // ---- The Square of the Guilds: merchants, shippers' men and clerks in the walk before the offices.
  // (Those that open on the walk, not the few whose door is at the back.)
  const court0: Spot = [226, 253], offices = (town.houses ?? []).filter((h) => h.h === 'corporations' && (h.o[0] - court0[0]) * h.f[0] + (h.o[1] - court0[1]) * h.f[1] > 0).flatMap((h) => h.r.filter((r) => (town.rooms?.[r[0]] ?? '').startsWith('office')).map((r): { at: Spot; into: number } => { const d = r[1] - 1.9, q = (r[3] + r[4]) / 2; return { at: [h.o[0] + h.f[0] * d + h.l[0] * q, h.o[1] + h.f[1] * d + h.l[1] * q], into: Math.atan2(h.f[1], h.f[0]) }; }));
  const mid = offices.reduce((a, o) => [a[0] + o.at[0] / offices.length, a[1] + o.at[1] / offices.length] as Spot, [0, 0] as Spot);
  if (offices.length) out.push({ key: 'guilds', at: flip(mid), r: 80, level: 0, hands: offices.flatMap((o, i) => {
    if (i % 5 === 1 || i % 7 === 4) return [];
    const front = o.into + Math.PI, side = front + Math.PI / 2;
    // At his table in the office, or in the doorway with somebody.
    if (i % 3 === 0) { const c = flip([o.at[0] + Math.cos(o.into) * 2, o.at[1] + Math.sin(o.into) * 2]); return [hand('clerk', 'tally', [c], { yaw: facing(c, flip(o.at)), tool: 'tablet', hours: DAY }, ['citizen', 'worker'])]; }
    return pair(o.at, side + (chance(i, 8, 74) - 0.5) * 0.8, i % 3 === 1 ? 'merchant' : 'sailor', i % 3 === 1 ? ['citizen', 'citizen', 'old'] : ['worker', 'citizen']);
  }) });

  // ---- The baths, clothed: before and after, in the yard for exercise and the cold rooms.
  const OPEN: [number, number][] = [[7.4, 19]];
  out.push({ key: 'neptune', at: flip([326, 285]), r: 26, level: 0, hands: [...pair([323, 284], 0.4, 'bather', ['worker', 'citizen'], OPEN), ...pair([331, 271], 2.2, 'bather', ['worker', 'old'], OPEN), ...pair([315, 279], 1.2, 'bather', ['citizen', 'worker'], OPEN),
    ...[0, 1, 2].map((i) => hand('bather', 'stand', ([[336, 262], [314, 293]] as Spot[]).map((q) => flip([q[0] + i * 1.4, q[1] + i * 0.8])), { speed: 1.15, every: 3 + 5 * i, hours: OPEN, yaw: null }, ['worker', 'citizen', 'worker'])), hand('bather', 'sit', [flip([340, 270])], { yaw: 2, stool: 0.4, hours: OPEN }, ['old'])] });
  out.push({ key: 'forumbaths', at: flip([98, -20]), r: 14, level: 0, hands: [...pair([92.2, -25.6], 0.8, 'bather', ['citizen', 'worker'], OPEN), ...pair([101.5, -18.4], 2.4, 'bather', ['worker', 'old'], OPEN), hand('bather', 'look', [flip([96.4, -21.5])], { yaw: 2.4, hours: OPEN }, ['worker'])] });

  // ---- The firemen: drawn up in their court in the morning, in talk after that; by night in pairs through the streets.
  const court: Spot = [310.4, 321.9], across: Spot = [0.859, 0.511], row = (i: number): Spot => flip([court[0] - 3.2 + i * 1.1 * across[0], court[1] - 5 + i * 1.1 * across[1]]), chief = flip([court[0] - 1.2, court[1] - 1.8]);
  out.push({ key: 'firemen', at: flip(court), r: 18, level: 0, hands: [hand('fireman', 'talk', [chief], { yaw: facing(chief, row(3)), hours: [[6, 8.5]] }, ['citizen']), ...Array.from({ length: 7 }, (_, i) => hand('fireman', i % 3 === 1 ? 'listen' : 'stand', [row(i)], { yaw: facing(row(3), chief), hours: [[6, 8.5]] }, ['worker', 'porter'])),
    ...pair([court[0] + 6, court[1] + 1.5], 1, 'fireman', ['worker', 'porter'], [[8.6, 19.4]]), ...pair([court[0] - 8, court[1] - 3], 2.6, 'fireman', ['worker', 'porter'], [[8.6, 19.4]]), hand('fireman', 'sweep', [flip([court[0] + 1, court[1] + 6])], { yaw: 0.8, hours: [[8.6, 11], [16, 18]] }, ['worker'])] });
  const main = town.streets.filter((s) => s.name === 'Decumano Massimo').flatMap((s) => s.lines).filter((l) => l.length > 5);
  main.forEach((line, k) => {
    const l = line.map(flip), L = long(l), pairs = Math.max(1, Math.round(L / 260));
    // (The two of a pair side by side: the same way, a step to each side.)
    out.push({ key: `watch${k}`, at: l[Math.floor(l.length / 2)], r: L / 2 + 6, level: 0, hands: Array.from({ length: pairs * 2 }, (_, i) => hand('fireman', 'stand', (i >> 1) % 2 ? l : [...l].reverse(), { how: 'road', every: 30, speed: 0.82, aside: i % 2 ? 1.6 : 2.4, phase: (i >> 1) * (L / 0.82 + 30) / pairs, hours: [[20.2, 24], [0, 4.4]] }, ['worker', 'porter'])) });
  });
  // ---- Those who live upstairs, and the lodging house's guests.
  out.push(...tenantScenes());
  return out;
}
