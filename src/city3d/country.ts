// AD 79's people at work outside the walls, brought to life (Phase 4, step 4, docs/pompeii-3d-plan.md). work.ts knows who is at
// what in which field, at the harbour, on the beaches and the roads, at any moment of each of the year's dates; here those near
// the camera get one of some ninety bodies, and what they work with (tools.ts): the plough behind its two oxen, the boats on the
// lagoon, hoes and baskets, jars and sacks on the shoulder. In Ostia they are those of the river and the public places (ostia-work.ts).
import type { Beast } from './beasts';
import type { Folk, RGB, Who } from './folk';
import type { Fixed } from './lanterns';
import { ostiaScenes } from './ostia-work';
import type { DateId } from './seasons';
import { Tools } from './tools';
import type { City3DView } from './viewer';
import { pick, rng, turnTo } from './walkers';
import { wearLife, wearThen } from './wear';
import { MAN, PACE, SHARE, atWork, beastAt, fieldsNear, gangAt, handAt, scenes, teamAt, type Gang, type Hand, type Now } from './work';

/** How many bodies there are, on the full and the light tier. */
const BODIES = { full: 96, light: 64 };
/** How often it is looked up again who is near (s). */
const AGAIN = 0.35;
/** How far the oxen's own middle is behind their yoke, and how far to each side of the pole (m). */
const YOKED = 0.5, APART = 0.47;
/** Pale grey and red oxen; sheep white, brown and black. */
const OXEN: RGB[] = [[0.36, 0.335, 0.29], [0.29, 0.262, 0.222], [0.17, 0.082, 0.045], [0.21, 0.112, 0.062], [0.4, 0.375, 0.33]];
const FLEECES: RGB[] = [[0.36, 0.32, 0.25], [0.4, 0.36, 0.285], [0.33, 0.285, 0.215], [0.36, 0.32, 0.25], [0.12, 0.08, 0.055], [0.04, 0.034, 0.03]];

interface Body { who: Who; hand: Hand | null; gang: Gang | null; now: Now; /** no longer wanted: on the way out */ gone: boolean }

