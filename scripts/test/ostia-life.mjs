// Checks the life of Ostia about AD 200 (Phase 6, step 4 of docs/pompeii-3d-plan.md) with Node, on the town's own files: the
// people's day in its streets, shops and baths (src/city3d/day.ts), its carts, pack animals, mills and dogs (beast-day.ts), those at
// work by the river, in the guilds' square, the baths and the barracks (ostia-work.ts), and its lamps with the picture of their light.
// Usage: node scripts/test/ostia-life.mjs
import path from 'node:path';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DIR = path.join(ROOT, 'public/data/city3d/ostia');
const { rolldown } = await import('rolldown');
async function load(name) {
  const bundle = await rolldown({ input: path.join(ROOT, `src/city3d/${name}.ts`), platform: 'neutral', logLevel: 'silent', external: ['astronomy-engine'] });
  const { output } = await bundle.generate({ format: 'esm' }), out = path.join(ROOT, '.cache', `test-ostia-${name}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
const [{ Day, hasLantern, lanternTime }, { feet }, { SunDay }, { WalkMap }, { Road, along, dogs, milling, MULES }, { ostiaScenes }, { OSTIA_LIVES }, { basins }] = await Promise.all(['day', 'walkers', 'sun', 'walkmap', 'beast-day', 'ostia-work', 'ostia-lives', 'detour'].map(load));
const bin = (f) => { let b = fs.readFileSync(path.join(DIR, f)); if (b[0] === 0x1f) b = gunzipSync(b); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };

const C = JSON.parse(fs.readFileSync(path.join(DIR, 'city.json'), 'utf8')), walk = WalkMap.read(bin(fs.readdirSync(DIR).find((f) => /^walk-/.test(f)))), free = (p, r = 0.3) => !!walk.near('then', p, r);
// The city's own places are read from cities.ts as text: it brings the app with it.
const src = fs.readFileSync(path.join(ROOT, 'src/city3d/cities.ts'), 'utf8'), def = src.slice(src.indexOf("  id: 'ostia'")), lit = (k, close) => eval(`(${def.match(new RegExp(`\\n  ${k}: ([\\[{][\\s\\S]*?${close}),\\n`))[1]})`);
const sq = lit('squares', '\\n  \\}\\]')[0], baths = lit('baths', '\\]'), roads = lit('roads', '\\}'), stands = lit('stands', '\\n  \\}'), full = +def.match(/\n  full: ([\d.]+)/)[1];
const sun = new SunDay(41.754074, 12.288301, 200, 7, 5), water = C.places.filter((p) => p.kind === 'fountain' || p.kind === 'basin').map((p) => p.at);
const plan = { streets: [...C.walks, ...sq.ways.map((line) => ({ w: 0.5, line }))], doors: [...C.doors, ...C.great], great: C.great, shops: C.shops, baths, fountains: water, basins: basins(C.places), gates: C.places.filter((p) => p.kind === 'gate').map((p) => p.at),
  square: { from: sq.from, to: sq.to, half: sq.half, school: sq.school, clear: Object.values(stands).map((s) => s.at) }, lives: OSTIA_LIVES, rise: sun.rise, set: sun.set, full };
const t0 = performance.now(), D = new Day(plan).make(), took = performance.now() - t0, { net } = D;

// ---- The streets, and everyone's day.
const from = net.by([sq.to[0], -sq.to[1]], 12), by = plan.doors.map(([x, y]) => net.by([x, -y], 7)).filter(Boolean), lost = by.filter((o) => net.far(from, o) === Infinity).length;
check(by.length > plan.doors.length * 0.9 && lost < 20, `${by.length} of ${plan.doors.length} street doors are by a street, ${lost} of them by one with no way to the forum`);
let steps = 0, off = 0; const where = new Map();
for (let k = 0; k < D.souls.length; k += 9) {
  const s = D.souls[k];
  for (let i = 1; i < s.stays.length; i += 3) {
    const w = net.walk(s.stays[i - 1].on, s.stays[i].on, s.aside, s.cross);
    for (let j = 1; j < w.length; j++) { const L = Math.hypot(w[j][0] - w[j - 1][0], w[j][1] - w[j - 1][1]); for (let d = 0; d < L; d += 1) { steps++; const p = [w[j - 1][0] + ((w[j][0] - w[j - 1][0]) * d) / L, w[j - 1][1] + ((w[j][1] - w[j - 1][1]) * d) / L]; if (!free(p)) { off++; const q = `${Math.round(p[0] / 8) * 8},${Math.round(-p[1] / 8) * 8}`; where.set(q, (where.get(q) ?? 0) + 1); } } }
  }
}
const worst = (m) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${k}: ${n}`).join('; ');
check(off / steps < 0.03, `people's ways keep to open ground: ${((100 * off) / steps).toFixed(1)}% of ${Math.round(steps / 1000)} km is not (${worst(where)})`);
const bad = D.souls.filter((s) => s.stays[0].from !== 0 || s.stays.some((t, i) => t.till < t.from || (i && t.from < s.stays[i - 1].till) || t.till > 24.001)).length;
let quick = 0; for (const s of D.souls) for (let i = 1; i < s.stays.length; i++) { const h = s.stays[i].from - s.stays[i - 1].till, m = net.far(s.stays[i - 1].on, s.stays[i].on); if (m > 30 && m / (h * 3600) > 1.9) quick++; }
check(D.souls.length > 5000 && !bad && !quick, `${D.souls.length} people's days hang together (worked out in ${Math.round(took)} ms; ${bad} do not, ${quick} ways would have to be run)`);
const stood = new Map(); let places = 0;
for (const s of D.souls) for (const t of s.stays) if (['look', 'talk', 'listen', 'stand', 'counter'].includes(t.do)) { places++; if (!free(t.p, 0.5)) { const q = `${t.do} ${Math.round(t.p[0] / 5) * 5},${Math.round(-t.p[1] / 5) * 5}`; stood.set(q, (stood.get(q) ?? 0) + 1); } }
const inWall = [...stood.values()].reduce((a, b) => a + b, 0);
// Their height is that of the ground right where they stand: here everything more than 5 cm from their own place is a bench 46 cm high.
{
  let own = [0, 0], up = 0, n = 0;
  const h = feet({ walkMap: walk, groundAt: (x, z) => (Math.hypot(x - own[0], z - own[1]) < 0.05 ? 0 : 0.46), focus: () => ({ dist: 1 }) }, 'then'), seen = new Set();
  for (const s of D.souls) for (const t of s.stays) {
    const k = t.p.map((v) => v.toFixed(1)).join();
    if (!['look', 'talk', 'listen', 'stand'].includes(t.do) || seen.has(k) || !walk.near('then', t.p, 0.01)) continue;
    seen.add(k); n++; own = t.p; h.frame();
    if (h.under({ x: own[0], z: own[1], lod: 0 }, 0) > 0.1) up++;
  }
  check(n > 1000 && !up, `nobody stands on the bench beside them: ${up} of ${n} places where they stop come out too high`);
}
check(inWall / places < 0.03, `where they stop is open ground: ${((100 * inWall) / places).toFixed(1)}% of ${places} places is not (${worst(stood)})`);
const at = (h) => { const n = { about: 0, counter: 0 }; for (const s of D.souls) { const { i, on } = Day.at(s, h), d = s.stays[i].do; if (on >= 0 || !['in', 'counter'].includes(d)) n.about++; else if (d === 'counter') n.counter++; } return n; }, open = (h) => C.shops.filter((s) => s.hours && h >= s.hours[0] + 0.05 && h < s.hours[1] - 0.05).length;
// After dark: who has a lantern with them.
{
  const out = (h) => D.souls.map((s) => { const { i, on } = Day.at(s, h); return { s, st: s.stays[i], on: on >= 0 }; }).filter((q) => q.on || !['in', 'counter'].includes(q.st.do)), lit = (h) => out(h).filter((q) => hasLantern(q.s, q.st, q.on));
  const four = OSTIA_LIVES.length, night = out(20.6), n = lit(20.6), watch = D.lives.find((s) => s.life.id === 'fireman'), dark = watch.stays.filter((t) => lanternTime(t.from, sun.rise, sun.set) && t.do !== 'in'), hands = [...D.souls].filter((s) => s.with === watch);
  check(four === 4 && !lanternTime(12, sun.rise, sun.set) && !lanternTime(sun.set, sun.rise, sun.set) && lanternTime(20.1, sun.rise, sun.set) && lanternTime(4, sun.rise, sun.set) && n.length > night.length * 0.35 && n.length < night.length * 0.75 && dark.length >= 4 && dark.every((t) => hasLantern(watch, t, false)) && hands.every((s) => s.stays.every((t) => t.with || t.do === 'counter' || hasLantern(s, t, false))),
    `after dark ${n.length} of ${night.length} people out at 20:36 have a lantern, the fireman at all ${dark.length} stops of his round, and nobody by day`);
}
const T = Object.fromEntries([4, 9, 13, 16, 20.5, 23.9].map((h) => [h, at(h)]));
check(T[9].about > 700 && T[13].about < T[9].about && T[20.5].about < T[9].about * 0.4 && T[23.9].about < 12, `the town fills and empties: ${Object.keys(T).map((h) => `${h} h ${T[h].about}`).join(', ')}`);
check([9, 16].every((h) => Math.abs(T[h].counter - open(h)) <= open(h) * 0.12), `the open shops have their keepers: ${[9, 16].map((h) => `${T[h].counter} of ${open(h)}`).join(', ')}`);

// ---- The roads: carts from each gate to the river, none across the forum, nobody driving into anybody.
const R = new Road({ streets: C.streets.map((s) => ({ ...s, c: s.c ?? 2 })), ...roads, gates: { country: roads.country, harbour: roads.harbour }, shops: C.shops, bakeries: C.mills.map((m) => m.at), stones: [], games: D.games.map((g) => g.p), fountains: water.map(([x, y]) => [x, -y]) }).make();
const carts = R.trips.filter((t) => t.kind === 'cart'), packs = R.trips.filter((t) => t.kind === 'pack'), ends = roads.country.map(([x, y]) => carts.filter((t) => [0, t.way.len].some((s) => { const q = t.way.at(s); return Math.hypot(q.x - x, q.z + y) < 25; })).length);
check(carts.length > 150 && packs.length > 120 && ends.every((n) => n > 25), `${carts.length} carts (${ends.join(', ')} by each gate) and ${packs.length} pack animals in a day`);
const mid = R.trips.filter((t) => { for (let s = 0; s < t.way.len; s += 3) { const q = t.way.at(s); if (Math.hypot(q.x - roads.apart[0], q.z + roads.apart[1]) < roads.apart[2] - 6) return true; } return false; }).length;
check(!mid, `none of them crosses the forum (${mid})`);
const blocked = new Map(); let went = 0;
for (const t of R.trips) for (let s = 6; s < t.way.len - 6; s += 2) { const q = t.way.at(s), r = t.kind === 'cart' ? 0.72 : 0; for (const w of r ? [-r, r] : [0]) { went++; const p = [q.x - q.dz * w, q.z + q.dx * w]; if (!free(p)) { const k = `${t.kind} ${Math.round(p[0] / 4) * 4},${Math.round(-p[1] / 4) * 4}`; blocked.set(k, (blocked.get(k) ?? 0) + 1); } } }
const shut = [...blocked.values()].reduce((a, b) => a + b, 0);
check(shut / went < 0.004, `their way is clear: ${shut} of ${went} places on it are not (${worst(blocked)})`);
const box = (t, h) => { const { s } = along(t, (h - t.from) * 3600), parts = t.kind === 'cart' ? [[0, 1.0, 0.87], [MULES, 0.75, 0.68]] : [[0, 0.68, 0.45], [1.45, 0.25, 0.25]]; return parts.map(([a, l, w]) => ({ ...t.way.at(s + a), l, w })); };
const apart = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, c = Math.abs(a.dx * b.dx + a.dz * b.dz), n = Math.abs(a.dx * b.dz - a.dz * b.dx), ax = Math.abs(dx * a.dx + dz * a.dz), ay = Math.abs(-dx * a.dz + dz * a.dx), bx = Math.abs(dx * b.dx + dz * b.dz), y = Math.abs(-dx * b.dz + dz * b.dx); return Math.max(ax - a.l - b.l * c - b.w * n, ay - a.w - b.l * n - b.w * c, bx - b.l - a.l * c - a.w * n, y - b.w - a.l * n - a.w * c); };
let hits = 0, closest = Infinity, pairs = 0; const crash = [];
for (let i = 0; i < R.trips.length; i++) for (let j = i + 1; j < R.trips.length; j++) {
  const a = R.trips[i], b = R.trips[j], f = Math.max(a.from, b.from), till = Math.min(a.till, b.till);
  if (f >= till) continue;
  pairs++;
  for (let h = f; h < till; h += 0.7 / 3600) {
    const pa = a.way.at(along(a, (h - a.from) * 3600).s), pb = b.way.at(along(b, (h - b.from) * 3600).s), d = Math.hypot(pa.x - pb.x, pa.z - pb.z);
    if (d > 10) { h += (d - 10) / 2.3 / 3600; continue; }
    const g = Math.min(...box(a, h).flatMap((p) => box(b, h).map((q) => apart(p, q))));
    closest = Math.min(closest, g);
    if (g < 0) { hits++; if (crash.length < 5) crash.push(`${a.kind} and ${b.kind} at ${pa.x.toFixed(0)},${(-pa.z).toFixed(0)}, ${h.toFixed(2)} h`); break; }
  }
}
check(!hits, `${pairs} pairs on the road at the same time never touch (nearest ${(closest * 100).toFixed(0)} cm)${crash.length ? `: ${crash.join('; ')}` : ''}`);
const round = C.mills.map((m) => { let n = 0; for (let a = 0; a < 360; a += 10) for (const r of [0.95, 1.25]) if (free([m.at[0] + Math.cos(a / 57.3) * r, -(m.at[1] + Math.sin(a / 57.3) * r)], 0.14)) n++; return n / 72; }), hours = C.mills.map((m) => milling(m.hours));
check(C.mills.length === 13 && round.every((n) => n > 0.95) && hours.every(([a, b]) => a < 5 && b > 12), `${C.mills.length} mills with room to go round (${Math.round(Math.min(...round) * 100)}% clear at worst), at work from ${Math.min(...hours.map((h) => h[0])).toFixed(1)} to ${Math.max(...hours.map((h) => h[1])).toFixed(1)}`);
const pack = dogs(net, [], [[sq.from[0] + 8, -sq.from[1] - 14]], (p) => free(p, 0.12)), astray = pack.flatMap((d) => d.stays).filter((s) => !free(s.p, 0.35)).length;
check(pack.length > 35 && !astray, `${pack.length} dogs, ${astray} of their places in a wall`);

