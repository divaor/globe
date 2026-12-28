// AD 79's animals and carts, out in the streets (Phase 3, step 3, docs/pompeii-3d-plan.md). beast-day.ts knows where each of
// them is at any moment; here those near the camera are shown: carts with their pair of mules and the carter, on the box or
// walking beside; pack animals led by the halter; at the bakeries a blindfolded donkey and a man turning the mill; dogs in
// the streets, and the great houses' guard dogs on their chains. A cart stops for you if you stand in its way, and those
// behind it stop too; people on foot wait for it to pass (crowd.ts).
import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { LEADER, MULES, Road, along, countryTrips, dogAt, dogWay, dogs, milling, type Dog, type Load, type Trip } from './beast-day';
import { ROUND } from './beast-gait';
import { Beasts, GEAR, type Beast, type Gear } from './beasts';
import type { Day } from './day';
import type { Folk, RGB, Who } from './folk';
import { lightUp } from './materials';
import { PEOPLE, THEN, loadBin, type City3DView } from './viewer';
import { Lane, feet, pick, rng, turnTo } from './walkers';
import { wearThen } from './wear';
import { upRoad } from './work';

/** How many carts and pack animals are shown at once, on the full and the light tier. */
const ROOM = { full: [10, 18], light: [6, 10] };
/** Where the man at the mill stands, from its middle and from the bar (m), and how much he turns out from it. */
const PUSH = { out: 0.72, back: 0.6, turn: 0.15 };
/** A donkey's pace round the mill (m/s). */
const PACE = 0.74;
const COATS: Record<'ass' | 'mule' | 'dog', RGB[]> = {
  ass: [[0.165, 0.150, 0.136], [0.125, 0.112, 0.100], [0.200, 0.175, 0.145], [0.090, 0.062, 0.044], [0.060, 0.050, 0.044]],
  mule: [[0.075, 0.037, 0.021], [0.100, 0.062, 0.038], [0.052, 0.034, 0.024], [0.032, 0.026, 0.023], [0.150, 0.112, 0.072], [0.128, 0.118, 0.108]],
  dog: [[0.270, 0.160, 0.078], [0.200, 0.120, 0.060], [0.024, 0.021, 0.019], [0.110, 0.072, 0.045], [0.380, 0.330, 0.260], [0.140, 0.125, 0.110]],
};

/** What moves in the road: where it is, which way and how fast, and its box from there (m). */
interface Box { x: number; z: number; dx: number; dz: number; v: number; ahead: number; behind: number; half: number; late: boolean }
export interface Traffic {
  readonly boxes: Box[];
  /** Whether someone walking that way would walk into it within a moment. */
  inWay(x: number, z: number, dx: number, dz: number, v: number): boolean;
}

export interface Animals { beasts: Beasts; road: Road; dogs: Dog[]; traffic: Traffic; mills: { at: [number, number]; hours: [number, number] }[]; /** the longest it held the page up while the roads were worked out (ms) */ slowest: number }

interface Rig { trip: Trip | null; all: Beast[]; who: Who; rides: boolean; /** how far behind its time it is (s), held up by you */ late: number }