export function countryOf79(view: City3DView, folk: Folk): (dt: number) => void {
  // The lamps indoors, for the lanterns' light (lanterns.ts): each the same one from one moment to the next.
  const lamps = new Map<object, Fixed>();
  const bodies: Body[] = Array.from({ length: BODIES.full }, () => {
    const r = rng(3), who = folk.add('worker', wearThen(r, 'worker'), 1, 0);
    who.on = false; who.here = 0;
    return { who, hand: null, gang: null, now: { x: 0, z: 0, y: null, yaw: null, go: 0, laden: false, here: 1 }, gone: false };
  });
  const of = new Map<number, Body>(), spare = [...bodies], tools = new Tools(view, folk);
  let date: DateId | null = null, fixed: Gang[] = [], fields = new Map<string, Gang | null>(), live: Gang[] = [], due = 0, seen = -1;

  // ---- The ground: the open land's own height, or on built ground (a quay, a road, a floor) that of what is laid there, looked up
  // in the meshes a few places a frame and remembered.
  const known = new Map<number, number>();
  let looks = 0;
  const ground = (g: Gang, x: number, z: number) => {
    const land = view.landAt(x, z);
    if (g.level === undefined) return land;
    const k = (Math.round(x / 0.4) + 8192) * 16384 + Math.round(z / 0.4) + 8192, y = known.get(k), least = Math.max(land, g.level);
    if (y !== undefined) return y;
    if (looks <= 0) return least;
    looks--;
    const at = view.groundAt(x, z, 'then', least + 1.5) ?? least;
    if (known.size > 40000) known.clear();
    known.set(k, at);
    return at;
  };

  // ---- The animals, once they are here: taken for a gang while it is near.
  const stock: Record<'ox' | 'ewe' | 'hound', Beast[]> = { ox: [], ewe: [], hound: [] }, held = new Map<Gang, Beast[]>();
  const beastsOf = (g: Gang): Beast[] | null => {
    const had = held.get(g), beasts = view.animals?.beasts;
    if (had || !beasts) return had ?? null;
    const list: Beast[] = [], r = rng((g.flock?.seed ?? g.team?.seed ?? 1) * 13 + 5);
    const take = (kind: 'ox' | 'ewe' | 'hound', coat: RGB, scale: number) => {
      const b = stock[kind].pop() ?? beasts.add(kind, coat, { on: false });
      Object.assign(b, { coat, scale, on: true, here: 0, lod: 2, fade: 0, at: r(), seed: r(), pattern: kind === 'hound' ? 2 + r() : 0, card: kind === 'ox' ? 'ox' : kind === 'ewe' ? 'sheep' : 'dog', clip: 'stand' });
      list.push(b);
    };
    if (g.team) { const c = pick(r, OXEN); take('ox', c, 0.98 + 0.05 * r()); take('ox', r() < 0.7 ? c : pick(r, OXEN), 0.98 + 0.05 * r()); }
    if (g.flock) for (let i = 0; i < g.flock.n; i++) take(g.flock.kind, g.flock.kind === 'ox' ? pick(r, OXEN) : pick(r, FLEECES), 0.9 + 0.18 * r());
    if (g.flock?.dog) take('hound', [0.2, 0.17, 0.14], 1.05);
    held.set(g, list);
    return list;
  };
  const letGo = (g: Gang) => {
    const names = view.animals?.beasts.names;
    for (const b of held.get(g) ?? []) { b.on = false; b.here = 0; stock[names![b.kind] as 'ox' | 'ewe' | 'hound'].push(b); }
    held.delete(g);
  };

  const drop = (b: Body) => { if (b.hand) of.delete(b.hand.id); b.hand = b.gang = null; b.gone = false; b.who.on = false; b.who.here = 0; spare.push(b); };
  /** Who is near enough, and who of them gets a body. */
  const gather = (hour: number, t: number) => {
    const p = view.focus(), light = view.tier === 'light', most = BODIES[light ? 'light' : 'full'], R = p.dist ? Math.max(90, Math.min(240, p.dist * 0.55)) : light ? 105 : 150;
    if (date !== view.info.date) { date = view.info.date; fixed = view.def.bare ? ostiaScenes(view.town!) : scenes(date, view.port); fields = new Map(); }
    const near = fixed.filter((g) => Math.hypot(g.at[0] - p.x, g.at[1] - p.z) < Math.min(R, g.near ?? R) + g.r && (!g.near || p.dist < 2 * g.near));
    // (The fields are this date's once its crops stand in them.)
    if (!view.def.bare && view.info.grown === date) for (const f of fieldsNear(p.x, p.z, R + 60)) {
      let g = fields.get(f.key);
      if (g === undefined) fields.set(f.key, (g = gangAt(f, date, (x, z) => view.cropAt(x, z))));
      if (g && Math.hypot(g.at[0] - p.x, g.at[1] - p.z) < R + g.r) near.push(g);
    }
    for (const g of live) if (!near.includes(g)) letGo(g);
    live = near;
    const want: { h: Hand; g: Gang; d: number }[] = [], at: Now = { x: 0, z: 0, y: null, yaw: null, go: 0, laden: false, here: 1 };
    for (const g of live) for (const h of g.hands) if (atWork(h.hours, hour)) { handAt(h, t, at); const d = Math.hypot(at.x - p.x, at.z - p.z); if (at.here > 0 && d < R * 1.25) want.push({ h, g, d: d * (of.has(h.id) ? 0.85 : 1) }); }
    if (want.length > most) { want.sort((a, b) => a.d - b.d); want.length = most; }
    const keep = new Set(want.map((w) => w.h.id));
    for (const b of bodies) if (b.hand) { b.gone = !keep.has(b.hand.id); if (b.gone && (b.who.here <= 0 || !live.includes(b.gang!))) drop(b); }
    for (const { h, g } of want) {
      if (of.has(h.id)) continue;
      const b = spare.pop();
      if (!b) break;
      const r = rng(h.id * 7919 + 13), w = b.who, kid = h.kind === 'boy' || h.kind === 'girl';
      // (One of those who can be followed looks in their room as they do in the street: crowd.ts.)
      const soul = h.day?.life && view.day?.lives.find((s) => s.life!.id === h.day!.life), life = soul && soul.life;
      if (life) folk.dress(w, life.kind, wearLife(rng(soul.id * 7919 + 11), life.kind, life.wear), life.scale); else folk.dress(w, h.kind, wearThen(r, h.kind), kid ? 1.02 + r() * 0.18 : 0.95 + r() * 0.1);
      b.hand = h; b.gang = g; b.gone = false; of.set(h.id, b);
      w.part = h.role; w.own = h.day; w.act = undefined; w.on = true; w.here = 0; w.lod = 2; w.fade = 0; w.at = r(); w.clip = h.clip; w.y = NaN;
    }
  };

  return (dt) => {
    const hour = view.clock, t = view.hourNow * 3600, jumped = view.hourSet !== seen;
    looks = jumped ? 60 : 7;
    if ((due -= dt) <= 0 || jumped || date !== view.info.date) { due = AGAIN; seen = view.hourSet; gather(hour, t); }
    tools.begin();
    if (view.night) view.night.lanterns.indoors.length = 0;
    for (const b of bodies) {
      const { who: w, hand: h, gang: g } = b;
      if (!h || !g) continue;
      const now = handAt(h, t, b.now), first = jumped || !(w.y === w.y);
      let { x, z, yaw, go } = now, y: number, clip = h.clip;
      if (g.team) {
        // The man behind the plough goes where it has been.
        const m = teamAt(g.team, t, MAN);
        // (A little to its left: the right hand is on the handle.)
        x = m.x + m.dz * 0.2; z = m.z - m.dx * 0.2; yaw = Math.atan2(m.dx, m.dz); go = PACE; clip = 'plough'; y = view.landAt(x, z);
      } else if (g.boat) {
        const o = tools.boat(g.boat, t);
        x = o.x - Math.sin(o.yaw) * 0.12; z = o.z - Math.cos(o.yaw) * 0.12; yaw = o.yaw + Math.PI; y = o.y - 0.13; clip = 'scull';
      } else if (h.day) {
        clip = now.clip!; y = now.y!; w.act = now.act;
      } else {
        if (go > 0) clip = now.laden ? 'carry' : 'walk'; else if (now.laden) clip = 'bear';
        y = now.y ?? ground(g, x, z);
      }
      folk.doing(w, clip);
      w.x = x; w.z = z;
      w.y = first || !(Math.abs(y - w.y) < 0.9) ? y : w.y + (y - w.y) * Math.min(1, dt * 10);
      if (yaw !== null) { if (first || g.boat) w.yaw = yaw; else turnTo(w, yaw, g.team ? dt * 2 : dt); }
      folk.go(w, dt, go);
      if (g.boat) w.at = tools.boat(g.boat, t).stroke;
      const here = b.gone ? 0 : now.here;
      w.here = jumped ? here : w.here < here ? Math.min(here, w.here + dt / 0.6) : Math.max(here, w.here - dt / 0.5);
      if (w.here <= 0.5) continue;
      tools.of(w, h, now.laden, clip, now.act);
      // (Whoever goes about the house has a lantern after dark; Saturninus keeps his by him, as there is no lamp in his room.)
      if (h.day && !now.laden && (go > 0 || (h.day.life && clip !== 'lie'))) view.night?.lanterns.indoors.push(w);
      if (h.stool) tools.stool(w);
    }
    // ---- The oxen, the flocks and what stands about.
    const lit = view.night?.lanterns.fixed;
    if (lit) lit.length = 0;
    const beasts = view.animals?.beasts;
    for (const g of live) {
      for (const p of g.props ?? []) if (!p.hours || atWork(p.hours, hour)) tools.prop(p);
      for (const l of g.lamps ?? []) if (lit && atWork(l.hours, hour)) { let o = lamps.get(l); if (!o) lamps.set(l, (o = { here: 1, x: l.at[0], z: l.at[1], y: l.at[2] })); lit.push(o); }
      if (g.boat && atWork(g.boat.hours, hour)) tools.launch(g.boat, t);
      if (!beasts || (!g.team && !g.flock)) continue;
      const list = beastsOf(g)!, here = atWork((g.team ?? g.flock)!.hours, hour) ? 1 : 0, { team, flock } = g;
      for (const b of list) b.here = jumped ? here : Math.max(0, Math.min(1, b.here + (here ? dt : -dt) / 0.8));
      if (team) {
        [-1, 1].forEach((side, i) => {
          const b = list[i], m = teamAt(team, t, YOKED);
          b.x = m.x - m.dz * APART * side; b.z = m.z + m.dx * APART * side; b.y = view.landAt(b.x, b.z); b.yaw = Math.atan2(m.dx, m.dz);
          beasts.doing(b, 'walk'); b.at = m.s / beasts.stride(b, 'walk') + i * 0.37; beasts.pass(b, dt);
        });
        if (here) tools.plough(teamAt(team, t), teamAt(team, t, SHARE), (x, z) => view.landAt(x, z));
      }
      if (flock) list.forEach((b, i) => {
        if (i === flock.n) { const d = flock.dog!; b.x = d[0]; b.z = d[1]; b.y = view.landAt(d[0], d[1]); b.yaw = flock.seed; beasts.doing(b, flock.seed % 2 ? 'lie' : 'sit'); beasts.pass(b, dt); return; }
        const q = beastAt(flock, i, t);
        b.x = q.x; b.z = q.z; b.y = view.landAt(q.x, q.z);
        turnTo(b, q.yaw, jumped ? 0 : dt * 0.7);
        beasts.doing(b, q.go ? 'walk' : i % 7 === 3 ? 'stand' : 'eat');
        if (q.go) b.at += (q.go * dt) / beasts.stride(b, 'walk');
        beasts.pass(b, dt);
      });
    }
    tools.end();
  };
}
