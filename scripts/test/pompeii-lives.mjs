// Checks the people whose day can be followed (src/city3d/lives.ts, day.ts, roles.ts; Phase 3, step 4 of
// docs/pompeii-3d-plan.md) with Node, on the town's own files: that each gets to every stop when their story says, by open
// ground, and finds it as it is told (the shop open, the children at their game); that nobody else stands in their place;
// that those who go with the candidate stay with him; and that who is enslaved, freed or free adds up.
// Usage: node scripts/test/pompeii-lives.mjs
import path from 'node:path';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
async function load(file) {
  const bundle = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent', external: ['astronomy-engine'] });
  const { output } = await bundle.generate({ format: 'esm' });
  const out = path.join(ROOT, '.cache', `test-pompeii-lives-${path.basename(file, '.ts')}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
const [{ Day }, { SunDay }, { POMPEII_LIVES, STALL }, { WalkMap }, { basins }] = await Promise.all(['day', 'sun', 'lives', 'walkmap', 'detour'].map((f) => load(`src/city3d/${f}.ts`)));
const data = path.join(ROOT, 'public/data/city3d/pompeii'), json = (f) => JSON.parse(fs.readFileSync(path.join(data, f), 'utf8'));
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };

const C = json('city.json'), X = json('crossroads.json');
let b = fs.readFileSync(path.join(data, 'walk.bin'));
if (b[0] === 0x1f) b = gunzipSync(b);
const map = WalkMap.read(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
// The city's own places are read from cities.ts as text: it brings the app with it.
const def = fs.readFileSync(path.join(ROOT, 'src/city3d/cities.ts'), 'utf8'), lit = (k) => eval(`(${def.slice(def.indexOf(`  ${k}: [`) + k.length + 4).match(/^\[[\s\S]*?\n?  ?\}?\](?=,\s*(\n|\/\/))/)?.[0] ?? '[]'})`);
const sq = lit('squares')[0], sun = new SunDay(40.7499502, 14.4880982, 79, 10, 15);
const domus = C.houses.flatMap((h) => h.doors.map((d) => ({ at: [d[0], d[1], Math.atan2(h.f[1], h.f[0])], size: h.h ? h.r.length : 0 })));
const D = new Day({
  streets: [...C.walks, ...sq.ways.map((line) => ({ w: 0.5, line }))], doors: [...C.doors, ...X.doors, ...domus.map((d) => d.at)],
  great: domus.filter((d) => d.size).sort((p, q) => q.size - p.size).slice(0, 24).map((d) => d.at), shops: [...C.shops, ...X.shops], baths: lit('baths'),
  fountains: C.places.filter((p) => p.kind === 'fountain').map((p) => p.at), basins: basins(C.places), gates: C.places.filter((p) => p.kind === 'gate').map((p) => p.at),
  square: { from: sq.from, to: sq.to, half: sq.half, school: sq.school, clear: [] }, lives: POMPEII_LIVES, rise: sun.rise, set: sun.set,
}).make();
const clock = (h) => `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`, dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

check(D.lives.length === POMPEII_LIVES.length, `${D.lives.length} people to follow: ${D.lives.map((s) => s.life.id).join(', ')}`);
const texts = fs.readFileSync(path.join(ROOT, 'src/city3d/life-texts.ts'), 'utf8');
for (const s of D.lives) {
  const { id } = s.life, stops = s.life.stops.filter((q) => !q.quiet), got = s.stays.filter((t) => t.stop);
  const story = texts.slice(texts.indexOf(`case '${id}'`)).split(/\n    case '/)[0], untold = stops.filter((q) => !story.includes(`\n        ${q.id}: {`));
  check(got.length === stops.length && !untold.length, `${id}: all ${stops.length} stops are there, each with its story${untold.length ? `, but for ${untold.map((q) => q.id)}` : ''}`);
  const late = got.map((t, i) => [stops[i], t.from - stops[i].from]).filter(([, d]) => Math.abs(d) > 0.05);
  check(!late.length && s.stays.every((t, i) => t.till >= t.from && (!i || t.from >= s.stays[i - 1].till)), `${id}: on time everywhere${late.map(([q, d]) => `, but for ${q.id}: ${Math.round(d * 60)} min`).join('')}`);
  // Where they stand, and their ways there.
  const shut = got.filter((t) => t.do !== 'in' && dist(t.p, [STALL.at[0], -STALL.at[1]]) > 0.1 && !map.near('then', t.p, 0.3));
  check(!shut.length, `${id}: every place to stand is open ground${shut.map((t) => `, but for ${t.stop}`).join('')}`);
  let steps = 0, off = 0; const where = new Set();
  for (let i = 1; i < s.stays.length; i++) {
    const w = D.way(s, i);
    for (let j = 1; j < w.length; j++) { const n = Math.ceil(dist(w[j - 1], w[j]) / 0.5); for (let k = 0; k < n; k++) { steps++; const p = [0, 1].map((c) => w[j - 1][c] + ((w[j][c] - w[j - 1][c]) * k) / n); if (!map.near('then', p, 0.35)) { off++; where.add(`${s.stays[i].stop} ${p[0].toFixed(0)},${(-p[1]).toFixed(0)}`); } } }
  }
  check(off / steps < 0.03, `${id}: ${Math.round(steps / 2)} m on foot in the day, ${((100 * off) / steps).toFixed(1)}% of it not open ground${off ? ` (${[...where].slice(0, 6).join('; ')})` : ''}`);
  // Nobody else in their place while they are there.
  const taken = got.filter((t) => t.do !== 'in').flatMap((t) => D.souls.filter((o) => o !== s && o.stays.some((q) => q.do !== 'in' && dist(q.p, t.p) < 0.45 && q.from < t.till && q.till > t.from)).map((o) => `${t.stop} (${o.role})`));
  const crowded = D.souls.filter((c) => c.with === s).flatMap((c) => c.stays.filter((t) => t.do !== 'in').flatMap((t) => [...(map.near('then', t.p, 0.35) ? [] : [`${c.role}'s place is not open ground`]), ...D.souls.filter((o) => o !== c && o.stays.some((q) => q.do !== 'in' && dist(q.p, t.p) < 0.45 && q.from < t.till && q.till > t.from)).map((o) => `${o.role} by the ${c.role}`)]));
  taken.push(...crowded);
  check(!taken.length, `${id}: nobody else stands where they do${taken.length ? `: ${[...new Set(taken)].join(', ')}` : ''}`);
}
const life = (id) => D.lives.find((s) => s.life.id === id), stop = (id, q) => life(id).stays.find((t) => t.stop === q);
const game = stop('water', 'play'), kids = D.souls.filter((s) => s.stays.some((t) => t.game !== undefined && t.from <= game.from && t.till >= game.till && dist(t.p, game.p) < 5));
check(kids.length >= 2, `the children are at their game when the girl stops by: ${kids.length}, ${kids.filter((s) => s.status === 'enslaved').length} of them enslaved, at ${clock(game.from)}`);
const him = life('candidate'), company = D.souls.filter((s) => s.with === him && s.stays.length > 4);
let apart = 0;
for (const s of company) for (let h = stop('candidate', 'hands').from; h < stop('candidate', 'fullers').till; h += 0.02) {
  const at = (o) => { const { i, on } = Day.at(o, h), t = o.stays[i]; if (on < 0) return t.p; const w = D.way(o, i); let l = 0; for (let j = 1; j < w.length; j++) l += dist(w[j - 1], w[j]); let m = (l * on) / (t.from - o.stays[i - 1].till); for (let j = 1; j < w.length; j++) { const d = dist(w[j - 1], w[j]); if (m <= d) return [0, 1].map((c) => w[j - 1][c] + ((w[j][c] - w[j - 1][c]) * m) / (d || 1)); m -= d; } return t.p; };
  apart = Math.max(apart, dist(at(s), at(him)));
}
check(company.length === 3 && apart < 6, `the candidate's three companions are never more than ${apart.toFixed(1)} m from him`);

// ---- Enslaved, freed, free.
const share = (l, k) => Math.round((100 * l.filter((s) => s.status === k).length) / l.length), of = (...r) => D.souls.filter((s) => r.includes(s.role));
check(share(D.souls, 'enslaved') >= 25 && share(D.souls, 'enslaved') <= 38, `of ${D.souls.length} people out and about, ${share(D.souls, 'enslaved')}% are enslaved, ${share(D.souls, 'freed')}% freed`);
check(D.souls.every((s) => !(s.status === 'enslaved' && (s.kind === 'toga' || s.kind === 'matron'))), 'nobody enslaved wears the toga or the stola, which were for citizens');
check(share(of('water'), 'enslaved') > 50 && share(of('baker'), 'enslaved') > 60, `most of those who fetch the water (${share(of('water'), 'enslaved')}%) and work in the bakeries (${share(of('baker'), 'enslaved')}%) are`);

console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