// ---- The river, the guilds, the baths, the firemen.
const S = ostiaScenes(C), hands = S.flatMap((g) => g.hands), roles = hands.reduce((o, h) => ({ ...o, [h.role]: (o[h.role] ?? 0) + 1 }), {}), again = ostiaScenes(C);
check(JSON.stringify(S) === JSON.stringify(again) && new Set(hands.map((h) => h.id)).size === hands.length && ['docker', 'clerk', 'sailor', 'boatman', 'merchant', 'bather', 'fireman'].every((r) => roles[r] > 2), `${hands.length} people in ${S.length} scenes: ${Object.entries(roles).map(([r, n]) => `${n} ${r}`).join(', ')}`);
const lands = []; let ground = 0;
for (const g of S) for (const h of g.hands) if (!g.boat) h.p.forEach((p, i) => { if (h.high && h.high[i] !== null && h.high[i] !== undefined) return; ground++; if (!free(p, 0.4)) lands.push(`${g.key} ${h.role} ${p[0].toFixed(1)},${(-p[1]).toFixed(1)}`); });
check(!lands.length, `they stand and walk on open ground: ${lands.length} of ${ground} places are not (${lands.slice(0, 12).join('; ')})`);
for (const s of C.ships) if (s.kind !== 'boat' && !(s.rail > s.deck && s.deck < C.landing + 1.5 && s.deck > -3)) check(false, `the ${s.kind} at ${s.at} has its deck at ${s.deck} m`);
check(C.ships.length > 20 && C.ferries.length > 4 && C.bank.length > 0, `${C.ships.filter((s) => s.kind === 'ship').length} ships, ${C.ships.filter((s) => s.kind === 'barge').length} barges and ${C.ships.filter((s) => s.kind === 'boat').length} boats at the landing, ${C.ferries.length} on the river`);