export async function addAnimals(view: City3DView, folk: Folk, day: Day): Promise<((dt: number) => void) | null> {
  const plan = view.plan!, town = view.town, def = view.def, roads = def.roads;
  const beasts = await Beasts.load(loadBin, view.scans, view.townLight!, THEN + PEOPLE);
  if (view.closed) return null;
  for (const o of beasts.objects) view.scene.add(o);
  const mills = [...(plan.mills ?? []), ...(town?.mills ?? [])], shops = [...plan.shops, ...(town?.shops ?? [])], streets = town ? town.streets.map((s) => ({ ...s, c: s.c ?? 2 })) : plan.streets;
  const fountains = (town?.places ?? []).filter((p) => p.kind === 'fountain' || p.kind === 'basin').map((p) => [p.at[0], -p.at[1]] as [number, number]);
  let slowest = 0, t0 = performance.now();
  const road = await new Road({
    streets, closed: roads?.closed ?? [], ends: roads?.ends ?? {}, quiet: roads?.quiet ?? [], apart: roads?.apart, gates: { country: roads?.country ?? [], harbour: roads?.harbour ?? [0, 0] },
    shops, bakeries: mills.map((m) => m.at), stones: [...(plan.stones ?? []), ...(town?.stones ?? [])], games: day.games.map((g) => g.p), fountains,
  }).makeSlowly(() => { slowest = Math.max(slowest, performance.now() - t0); return new Promise((r) => { setTimeout(() => { t0 = performance.now(); r(0); }); }); });
  if (view.closed) return null;
  const lying = (p: [number, number]) => !view.walkMap || !!view.walkMap.near('then', p, 0.12);
  // The great houses that one can walk into have a dog inside the door.
  const guarded = (town?.houses ?? []).filter((h) => h.h && h.r.length > 5).flatMap((h) => (h.doors ?? []).slice(0, 1).map((d) => ({ at: d, into: Math.atan2(h.f[1], h.f[0]) }))).slice(0, 14);
  const kennel = dogs(day.net, guarded, (def.squares ?? []).map((s) => [s.from[0] + 8, -s.from[1] - 14] as [number, number]), lying);
  const boxes: Box[] = [], traffic: Traffic = {
    boxes,
    inWay(x, z, dx, dz, v) {
      for (const b of boxes) {
        const ex = x - b.x, ez = z - b.z;
        if (ex > 9 || ex < -9 || ez > 9 || ez < -9) continue;
        const inside = (t: number, more: number) => { const px = ex + (dx * v - b.dx * b.v) * t, pz = ez + (dz * v - b.dz * b.v) * t, a = px * b.dx + pz * b.dz, c = px * b.dz - pz * b.dx; return a < b.ahead + more && a > -b.behind - more && Math.abs(c) < b.half + more; };
        // (Whoever is among the wheels already had better go on.)
        if (inside(0, 0.05)) return false;
        for (const t of [0.3, 0.8, 1.4, 2.1]) if (inside(t, 0.3)) return true;
      }
      return false;
    },
  };
  view.animals = { beasts, road, dogs: kennel, traffic, mills, slowest };
  view.info.animals = kennel.length + mills.length;
  return life(view, folk, view.animals, day);
}

