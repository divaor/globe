// People in the 3D city: in AD 79 the townspeople, each with a day of their own (day.ts, crowd.ts); today visitors, in
// small groups behind a guide and on their own, while the site is open. Who they are, what they wear and how they move are
// folk.ts, wear.ts and gait.ts (Phase 3; simple figures from v0.82.0 to v0.87.0); this file brings them in and says where
// today's go.
import { addAnimals } from './animals';
import { countryOf79 } from './country';
import { townOf79, townsDay } from './crowd';
import { SPEED } from './day';
import { basins, beside, clearOf, type Block } from './detour';
import { Folk, type Look, type Who } from './folk';
import type { Clip } from './gait';
import { THEN, NOW, PEOPLE, loadBin, type City3DView, type XY } from './viewer';
import { Lane, feet, pick, rng, turnTo, weighted, type Feet, type Rand } from './walkers';
import { PEOPLE_NOW, wearNow } from './wear';

/** A plan line moved sideways by `d` metres (left of its direction for d > 0), as three.js points. */
function offset(line: XY[], d: number): [number, number][] {
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    return [p[0] + nx * d, -(p[1] + ny * d)];
  });
}

/** Someone on their way along the pavements. */
interface Walker { who: Who; lane: Lane; s: number; dir: number; speed: number; pace: number; stop: number; /** out from this share of the day's fullest on (0 to 1) */ from: number;
  /** a step to one side of the lane's middle, so that they don't all walk in one file */ aside: number;
  group?: { lead: Walker; off: number; side: number } }

export async function addPeople(view: City3DView) {
  if (!view.plan) return;
  const picture = Folk.picture(4), light = view.townLight!;
  picture.catch(() => { /* said below */ });
  const settle = (folk: Folk, tick: (dt: number) => void, of: 'then' | 'now') => {
    for (const o of folk.objects) view.scene.add(o);
    view.folk[of] = folk;
    view.info.people += folk.people.length;
    view.tickers.push((dt) => {
      const e = view.info.epoch;
      if (e !== 'compare' && e !== of) return;
      tick(Math.min(dt, 0.1));
      folk.draw(view.camera, view.tier === 'light');
    });
  };
  const some = async (of: 'then' | 'now') => {
    const folk = await Folk.load(of, loadBin, picture, view.scans, light, (of === 'then' ? THEN : NOW) + PEOPLE);
    if (view.closed) return;
    if (of === 'now') { settle(folk, visitors(view, folk, rng(1979)), of); return; }
    const day = (view.day = await townsDay(view));
    if (view.closed) return;
    view.offerLives();
    // The animals, when they are here, before the people: a leader's place is then this frame's own.
    let beasts: ((dt: number) => void) | null = null;
    const crowd = townOf79(view, folk, day), country = view.town ? countryOf79(view, folk) : null;
    settle(folk, (dt) => { beasts?.(dt); crowd(dt); country?.(dt); }, of);
    addAnimals(view, folk, day).then((f) => { beasts = f; }, (e) => console.warn('no animals:', e));
  };
  // Those of the time on show, then the others.
  const first = view.info.epoch === 'now' ? 'now' : 'then';
  try { await some(first); await some(first === 'then' ? 'now' : 'then'); } catch (e) { console.warn('no people:', e); }
}

/** Both pavements of every street of the crossroads, and the middle of its main ones, for today's groups. */
function crossroads(view: City3DView) {
  const plan = view.plan!, walks: Lane[] = [], middles: Lane[] = [];
  for (const s of plan.streets) for (const l of s.lines) {
    if (l.length < 2) continue;
    const side = (s.c + s.f) / 2;
    for (const d of [side, -side]) { const ln = new Lane(offset(l, d), plan.floor); if (ln.len > 8) walks.push(ln); }
    if (s.cls === 'main') { const ln = new Lane(offset(l, 0), 0.02); if (ln.len > 8) middles.push(ln); }
  }
  // (Of a town without that square, the middle of its main streets.)
  if (!plan.streets.length) for (const s of view.town?.streets ?? []) if (s.cls === 'main') for (const l of s.lines) if (l.length > 1) { const ln = new Lane(offset(l, 0), 0.02); if (ln.len > 40) middles.push(ln); }
  const sum = walks.reduce((a, l) => a + l.len, 0);
  return { walks, middles, any: (r: Rand) => { let x = r() * sum; for (const l of walks) if ((x -= l.len) <= 0) return l; return walks[0]; } };
}