// ---- The lamps, and the picture of their light.
const G = new Uint8Array(bin(C.ground.file)), [w, h] = C.ground.size, sample = (x, z) => { const i = Math.floor((x - C.ground.at[0]) / C.ground.cell), j = Math.floor((z - C.ground.at[1]) / C.ground.cell); return [...G.subarray((j * w + i) * 4, (j * w + i) * 4 + 4)]; };
const dim = C.lamps.filter((l) => l[5] === 0 && sample(l[0], l[1])[1] < 60).length, doors = C.lamps.filter((l) => l[5] === 0).length;
check(G.length === w * h * 4 && dim < doors * 0.05, `a picture of ${w} × ${h} m with the light of ${C.lamps.length} lamps; by ${doors - dim} of ${doors} lamps at doors it is light`);
const bars = C.shops.filter((s) => s.kind === 'bar'), burn = (t) => C.lamps.filter((l) => t >= l[3] && t < l[4]).length;
check(bars.filter((s) => s.hours[1] > 20).every((s) => C.lamps.some((l) => l[5] === 1 && Math.hypot(l[0] - s.at[0], l[1] + s.at[1]) < 5)) && !burn(12) && burn(20.5) > 300 && burn(23.9) < 20, `a lamp in each of the ${bars.filter((s) => s.hours[1] > 20).length} bars open after dark; alight at 4:00 ${burn(4)}, at noon ${burn(12)}, at 20:30 ${burn(20.5)}, before midnight ${burn(23.9)}`);
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
