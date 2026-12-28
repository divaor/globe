// Checks that people walk round the fountains and water basins in the streets of the 3D cities, not through them
// (src/city3d/detour.ts, docs/pompeii-3d-plan.md), with Node, on both towns as the app has them: everyone's ways through
// their day, where they stand, and the pavements that today's visitors walk along.
// Usage: node scripts/test/detour.mjs
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DATA = path.join(ROOT, 'public/data/city3d');
const { rolldown } = await import('rolldown');
async function load(name) {
  const bundle = await rolldown({ input: path.join(ROOT, `src/city3d/${name}.ts`), platform: 'neutral', logLevel: 'silent' });
  const { output } = await bundle.generate({ format: 'esm' }), out = path.join(ROOT, '.cache', `test-detour-${name}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
const [{ basins, beside, clearOf, round }, { Day }] = await Promise.all(['detour', 'day'].map(load));
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), long = (l) => l.reduce((s, p, i) => (i ? s + dist(l[i - 1], p) : 0), 0);
/** A place as a basin has it: along it, and across (+: its back). */
const seen = (k, p) => { const x = p[0] - k.c[0], z = p[1] - k.c[1]; return [x * k.u[0] + z * k.u[1], -x * k.u[1] + z * k.u[0]]; };
const inStone = (k, p, room = 0) => { if (Math.abs(p[0] - k.c[0]) > 3 || Math.abs(p[1] - k.c[1]) > 3) return false; const [s, t] = seen(k, p); return Math.abs(s) < k.a + room && Math.abs(t) < k.b + room; };
/** The first basin whose stone a way goes through (looked at each 10 cm), or -1. */
const through = (line, blocks) => {
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], L = dist(a, b), near = blocks.filter((k) => Math.min(a[0], b[0]) - 3 < k.c[0] && Math.max(a[0], b[0]) + 3 > k.c[0] && Math.min(a[1], b[1]) - 3 < k.c[1] && Math.max(a[1], b[1]) + 3 > k.c[1]);
    if (near.length) for (let d = 0; d <= L; d += 0.1) { const p = [a[0] + ((b[0] - a[0]) * d) / (L || 1), a[1] + ((b[1] - a[1]) * d) / (L || 1)], k = near.find((q) => inStone(q, p, -0.02)); if (k) return blocks.indexOf(k); }
  }
  return -1;
};

// ---- One basin, 2 m by 1 m, its long side along x, a house behind it (+z).
const K = { c: [0, 0], u: [1, 0], a: 1, b: 0.5 }, ends = (l, m) => dist(l[0], m[0]) < 1e-9 && dist(l[l.length - 1], m[m.length - 1]) < 1e-9;
const cases = { 'along the middle': [[-9, 0], [9, 0]], 'along its back': [[-9, 0.4], [9, 0.4]], 'across it': [[0, -9], [0, 9]], 'slantwise': [[-6, -4], [6, 4]], 'with a corner in it': [[-6, 0], [0, 0], [0, -6]], 'from beside it': [[0, -0.7], [9, 0.3]], 'from its end': [[-1.2, 0.2], [9, 0.2]], 'to beside it': [[-9, 1.5], [0.5, -0.75]] };
const bad = Object.entries(cases).filter(([, l]) => { const r = round(l, [K]); return through(l, [K]) < 0 && l.length < 3 && dist(l[0], [0, 0]) > 2 || through(r, [K]) >= 0 || !ends(l, r) || long(r) > long(l) + 2.4; }).map(([n]) => n);
check(!bad.length, `round a basin whichever way one comes, and not far about${bad.length ? `, but for: ${bad.join(', ')}` : ` (${Object.keys(cases).length} ways)`}`);
const behind = round(cases['along its back'], [K]);
check(behind.every((p) => p[1] < 0.45), `on the street's side of it, not between it and the house: ${behind.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' | ')}`);
const free = [[-9, -1.2], [9, -1.2]];
check(round(free, [K]).length === 2, 'a way that is clear of it stays as it was');
const pushed = beside([0.3, -0.4], [K]);
check(pushed && !inStone(K, pushed, 0.2) && pushed[1] < 0 && beside([0.3, -1.2], [K]) === null, `who is pushed into it stands before it: ${pushed?.map((v) => v.toFixed(2)).join(' ')}`);

// ---- The towns.
for (const town of ['ostia', 'pompeii']) {
  const json = (f) => JSON.parse(fs.readFileSync(path.join(DATA, town, f), 'utf8')), C = json('city.json'), X = town === 'pompeii' ? json('crossroads.json') : { doors: C.great, shops: [] };
  const all = C.places.filter((p) => p.kind === 'fountain' || p.kind === 'basin'), stones = basins(C.places);
  const plan = { streets: C.walks, doors: [...C.doors, ...X.doors], great: [], shops: [...C.shops, ...X.shops], baths: [], fountains: all.map((p) => p.at), gates: C.places.filter((p) => p.kind === 'gate').map((p) => p.at), square: null, rise: town === 'ostia' ? 4.42 : 6.24, set: town === 'ostia' ? 19.59 : 17.36 };
  const count = (basins) => {
    const D = new Day({ ...plan, basins }).make(), out = { D, ways: 0, cut: 0, stand: 0 };
    for (const s of D.souls) for (let i = 0; i < s.stays.length; i++) {
      if (s.stays[i].do !== 'in' && stones.some((k) => inStone(k, s.stays[i].p, 0.1))) out.stand++;
      if (i) { out.ways++; if (through(D.way(s, i), stones) >= 0) out.cut++; }
    }
    return out;
  };
  const was = count([]), is = count(stones);
  check(stones.length >= (town === 'ostia' ? 24 : 20) && stones.every((k) => k.a > 0.8 && k.a < 1.3 && k.b > 0.4 && k.b < 1), `${town}: ${stones.length} basins in the streets, of ${all.length} fountains`);
  check(!is.cut && !is.stand && was.cut > 200, `${town}: nobody walks through one of them in ${is.ways} ways, nor stands in it (${was.cut} did, ${was.stand} stood)`);
  const slots = is.D.wells.filter((w) => stones.some((k) => dist(k.c, w[1].p) < 2)), k0 = (w) => stones.find((k) => dist(k.c, w[1].p) < 2);
  const poor = slots.filter((w) => w.some((q) => { const k = k0(w), [s, t] = seen(k, q.p), to = [k.c[0] - q.p[0], k.c[1] - q.p[1]], L = Math.hypot(...to); return Math.abs(s) > k.a || t > -k.b - 0.3 || t < -k.b - 0.7 || (Math.sin(q.yaw) * to[0] + Math.cos(q.yaw) * to[1]) / L < 0.8; }));
  check(slots.length >= stones.length - 2 && !poor.length, `${town}: at ${slots.length} of them there is room to draw water, before it and turned to it${poor.length ? `, but not at ${poor.length}` : ''}`);
  if (town === 'ostia') continue;
  // Today's visitors, along the pavements (people.ts).
  const now = basins(C.places, true), offset = (line, d) => line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], L = dist(a, b) || 1; return [p[0] - ((b[1] - a[1]) / L) * d, -(p[1] + ((b[0] - a[0]) / L) * d)]; });
  const lanes = C.walks.filter((w) => w.line.length > 1).flatMap((w) => [offset(w.line, w.w), offset(w.line, -w.w)]), hit = lanes.filter((l) => through(l, now) >= 0).length, left = lanes.filter((l) => through(clearOf(l, now), now) >= 0).length;
  check(now.length > 8 && hit > 5 && !left, `today, too, ${now.length} fountains stand in the way of ${hit} pavements, and the visitors go round them${left ? `, but for ${left}` : ''}`);
}

console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