/** A city's open squares: ways across them, and places to stand about. */
function squares(view: City3DView, r: Rand) {
  const all = view.def.squares ?? [], y = view.town?.floor ?? 0.3;
  const spot = () => {
    const q = pick(r, all), dx = q.to[0] - q.from[0], dy = q.to[1] - q.from[1], L = Math.hypot(dx, dy), s = r(), t = (r() * 2 - 1) * q.half;
    return [q.from[0] + dx * s + (dy / L) * t, -(q.from[1] + dy * s - (dx / L) * t)] as [number, number];
  };
  return { any: all.length > 0, spot, y, way: () => {
    let a = spot(), b = spot();
    for (let k = 0; k < 20 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 30; k++) { a = spot(); b = spot(); }
    return new Lane([a, b], y);
  } };
}

const child = (kind: string) => kind === 'boy' || kind === 'girl' || kind === 'kid';

function walker(folk: Folk, r: Rand, kind: string, look: Look, lane: Lane): Walker {
  const who = folk.add(kind, look, child(kind) ? 0.86 + r() * 0.3 : 0.95 + r() * 0.1, r());
  who.clip = 'walk';
  return { who, lane, s: r() * lane.len, dir: r() < 0.5 ? 1 : -1, speed: (SPEED[kind] ?? 1) * (1 + r() * 0.35), pace: 1, stop: 0, from: r(), aside: (r() - 0.5) * 0.5 };
}

/** Everyone who walks, a step further. */
function step(folk: Folk, ws: Walker[], r: Rand, dt: number, ground: Feet, stones: readonly Block[]) {
  ground.frame();
  const you = ground.you();
  for (const w of ws) {
    const o = w.who;
    if (!o.on) continue;
    if (w.group) {
      // Today's groups: round their guide while she tells them something, else after her.
      const L = w.group.lead, q = L.lane.at(L.s - L.dir * w.group.off), x = q.x - q.dz * w.group.side, z = q.z + q.dx * w.group.side;
      const dx = x - o.x, dz = z - o.z, far = Math.hypot(dx, dz), go = Math.min(far, L.speed * 1.25 * dt);
      if (dt === 0 || far > 25) { o.x = x; o.z = z; o.yaw = Math.atan2(q.dx * L.dir, q.dz * L.dir); o.y = L.lane.y; } else if (far > 0.02) { o.x += (dx / far) * go; o.z += (dz / far) * go; }
      if (far > (L.stop > 0 ? 0.05 : 0.35) && dt > 0) { folk.doing(o, 'walk'); turnTo(o, Math.atan2(dx, dz), dt); } else if (L.stop > 0) {
        if (o.clip === 'walk') folk.doing(o, pick(r, ['stand', 'listen', 'look', 'photo', 'listen'] as Clip[]));
        turnTo(o, Math.atan2(L.who.x - o.x, L.who.z - o.z), dt);
      }
      folk.go(o, dt, dt > 0 ? go / dt : L.speed);
      continue;
    }
    if (w.stop > 0) {
      w.stop -= dt;
      if (w.stop <= 0) { folk.doing(o, 'walk'); w.pace = 0.2; }
      folk.go(o, dt, 0);
      continue;
    }
    w.pace = Math.min(1, w.pace + dt * 1.6);
    const v = w.speed * w.pace;
    w.s += w.dir * v * dt;
    if (w.s < 0 || w.s > w.lane.len) { w.dir = -w.dir; w.s = Math.max(0, Math.min(w.lane.len, w.s)); }
    const q = w.lane.at(w.s);
    let x = q.x - q.dz * w.aside * w.dir, z = q.z + q.dx * w.aside * w.dir;
    // Round you, if you stand in their way.
    if (you) {
      const ex = you.x - x, ez = you.z - z, along = Math.abs(ex * q.dx + ez * q.dz), side = ez * q.dx - ex * q.dz;
      if (along < 3.2 && Math.abs(side) < 0.95) {
        const by = (side > 0 ? -1 : 1) * (0.95 - Math.abs(side)) * Math.min(1, (3.2 - along) / 2);
        x -= q.dz * by; z += q.dx * by;
      }
    }
    // (Not into a fountain's stone.)
    const clear = o.lod < 2 ? beside([x, z], stones) : null;
    if (clear) [x, z] = clear;
    o.x = x; o.z = z;
    const y = ground.at(o, w.lane.y, q.dx * w.dir, q.dz * w.dir);
    o.y = dt > 0 && Math.abs(y - o.y) < 1 ? o.y + (y - o.y) * Math.min(1, dt * 9) : y;
    turnTo(o, Math.atan2(q.dx * w.dir, q.dz * w.dir), dt);
    folk.go(o, dt, v);
  }
}