function life(view: City3DView, folk: Folk, A: Animals, day: Day): (dt: number) => void {
  const { beasts, road } = A, { boxes } = A.traffic, floor = view.plan!.floor, ground = feet(view, 'then'), r = rng(1748), tail = rng(77);
  const someone = (part: NonNullable<Who['part']>, kinds: string[]) => { const k = pick(r, kinds), w = folk.add(k, wearThen(r, k), 0.96 + r() * 0.08, r()); w.on = false; w.here = 0; w.part = part; return w; };
  const gear = (...g: Gear[]): [number, number] => [GEAR[g[0] ?? 'none'], GEAR[g[1] ?? 'none']];

  // ---- The roads.
  const cart = (): Rig => ({ trip: null, all: [beasts.add('cart'), beasts.add('mule'), beasts.add('mule')], who: someone('driver', ['worker', 'porter', 'old']), rides: false, late: 0 });
  const pack = (): Rig => ({ trip: null, all: [beasts.add('ass'), beasts.add('mule')], who: someone('leader', ['porter', 'worker', 'worker', 'old']), rides: false, late: 0 });
  const carts = Array.from({ length: ROOM.full[0] }, cart), packs = Array.from({ length: ROOM.full[1] }, pack), rigs = [...carts, ...packs];
  for (const g of rigs) for (const b of g.all) b.on = false;
  // On the town's streets, and on the road that leads out past the tombs, whose height is the land's or that of its paving.
  const trips = [...road.trips, ...(view.def.outside && view.town ? countryTrips(upRoad()) : [])], heights = new Map<number, number>();
  const lie = (t: Trip, x: number, z: number) => {
    if (!t.hilly) return 0;
    const k = (Math.round(x / 0.8) + 4096) * 8192 + Math.round(z / 0.8) + 4096;
    let y = heights.get(k);
    if (y === undefined) { const land = view.landAt(x, z); y = view.info.outside ? view.groundAt(x, z, 'then', land + 1.2) ?? land : land; if (view.info.outside) heights.set(k, y); }
    return y;
  };
  const ropes = new Ropes(view), hand = new THREE.Vector3(), bit = new THREE.Vector3();
  /** A rope from a beast's halter to somebody's hand. */
  const lead = (m: Beast, w: Who, near: number) => {
    if (m.lod > 1 || m.here < 0.6) return;
    const k = m.scale * (beasts.names[m.kind] === 'mule' ? 1.16 : 1), nod = m.clip === 'walk' ? 0.02 * Math.cos(m.at * Math.PI * 4 - 1.1) : 0, s = Math.sin(m.yaw), c = Math.cos(m.yaw), sw = Math.sin(w.yaw), cw = Math.cos(w.yaw);
    bit.set(m.x + s * 0.93 * k, m.y + (0.98 - nod) * k, m.z + c * 0.93 * k);
    // (Held in the hand that is nearer, at the hip: left is (cos, -sin).)
    hand.set(w.x - sw * 0.02 + cw * 0.235 * near * w.scale, w.y + 0.80 * w.scale, w.z - cw * 0.02 - sw * 0.235 * near * w.scale);
    ropes.hang(bit, hand);
  };
  const holds: Record<Exclude<Load, null>, Gear> = { jars: 'jars', sacks: 'sacks', baskets: 'baskets', timber: 'timber' };
  const by = new Map<Trip, Rig>(), p = { x: 0, z: 0, dx: 0, dz: 0 }, q = { x: 0, z: 0, dx: 0, dz: 0 };
  const drop = (g: Rig) => { if (g.trip) by.delete(g.trip); g.trip = null; g.late = 0; g.who.on = false; for (const b of g.all) b.on = false; };
  const take = (g: Rig, t: Trip) => {
    g.trip = t; g.late = 0; by.set(t, g);
    const k = rng(t.id * 31 + 7), load = t.load ? holds[t.load] : 'none';
    if (t.kind === 'cart') {
      const [c, a, b] = g.all, coat = pick(k, COATS.mule);
      c.gear = gear('yoke', load); c.seed = k();
      for (const m of [a, b]) { m.coat = k() < 0.6 ? coat : pick(k, COATS.mule); m.gear = gear('yoke'); m.seed = k(); m.scale = 0.98 + k() * 0.04; }
      g.rides = t.seed < 0.5;
    } else {
      const ass = t.seed < 0.7;
      g.all[0].on = ass; g.all[1].on = !ass;
      const m = g.all[ass ? 0 : 1];
      m.coat = pick(k, ass ? COATS.ass : COATS.mule); m.pattern = ass && k() < 0.75 ? 1 : 0; m.gear = gear('pack', load); m.seed = k(); m.scale = ass ? 0.94 + k() * 0.12 : 0.93; m.card = 'pack';
      g.rides = false;
    }
    for (const b of g.all) { b.lod = 2; b.fade = 0; b.clip = b.kind === g.all[0].kind && t.kind === 'cart' ? 'roll' : 'walk'; }
    const kind = pick(k, ['worker', 'porter', 'worker', 'old']);
    folk.dress(g.who, kind, wearThen(k, kind), 0.96 + k() * 0.08);
    g.who.on = true; g.who.lod = 2; g.who.fade = 0; g.who.clip = g.rides ? 'drive' : 'walk';
  };
  /** Puts a turnout where it is, so far along its way at such a speed. */
  const set = (g: Rig, s: number, v: number, dt: number) => {
    const t = g.trip!, w = g.who, here = Math.max(0, Math.min(1, Math.min(s + (t.kind === 'cart' ? 2 : 1), t.way.len - s - 1) / 2.5)), going = v > 0.06;
    if (t.kind === 'cart') {
      const [c, a, b] = g.all;
      t.way.at(s, p); t.way.at(s + 2.36, q);
      const dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
      // (At the very ends of its way the cart follows straight behind.)
      c.x = q.x - ux * 2.36; c.z = q.z - uz * 2.36; c.y = 0.015 + lie(t, c.x, c.z); c.yaw = Math.atan2(ux, uz); c.at = s / beasts.stride(c, 'roll'); c.here = here; c.on = true;
      t.way.at(s + MULES, p);
      const hx = (p.dx + ux) / 2, hz = (p.dz + uz) / 2;
      for (const [m, side, off] of [[a, -1, 0], [b, 1, 0.41]] as const) {
        m.x = c.x + ux * MULES - uz * 0.46 * side; m.z = c.z + uz * MULES + ux * 0.46 * side; m.y = 0.015 + lie(t, m.x, m.z); m.yaw = Math.atan2(hx, hz); m.here = here; m.on = true;
        beasts.doing(m, going ? 'walk' : 'stand');
        if (going) m.at = s / beasts.stride(m, 'walk') + off;
        beasts.pass(m, dt);
      }
      if (g.rides) { w.x = c.x + ux * 0.92 + uz * 0.12; w.z = c.z + uz * 0.92 - ux * 0.12; w.y = c.y + 0.7; w.yaw = c.yaw; folk.doing(w, 'drive'); folk.go(w, dt, 0); } else {
        // At the left-hand mule's head, a hand on its bridle.
        w.x = c.x + ux * 2.85 + uz * 1.12; w.z = c.z + uz * 2.85 - ux * 1.12;
        w.yaw = Math.atan2(hx, hz); folk.doing(w, going ? 'walk' : 'stand'); folk.go(w, dt, v);
        const y = t.hilly ? lie(t, w.x, w.z) : ground.at(w, 0.02, hx, hz); w.y = Math.abs(y - w.y) > 1 || dt === 0 ? y : w.y + (y - w.y) * Math.min(1, dt * 7);
      }
      w.here = here;
      if (!g.rides) lead(a, w, -1);
      boxes.push({ x: c.x, z: c.z, dx: ux, dz: uz, v, ahead: 3.1, behind: 1.1, half: 0.95, late: g.late > 0 });
    } else {
      const m = g.all[0].on ? g.all[0] : g.all[1];
      t.way.at(s, p); t.way.at(s + 0.5, q);
      m.x = p.x; m.z = p.z; m.y = 0.02 + lie(t, p.x, p.z); m.yaw = Math.atan2(p.dx + q.dx, p.dz + q.dz); m.here = here;
      beasts.doing(m, going ? 'walk' : 'stand');
      if (going) m.at = s / beasts.stride(m, 'walk') + t.seed;
      beasts.pass(m, dt);
      t.way.at(s + LEADER, q);
      w.x = q.x; w.z = q.z; w.yaw = Math.atan2(q.dx, q.dz); w.here = here;
      if (going) folk.doing(w, 'walk'); else { folk.doing(w, 'stand'); }
      folk.go(w, dt, v);
      const y = t.hilly ? lie(t, w.x, w.z) : ground.at(w, 0.02, q.dx, q.dz); w.y = Math.abs(y - w.y) > 1 || dt === 0 ? y : w.y + (y - w.y) * Math.min(1, dt * 7);
      lead(m, w, 1);
      boxes.push({ x: p.x, z: p.z, dx: p.dx, dz: p.dz, v, ahead: 1.8, behind: 0.8, half: 0.5, late: g.late > 0 });
    }
  };
  /** How far ahead of a turnout something is, if it stands in its way: under `far` metres from its front. */
  const before = (b: Box, x: number, z: number, far: number, wide: number) => { const ex = x - b.x, ez = z - b.z, a = ex * b.dx + ez * b.dz - b.ahead, c = ex * b.dz - ez * b.dx; return a > -1.2 && a < far && Math.abs(c) < wide; };

  // ---- The mills.
  const turning = A.mills.map((m) => ({ m, stone: beasts.add('mill', undefined, { on: false }), ass: beasts.add('ass', pick(r, COATS.ass), { on: false, card: 'mill', pattern: r() < 0.7 ? 1 : 0, scale: 0.97 }), man: someone('miller', ['worker', 'porter']), way: r() * 6, at: [m.at[0], -m.at[1]] as [number, number], hours: milling(m.hours) }));
  const grind = (dt: number, hour: number, x: number, z: number) => {
    for (const t of turning) {
      const near = Math.hypot(t.at[0] - x, t.at[1] - z) < 110, open = hour > t.hours[0] - 0.3 && hour < t.m.hours[1] + 0.3, works = near && hour > t.hours[0] && hour < t.hours[1];
      t.stone.on = near; t.ass.on = near && open; t.man.on = works; t.man.here = works ? 1 : 0;
      if (!near) continue;
      if (works) t.way += PACE * dt;
      const yaw = t.way / ROUND, c = Math.cos(yaw), s = Math.sin(yaw), { stone, ass, man } = t;
      stone.x = t.at[0]; stone.z = t.at[1]; stone.y = floor; stone.yaw = yaw + Math.PI;
      ass.x = t.at[0] - c * ROUND; ass.z = t.at[1] + s * ROUND; ass.y = floor + 0.005; ass.yaw = yaw;
      ass.gear = gear(works ? 'mill' : 'none');
      beasts.doing(ass, works ? 'mill' : 'stand');
      if (works) ass.at = t.way / beasts.stride(ass, 'mill');
      beasts.pass(ass, dt);
      if (works) {
        // The man goes behind the bar on the other side, both hands on it: out along it, a step back from it, nearly square to it.
        const a = yaw + Math.PI, { out, back, turn } = PUSH, ca = Math.cos(a), sa = Math.sin(a);
        man.x = t.at[0] - ca * out - sa * back; man.z = t.at[1] + sa * out - ca * back; man.y = floor + 0.005; man.yaw = a - turn;
        folk.doing(man, 'push'); folk.go(man, dt, (PACE * Math.hypot(out, back)) / ROUND);
      }
    }
  };

  // ---- The dogs.
  const chain = new Chains(view), pets = A.dogs.map((d) => {
    const big = d.kind === 'mastiff', b = beasts.add(d.kind, pick(tail, COATS.dog), { on: false, card: d.chain ? 'guard' : 'dog', pattern: tail() < 0.55 ? 2 + tail() : 0, seed: tail(), scale: big ? 0.95 + tail() * 0.1 : 0.82 + tail() * 0.3 });
    if (d.chain || tail() < 0.25) b.gear = gear('collar');
    b.at = tail();
    return { d, b, i: -1, lane: null as Lane | null };
  });
  const walkTo = (d: Dog, i: number) => new Lane(dogWay(day.net, d, d.stays[i - 1], d.stays[i], day.plan.basins), floor);
  const roam = (dt: number, hour: number, x: number, z: number, R: number, you: { x: number; z: number } | null, now: boolean) => {
    for (const t of pets) {
      const { d, b } = t, { i, on } = dogAt(d, hour), st = d.stays[i];
      if (on < 0) {
        b.on = Math.hypot(st.p[0] - x, st.p[1] - z) < R;
        t.lane = null; t.i = i;
        if (!b.on) continue;
        // A guard dog is up as soon as anyone comes to the door.
        const far = you ? Math.hypot(you.x - st.p[0], you.z - st.p[1]) : Infinity, up = !!d.chain && far < 4.5;
        b.x = st.p[0]; b.z = st.p[1];
        turnTo(b, up ? Math.atan2(you!.x - b.x, you!.z - b.z) : st.yaw, now ? 0 : dt * 0.6);
        beasts.doing(b, up ? 'stand' : st.do);
        if (now) b.fade = 0;
      } else {
        if (t.i !== i || !t.lane) { t.i = i; t.lane = walkTo(d, i); }
        const s = Math.min(1, on / Math.max(1e-6, st.from - d.stays[i - 1].till)) * t.lane.len, g = t.lane.at(s);
        b.on = Math.hypot(g.x - x, g.z - z) < R;
        if (!b.on) continue;
        let aside = 0;
        if (you) { const ex = you.x - g.x, ez = you.z - g.z, a = Math.abs(ex * g.dx + ez * g.dz), c = ez * g.dx - ex * g.dz; if (a < 3 && Math.abs(c) < 0.9) aside = (c > 0 ? -1 : 1) * (0.9 - Math.abs(c)) * Math.min(1, (3 - a) / 2); }
        b.x = g.x - g.dz * aside; b.z = g.z + g.dx * aside;
        turnTo(b, Math.atan2(g.dx, g.dz), now ? 0 : dt);
        const clip = d.speed > 1.45 ? 'trot' : 'walk';
        beasts.doing(b, clip);
        b.at = s / beasts.stride(b, clip);
      }
      const y = d.chain ? floor : ground.at(b, floor);
      b.y = now || Math.abs(y - b.y) > 1 ? y : b.y + (y - b.y) * Math.min(1, dt * 9);
      beasts.pass(b, dt);
      if (d.chain && b.lod < 2) chain.hang(d.chain, floor, b);
    }
  };

  // ---- The cart before the tavern, its mules unyoked beside it.
  const T = view.def.tavern, still: Beast[] = [];
  if (T) {
    const [x, y] = T.at, dx = T.to[0] - x, dy = T.to[1] - y, L = Math.hypot(dx, dy), ux = dx / L, uz = -dy / L, yaw = Math.atan2(ux, uz), at = (a: number, right: number) => ({ x: x + ux * a - uz * right, z: -y + uz * a + ux * right, y: 0.015 });
    still.push(beasts.add('cart', undefined, { ...at(0, 0), yaw, gear: gear('pole', 'jars'), clip: 'roll', card: 'tavern' }),
      beasts.add('mule', COATS.mule[0], { ...at(3.55, 0.05), yaw: yaw + 1.25, clip: 'stand', at: 0.2, scale: 0.98, card: 'tavern' }), beasts.add('mule', COATS.mule[4], { ...at(0.3, -1.7), yaw: yaw + 0.12, clip: 'eat', at: 0.6, card: 'tavern' }));
  }

  // ---- All of it, frame by frame.
  let seen = -1, active: Trip[] = [], checked = -1;
  return (dt) => {
    const hour = view.clock, f = view.focus(), light = view.tier === 'light', room = ROOM[light ? 'light' : 'full'], now = view.hourSet !== seen;
    const R = f.dist ? Math.max(120, Math.min(300, f.dist * 0.7)) : light ? 130 : 200;
    ground.frame();
    const you = ground.you();
    if (now || Math.abs(hour - checked) > 0.002) { checked = hour; active = trips.filter((t) => t.from <= hour + 0.003 && t.till + 0.05 > hour); }
    if (now) { seen = view.hourSet; for (const g of rigs) g.late = 0; }
    // Who is near enough: the nearest first, for as many as there is room.
    const near: { t: Trip; d: number }[] = [];
    for (const t of active) {
      const g = by.get(t), on = (hour - t.from) * 3600 - (g?.late ?? 0);
      if (on < 0 || on > (t.till - t.from) * 3600) continue;
      const w = t.way.at(along(t, on).s, p), d = Math.hypot(w.x - f.x, w.z - f.z);
      if (d < R * (g ? 1.1 : 1)) near.push({ t, d: g ? d * 0.8 : d });
    }
    near.sort((a, b) => a.d - b.d);
    const keep = new Set<Trip>(); let nc = 0, np = 0;
    for (const { t } of near) if (t.kind === 'cart' ? nc < room[0] : np < room[1]) { keep.add(t); if (t.kind === 'cart') nc++; else np++; }
    for (const g of rigs) if (g.trip && !keep.has(g.trip)) drop(g);
    for (const t of keep) if (!by.has(t)) { const g = (t.kind === 'cart' ? carts : packs).find((x) => !x.trip); if (g) take(g, t); }
    const last = boxes.slice();
    boxes.length = 0;
    ropes.begin();
    for (const g of rigs) {
      const t = g.trip;
      if (!t) continue;
      let { s, v } = along(t, (hour - t.from) * 3600 - g.late);
      if (dt > 0 && v > 0 && (you || last.some((b) => b.late))) {
        const at = t.way.at(s, p), me: Box = { x: at.x, z: at.z, dx: at.dx, dz: at.dz, v, ahead: t.kind === 'cart' ? 3.1 : 1.8, behind: 1, half: 1, late: false };
        const held = (you && before(me, you.x, you.z, 2.2, t.kind === 'cart' ? 1.3 : 0.8)) || last.some((b) => b.late && Math.hypot(b.x - me.x, b.z - me.z) > 0.6 && b.dx * me.dx + b.dz * me.dz > 0.3 && before(me, b.x - b.dx * b.behind, b.z - b.dz * b.behind, 1.8, 1.2));
        if (held) { g.late += dt; ({ s } = along(t, (hour - t.from) * 3600 - g.late)); v = 0; } else if (g.late > 0) g.late = Math.max(0, g.late - dt * 0.12);
      }
      set(g, s, v, now ? 0 : dt);
    }
    ropes.end();
    grind(dt, hour, f.x, f.z);
    chain.begin();
    roam(dt, hour, f.x, f.z, f.dist ? Math.min(R, 160) : light ? 70 : 110, you, now);
    chain.end();
    for (const b of still) if (b.clip !== 'roll') beasts.pass(b, dt);
    beasts.draw(view.camera, light);
  };
}

