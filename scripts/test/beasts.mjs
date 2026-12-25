// Checks the animals and carts of Pompeii's streets (src/city3d/beast-day.ts, beast-gait.ts; Phase 3, step 3 of
// docs/pompeii-3d-plan.md) with Node, on the town's own files: that every cart has a clear way from gate to gate, its wheels
// between the stepping stones; that nobody drives into anybody else; that a beast's feet stay where it puts them; that the
// mills have room for one to go round; and that the dogs' days hang together.
// Usage: node scripts/test/beasts.mjs
import path from 'node:path';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
async function load(file) {
  const bundle = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent' });
  const { output } = await bundle.generate({ format: 'esm' });
  const out = path.join(ROOT, '.cache', `test-beasts-${path.basename(file, '.ts')}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
const [{ Road, along, dogs, dogAt, dogWay, milling, MULES }, G, { Day }, { WalkMap }] = await Promise.all(['beast-day', 'beast-gait', 'day', 'walkmap'].map((f) => load(`src/city3d/${f}.ts`)));
const data = path.join(ROOT, 'public/data/city3d'), json = (f) => JSON.parse(fs.readFileSync(path.join(data, 'pompeii', f), 'utf8')), bin = (f) => { let b = fs.readFileSync(path.join(data, f)); if (b[0] === 0x1f) b = gunzipSync(b); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };

const C = json('city.json'), X = json('crossroads.json'), walk = WalkMap.read(bin('pompeii/walk.bin'));
const def = fs.readFileSync(path.join(ROOT, 'src/city3d/cities.ts'), 'utf8'), roads = eval(`(${def.match(/\n  roads: (\{[\s\S]*?\n  \}),/)[1]})`);
const shops = [...C.shops, ...X.shops], stones = [...C.stones, ...X.stones], mills = [...C.mills, ...X.mills];
const day = new Day({ streets: C.walks, doors: [...C.doors, ...X.doors], great: [], shops, baths: [], fountains: [], gates: [], square: null, rise: 6.24, set: 17.36 });
const plan = { streets: C.streets, closed: roads.closed, ends: roads.ends, quiet: roads.quiet, gates: { country: roads.country, harbour: roads.harbour }, shops, bakeries: mills.map((m) => m.at), stones,
  games: day.games.map((g) => g.p), fountains: C.places.filter((p) => p.kind === 'fountain').map((p) => [p.at[0], -p.at[1]]) };
const t0 = performance.now(), R = new Road(plan).make(), took = performance.now() - t0, carts = R.trips.filter((t) => t.kind === 'cart'), packs = R.trips.filter((t) => t.kind === 'pack');

// ---- The roads.
const again = new Road(plan).make();
check(JSON.stringify(again.trips.map((t) => t.from)) === JSON.stringify(R.trips.map((t) => t.from)), 'the same day every time');
const busy = (h, l) => l.filter((t) => t.from <= h && t.till > h).length;
check(carts.length > 150 && packs.length > 150, `${carts.length} carts and ${packs.length} pack animals in a day (worked out in ${Math.round(took)} ms); on the roads at 9:00 ${busy(9, carts)} and ${busy(9, packs)}, at 15:00 ${busy(15, carts)} and ${busy(15, packs)}, at 20:00 ${busy(20, R.trips)}`);
// Wheels and stones: a stone is 0.6 m wide across the street and 0.92 m long; a wheel 7 cm.
let near = Infinity, crossed = 0, hoof = Infinity;
for (const t of new Set(carts.map((t) => t.way))) for (let s = 0; s < t.len; s += 0.2) {
  const q = t.at(s);
  for (const [x, y, a] of stones) {
    const ex = q.x - x, ez = q.z + y;
    if (Math.abs(ex) > 3 || Math.abs(ez) > 3) continue;
    const ux = Math.cos(a), uz = -Math.sin(a);
    for (const w of [-0.72, 0.72]) {
      const wx = ex - q.dz * w, wz = ez + q.dx * w, l = Math.abs(wx * ux + wz * uz) - 0.46, c = Math.abs(-wx * uz + wz * ux) - 0.3;
      if (l < 0) { near = Math.min(near, c); if (c < 0.035) crossed++; }
    }
  }
}
check(crossed === 0, `the carts' wheels pass the stepping stones: never nearer than ${(near * 100 - 3.5).toFixed(0)} cm`);
// The way is clear of walls, fountains and all else.
const blocked = new Map(); let steps = 0;
for (const t of R.trips) for (let s = 6; s < t.way.len - 6; s += 2) {
  const q = t.way.at(s), r = t.kind === 'cart' ? 0.72 : 0;
  for (const w of r ? [-r, r] : [0]) { steps++; const p = [q.x - q.dz * w, q.z + q.dx * w]; if (!walk.near('then', p, 0.3)) { const k = `${Math.round(p[0] / 3) * 3},${Math.round(-p[1] / 3) * 3}`; blocked.set(k, (blocked.get(k) ?? 0) + 1); } }
}
const bad = [...blocked.values()].reduce((a, b) => a + b, 0);
check(bad / steps < 0.002, `the way is clear: ${bad} of ${steps} places on it are not${bad ? ` (${[...blocked].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${k}: ${n}`).join('; ')})` : ''}`);
// Nobody drives into anybody: every pair on the road together, every 0.7 s, as boxes.
const box = (t, h) => { const { s } = along(t, (h - t.from) * 3600), parts = t.kind === 'cart' ? [[0, 1.0, 0.87], [MULES, 0.75, 0.68]] : [[0, 0.68, 0.45], [1.45, 0.25, 0.25]]; return parts.map(([a, l, w]) => ({ ...t.way.at(s + a), l, w })); };
const apart = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, c = Math.abs(a.dx * b.dx + a.dz * b.dz), n = Math.abs(a.dx * b.dz - a.dz * b.dx), ax = Math.abs(dx * a.dx + dz * a.dz), ay = Math.abs(-dx * a.dz + dz * a.dx), bx = Math.abs(dx * b.dx + dz * b.dz), by = Math.abs(-dx * b.dz + dz * b.dx); return Math.max(ax - a.l - b.l * c - b.w * n, ay - a.w - b.l * n - b.w * c, bx - b.l - a.l * c - a.w * n, by - b.w - a.l * n - a.w * c); };
let hits = 0, closest = Infinity, pairs = 0; const where = [];
for (let i = 0; i < R.trips.length; i++) for (let j = i + 1; j < R.trips.length; j++) {
  const a = R.trips[i], b = R.trips[j], from = Math.max(a.from, b.from), till = Math.min(a.till, b.till);
  if (from >= till) continue;
  pairs++;
  for (let h = from; h < till; h += 0.7 / 3600) {
    const pa = a.way.at(along(a, (h - a.from) * 3600).s), pb = b.way.at(along(b, (h - b.from) * 3600).s), d = Math.hypot(pa.x - pb.x, pa.z - pb.z);
    if (d > 10) { h += (d - 10) / 2.3 / 3600; continue; }
    const g = Math.min(...box(a, h).flatMap((p) => box(b, h).map((q) => apart(p, q))));
    closest = Math.min(closest, g);
    if (g < 0) { hits++; if (where.length < 5) where.push(`${a.kind} and ${b.kind} at ${pa.x.toFixed(0)},${(-pa.z).toFixed(0)}, ${h.toFixed(2)} h`); break; }
  }
}
check(hits === 0, `${pairs} pairs on the road at the same time never touch (nearest ${(closest * 100).toFixed(0)} cm)${where.length ? `: ${where.join('; ')}` : ''}`);
const stops = R.trips.flatMap((t) => t.pieces.filter((p) => p.s0 === p.s1)).length, pass = (l) => { let n = 0; for (const t of l) for (let s = 0; s < t.way.len; s += 4) { const p = t.way.at(s); if (Math.hypot(p.x, p.z) < 6) { n++; break; } } return n; };
check(stops > 60 && pass(carts) > 100, `${stops} stops before shops; ${pass(carts)} carts and ${pass(packs)} pack animals pass the crossroads`);
check(R.trips.every((t) => !day.games.some((g) => t.way.nearest(g.p).d < 3)), 'none goes where children play');

// ---- The mills.
for (const m of mills) {
  let clear = 0, n = 0;
  for (let a = 0; a < 360; a += 10) for (const r of [0.95, 1.25]) { n++; const p = [m.at[0] + Math.cos(a / 57.3) * r, -(m.at[1] + Math.sin(a / 57.3) * r)]; if (walk.near('then', p, 0.12)) clear++; }
  const [a, b] = milling(m.hours);
  check(clear / n > 0.97 && a < 5 && b > 12, `a mill at ${m.at.join(', ')}: ${clear} of ${n} places round it clear, at work ${a.toFixed(1)} to ${b.toFixed(1)}`);
}

// ---- How they walk: a foot on the ground stays there.
const file = Buffer.from(bin('beasts/beasts.bin')), head = JSON.parse(file.subarray(16, 16 + file.readUInt32LE(8)).toString());
for (const k of head.kinds) {
  if (k.name === 'cart' || k.name === 'mill') continue;
  const dog = k.name === 'hound' || k.name === 'mastiff';
  for (const clip of dog ? ['walk', 'trot'] : ['walk', 'mill']) {
    let slip = 0, low = Infinity, prev = null, air = 0;
    for (let i = 0; i <= 96; i++) {
      const p = i / 96, q = G.posed(k.name, k.joints, clip, p), S = q.stride, now = q.toes.map(([x, y, z]) => { if (clip !== 'mill') return [x, y, z + S * p]; const a = (S * p) / G.ROUND, dx = x - G.ROUND; return [G.ROUND + dx * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - dx * Math.sin(a)]; });
      if (now.every((t) => t[1] > 0.012)) air++;
      now.forEach((t, j) => { low = Math.min(low, t[1]); if (prev && t[1] < 0.004 && prev[j][1] < 0.004) slip = Math.max(slip, Math.hypot(t[0] - prev[j][0], t[2] - prev[j][2])); });
      prev = now;
    }
    check(slip < 0.012 && low > -0.006 && air < (clip === 'trot' ? 20 : 1), `${k.name}, ${clip}: feet down stay put (${(slip * 1000).toFixed(1)} mm at most from one moment to the next), lowest ${(low * 1000).toFixed(0)} mm`);
  }
}

// ---- The dogs.
const D = dogs(day.net, [{ at: [-289.5, 119.2], into: 1.3 }], [], (p) => !!walk.near('then', p, 0.1));
let late = 0, off = 0, spots = 0;
for (const d of D) for (let i = 0; i < d.stays.length; i++) {
  const s = d.stays[i]; spots++;
  if (!walk.near('then', s.p, 0.35)) off++;
  const line = i ? dogWay(day.net, d, d.stays[i - 1], s) : [], far = line.reduce((l, q, j) => (j ? l + Math.hypot(q[0] - line[j - 1][0], q[1] - line[j - 1][1]) : 0), 0);
  if (!d.chain && far > 0.5 && far / Math.max(1, (s.from - d.stays[i - 1].till) * 3600) > 2.4) late++;
}
check(D.length > 35 && !late && !off && D.every((d) => dogAt(d, 23.9).i === d.stays.length - 1), `${D.length} dogs, ${spots} places in their day, ${off} of them not clear, ${late} reached at a run; ${D.filter((d) => /lie|sleep/.test(d.stays[dogAt(d, 12.8).i].do)).length} lie down at 12:48, ${D.filter((d) => /lie|sleep/.test(d.stays[dogAt(d, 9).i].do)).length} at 9:00`);
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