/** How full the site is at an hour, against its fullest: open from 9 to 17 from 15 October on, the last let in at 15:30; two hours
 * longer from 16 March (`late`). */
const FULL: [number, number][] = [[9, 0], [9.25, 0.3], [10.5, 1], [14.75, 1], [15.75, 0.7], [16.6, 0.25], [16.95, 0]];
function fullness(at: number, late: number) {
  const h = at > 12 ? Math.max(12, at - late) : at;
  if (h <= FULL[0][0] || h >= FULL[FULL.length - 1][0]) return 0;
  const i = FULL.findIndex((q) => q[0] > h), [a, u] = FULL[i - 1], [b, v] = FULL[i];
  return u + ((v - u) * (h - a)) / (b - a);
}

/** Today: groups behind a guide in the main streets, stopping to be told things, and others on their own; nobody while the
 * site is closed. */
function visitors(view: City3DView, folk: Folk, r: Rand): (dt: number) => void {
  const X = crossroads(view), ws: Walker[] = [], leads: Walker[] = [], lanes = X.middles.length ? X.middles : X.walks, Q = squares(view, r);
  const one = () => { const k = weighted(r, PEOPLE_NOW); return [k, wearNow(r, k)] as const; };
  if (lanes.length) for (let g = 0; g < (Q.any ? 6 : 4); g++) {
    const lead = walker(folk, r, 'guide', wearNow(r, 'guide'), g < 4 ? lanes[g % lanes.length] : Q.way());
    lead.speed = 0.75; lead.aside = 0; lead.from = 0.05 + (0.9 * g) / 6;
    ws.push(lead); leads.push(lead);
    for (let k = 0; k < 6; k++) {
      const [n, l] = one(), w = walker(folk, r, n, l, lead.lane);
      w.from = lead.from;
      w.group = { lead, off: 1.3 + k * 0.5 + r() * 0.4, side: ((k % 3) - 1) * 0.75 + (r() - 0.5) * 0.3 };
      ws.push(w);
    }
  }
  if (X.walks.length) for (let k = 0; k < 10; k++) { const [n, l] = one(); ws.push(walker(folk, r, n, l, X.any(r))); }
  if (Q.any) for (let k = 0; k < 14; k++) { const [n, l] = one(); ws.push(walker(folk, r, n, l, Q.way())); }
  const town = around(view, folk, r, 45, () => one()), all = [...ws, ...town.ws], alone = all.filter((w) => !w.group && !leads.includes(w));
  const ground = feet(view, 'now'), stones = basins(view.town?.places ?? [], true);
  let seen = view.hourSet, first = true;
  /** Those who are there at this hour: at once when the slider jumps, else coming and going one by one. */
  const open = (dt: number) => {
    const full = fullness(view.hourNow, view.closes - 17), now = first || view.hourSet !== seen;
    seen = view.hourSet; first = false;
    for (const w of all) {
      const o = w.who, there = w.from < full;
      o.here = now ? Number(there) : Math.max(0, Math.min(1, o.here + (there ? dt : -dt) / 0.8));
      o.on = o.here > 0;
    }
  };
  step(folk, all, r, 0, ground, stones);
  return (dt) => {
    open(dt);
    town.gather();
    for (const l of leads) if (l.stop <= 0 && r() < dt / 14) { l.stop = 9 + r() * 12; folk.doing(l.who, 'talk'); }
    for (const l of leads) if (l.stop > 0) turnTo(l.who, Math.atan2(-l.lane.at(l.s).dx * l.dir, -l.lane.at(l.s).dz * l.dir), dt);
    for (const w of alone) if (w.stop <= 0 && w.pace >= 1 && r() < dt / 40) { w.stop = 4 + r() * 8; folk.doing(w.who, pick(r, ['photo', 'stand', 'photo'] as Clip[])); }
    step(folk, all, r, dt, ground, stones);
  };
}