/** The ropes the pack animals and the walking carters' mules are led by. */
class Ropes {
  private readonly mesh: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly d = new THREE.Vector3(); private readonly size = new THREE.Vector3();
  constructor(view: City3DView) {
    const m = new MeshStandardNodeMaterial({ color: 0x8a6d45, roughness: 0.95 }), town = view.townLight!;
    lightUp(m, town.groundSky('then'), town.bounced('then', false));
    this.mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0065, 0.0065, 1, 5, 1, true).rotateZ(Math.PI / 2), m, 9 * 12);
    this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.count = 0; this.mesh.visible = false;
    this.mesh.layers.set(THEN + PEOPLE);
    view.scene.add(this.mesh);
  }
  begin() { this.mesh.count = 0; }
  hang(from: THREE.Vector3, to: THREE.Vector3) {
    if (this.mesh.count + 9 > this.mesh.instanceMatrix.count) return;
    const sag = 0.16, at = (t: number, o: THREE.Vector3) => { o.lerpVectors(from, to, t); o.y -= 4 * t * (1 - t) * sag; return o; };
    for (let i = 0; i < 9; i++) {
      at(i / 9, this.a); at((i + 1) / 9, this.b);
      const l = this.d.copy(this.b).sub(this.a).length();
      this.turn.setFromUnitVectors(X, this.d.normalize());
      this.mesh.setMatrixAt(this.mesh.count++, this.m.compose(this.a.add(this.b).multiplyScalar(0.5), this.turn, this.size.set(l * 1.06, 1, 1)));
    }
  }
  end() { this.mesh.visible = this.mesh.count > 0; if (this.mesh.count) this.mesh.instanceMatrix.needsUpdate = true; }
}