/** Today's walkers on the whole town's pavements (v0.84.0), the excavated ones, always around where you look or walk; one
 * who falls far behind comes back on a street near you. */
function around(view: City3DView, folk: Folk, r: Rand, n: number, one: () => readonly [string, Look]): { ws: Walker[]; gather: () => void } {
  const town = view.town;
  if (!town?.walks?.length) return { ws: [], gather: () => { /* no one */ } };
  const inDug = (p: XY) => town.dug.some((ring) => { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside; } return inside; });
  const lanes: Lane[] = [], stones = basins(town.places, true);
  for (const w of town.walks) {
    if (w.line.length < 2 || !inDug(w.line[Math.floor(w.line.length / 2)])) continue;
    for (const d of [w.w, -w.w]) { const ln = new Lane(clearOf(offset(w.line, d), stones), town.floor); if (ln.len > 6) lanes.push(ln); }
  }
  if (!lanes.length) return { ws: [], gather: () => { /* no one */ } };
  // Places to start from, every 7 metres along every lane, by 40-metre cells.
  const CELL = 40, cells = new Map<string, { l: number; s: number }[]>();
  const key = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  lanes.forEach((L, l) => { for (let s = 2; s < L.len - 2; s += 7) { const q = L.at(s); if (view.inCrossroads([q.x, -q.z])) continue; const k = key(q.x, q.z); let a = cells.get(k); if (!a) cells.set(k, (a = [])); a.push({ l, s }); } });
  const place = (w: Walker, cx: number, cz: number, R: number, near = 0.3) => {
    for (let tries = 0; tries < 16; tries++) {
      const a = r() * Math.PI * 2, d = R * (near + (1 - near) * r()), list = cells.get(key(cx + Math.cos(a) * d, cz + Math.sin(a) * d));
      if (!list?.length) continue;
      const sm = list[Math.floor(r() * list.length)];
      w.lane = lanes[sm.l]; w.s = sm.s; w.dir = r() < 0.5 ? 1 : -1; w.stop = 0; w.who.clip = 'walk'; w.who.fade = 0;
      const q = w.lane.at(w.s);
      w.who.yaw = Math.atan2(q.dx * w.dir, q.dz * w.dir);
      return;
    }
  };
  const ws: Walker[] = [], f = view.focus();
  for (let i = 0; i < n; i++) { const [k, l] = one(), w = walker(folk, r, k, l, lanes[0]); place(w, f.x, f.z, 160, 0); ws.push(w); }
  let next = 0;
  return { ws, gather() {
    // Around where you are: nearer when walking, wider from high up. A few looked at each frame: those far behind come
    // back near you, out of the way ahead.
    const p = view.focus(), R = p.dist ? Math.max(70, Math.min(240, p.dist * 0.55)) : 75;
    for (let k = 0, moved = 0; k < 40 && moved < 5; k++) {
      const w = ws[next++ % ws.length];
      if (Math.hypot(w.who.x - p.x, w.who.z - p.z) > R * 1.3) { place(w, p.x, p.z, R, 0.45); moved++; }
    }
  } };
}