/** The guard dogs' chains: iron links from a ring in the wall, sagging to the floor. */
class Chains {
  private readonly mesh: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly d = new THREE.Vector3(); private readonly one = new THREE.Vector3(1, 1, 1);
  constructor(view: City3DView) {
    const m = new MeshStandardNodeMaterial({ color: 0x4a4540, roughness: 0.55, metalness: 0.6 }), town = view.townLight!;
    lightUp(m, town.groundSky('then'), town.bounced('then', false));
    // (A link lies along x.)
    this.mesh = new THREE.InstancedMesh(new THREE.TorusGeometry(0.014, 0.0038, 5, 9).scale(1.45, 1, 1), m, 40 * 3);
    this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.count = 0; this.mesh.visible = false;
    this.mesh.layers.set(THEN + PEOPLE);
    view.scene.add(this.mesh);
  }
  begin() { this.mesh.count = 0; }
  hang([x, z]: [number, number], floor: number, b: Beast) {
    if (this.mesh.count + 40 > this.mesh.instanceMatrix.count) return;
    const high = { stand: 0.40, sit: 0.42, lie: 0.24, sleep: 0.10 }[b.clip as 'stand'] ?? 0.4, k = b.scale, ax = b.x + Math.sin(b.yaw) * 0.30 * k, az = b.z + Math.cos(b.yaw) * 0.30 * k, ay = b.y + high * k;
    const wall = floor + 0.42, n = 40, at = (t: number, o: THREE.Vector3) => { const line = wall + (ay - wall) * t, sag = 4 * t * (1 - t) * 0.62; return o.set(x + (ax - x) * t + Math.sin(t * 9) * 0.03, Math.max(floor + 0.012, line - sag), z + (az - z) * t + Math.sin(t * 7 + 1) * 0.05 * (1 - t)); };
    for (let i = 0; i < n; i++) {
      at(i / n, this.a); at((i + 1) / n, this.b);
      this.d.copy(this.b).sub(this.a).normalize();
      this.turn.setFromUnitVectors(X, this.d).multiply(i % 2 ? QUARTER : NONE);
      this.mesh.setMatrixAt(this.mesh.count++, this.m.compose(this.a.add(this.b).multiplyScalar(0.5), this.turn, this.one));
    }
  }
  end() { this.mesh.visible = this.mesh.count > 0; if (this.mesh.count) this.mesh.instanceMatrix.needsUpdate = true; }
}
const X = new THREE.Vector3(1, 0, 0), NONE = new THREE.Quaternion(), QUARTER = new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2);
