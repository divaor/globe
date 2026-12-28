// Checks the day of Pompeii's people (src/city3d/day.ts, streets.ts, sun.ts; Phase 3, step 2 of docs/pompeii-3d-plan.md)
// with Node, on the town's own files: the streets make one network and people's ways keep to the pavements, everyone's day
// hangs together, the town fills and empties as the hours go, shops have their keepers while they are open, and the night
// sky is turned the right way.
// Usage: node scripts/test/day.mjs
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
async function load(file) {
  const bundle = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent', external: ['astronomy-engine'] });
  const { output } = await bundle.generate({ format: 'esm' });
  const out = path.join(ROOT, '.cache', `test-day-${path.basename(file, '.ts')}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
const { Day, playerAt } = await load('src/city3d/day.ts'), { SunDay } = await load('src/city3d/sun.ts'), { basins } = await load('src/city3d/detour.ts');
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/city3d/pompeii', f), 'utf8'));
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };

const C = json('city.json'), X = json('crossroads.json'), light = json('light.json');
// The city's own places are read from cities.ts as text: it brings the app with it.
const def = fs.readFileSync(path.join(ROOT, 'src/city3d/cities.ts'), 'utf8'), lit = (k) => eval(`(${def.slice(def.indexOf(`  ${k}: [`) + k.length + 4).match(/^\[[\s\S]*?\n?  ?\}?\](?=,\s*(\n|\/\/))/)?.[0] ?? '[]'})`);
const sq = lit('squares')[0], baths = lit('baths');
const domus = C.houses.flatMap((h) => h.doors.map((d) => ({ at: [d[0], d[1], Math.atan2(h.f[1], h.f[0])], size: h.h ? h.r.length : 0 })));
const sun = new SunDay(40.7499502, 14.4880982, 79, 10, 15);
const plan = {
  streets: [...C.walks, ...sq.ways.map((line) => ({ w: 0.5, line }))], doors: [...C.doors, ...X.doors, ...domus.map((d) => d.at)],
  great: domus.filter((d) => d.size).sort((a, b) => b.size - a.size).slice(0, 24).map((d) => d.at), shops: [...C.shops, ...X.shops], baths,
  fountains: C.places.filter((p) => p.kind === 'fountain').map((p) => p.at), basins: basins(C.places), gates: C.places.filter((p) => p.kind === 'gate').map((p) => p.at),
  square: { from: sq.from, to: sq.to, half: sq.half, school: sq.school, clear: [] }, rise: sun.rise, set: sun.set,
};
const D = new Day(plan).make(), again = new Day(plan).make(), { net } = D;

// ---- The streets.
const from = net.by([0, 0]), lost = plan.doors.map(([x, y]) => net.by([x, -y])).filter(Boolean).filter((o) => net.far(from, o) === Infinity).length;
check(net.nodes.length > 250 && lost === 0, `the streets are one network: ${net.nodes.length} corners, no door out of reach (${lost})`);
const b = fs.readFileSync(path.join(ROOT, 'public/data/city3d/pompeii/walk.bin')), { gunzipSync } = await import('node:zlib'), raw = b[0] === 0x1f ? gunzipSync(b) : b;
const { WalkMap } = await load('src/city3d/walkmap.ts'), map = WalkMap.read(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
let steps = 0, off = 0, bent = 0;
for (let k = 0; k < D.souls.length; k += 9) {
  const s = D.souls[k];
  for (let i = 1; i < s.stays.length; i += 3) {
    const w = net.walk(s.stays[i - 1].on, s.stays[i].on, s.aside, s.cross);
    if (w.some((p) => !Number.isFinite(p[0] + p[1]))) bent++;
    for (let j = 1; j < w.length; j++) { const L = Math.hypot(w[j][0] - w[j - 1][0], w[j][1] - w[j - 1][1]); for (let d = 0; d < L; d += 1) { steps++; if (!map.near('then', [w[j - 1][0] + ((w[j][0] - w[j - 1][0]) * d) / L, w[j - 1][1] + ((w[j][1] - w[j - 1][1]) * d) / L], 0.3)) off++; } }
  }
}
check(!bent && steps > 100000 && off / steps < 0.025, `people's ways keep to open ground: ${((100 * off) / steps).toFixed(1)}% of ${Math.round(steps / 1000)} km is not`);

// ---- Everyone's day.
const bad = D.souls.filter((s) => s.stays.some((t, i) => t.till < t.from || (i && t.from < s.stays[i - 1].till) || t.till > 24.001) || s.stays[0].from !== 0).length;
check(D.souls.length > 6000 && !bad, `${D.souls.length} people's days hang together (${bad} do not)`);
let quick = 0, trips = 0;
for (const s of D.souls) for (let i = 1; i < s.stays.length; i++) { const h = s.stays[i].from - s.stays[i - 1].till, m = net.far(s.stays[i - 1].on, s.stays[i].on); trips++; if (m > 30 && m / (h * 3600) > 1.9) quick++; }
check(!quick, `nobody has to run to be on time (${quick} of ${trips} ways)`);
check(JSON.stringify(D.souls.slice(0, 400)) === JSON.stringify(again.souls.slice(0, 400)), 'the same day every time it is made');
const slots = new Map();
for (const s of D.souls) for (const t of s.stays) if (['look', 'talk', 'listen', 'stand'].includes(t.do)) { const k = `${t.p[0].toFixed(2)},${t.p[1].toFixed(2)}`; if (!slots.has(k)) slots.set(k, []); slots.get(k).push([t.from, t.till]); }
let shared = 0;
for (const l of slots.values()) { l.sort((p, q) => p[0] - q[0]); for (let i = 1; i < l.length; i++) if (l[i][0] < l[i - 1][1] - 0.001) shared++; }
check(!shared, `no two stand in the same place at once (${shared})`);

// ---- The town by the hour.
const at = (h) => { const n = { walk: 0, out: 0, counter: 0, play: 0 }; for (const s of D.souls) { const { i, on } = Day.at(s, h), d = s.stays[i].do; if (on >= 0) n.walk++; else if (d === 'counter') n.counter++; else if (['nuts', 'ball', 'tag'].includes(d)) n.play++; else if (d !== 'in') n.out++; } return n; };
const T = Object.fromEntries([4.5, 6.5, 9, 13, 14.7, 16, 19, 21.5, 23.9].map((h) => [h, at(h)])), about = (h) => T[h].walk + T[h].out;
check(about(9) > 800 && about(13) < about(9) * 0.6 && about(14.7) > about(13) && about(19) < about(9) * 0.35 && about(21.5) < about(19) && about(23.9) < 12, `the town fills and empties: ${Object.keys(T).map((h) => `${h} h ${about(h)}`).join(', ')}`);
check(T[14.7].play > 60 && T[9].play < T[14.7].play && !T[19].play && !T[6.5].play, `children play after the heat of the day: ${T[9].play} at 9, ${T[14.7].play} at 14:42, ${T[19].play} at 19`);
const open = (h) => plan.shops.filter((s) => s.hours && h >= s.hours[0] + 0.05 && h < s.hours[1] - 0.05).length;
check([9, 14.7, 19].every((h) => Math.abs(T[h].counter - open(h)) <= open(h) * 0.1), `the open shops have their keepers: ${[9, 14.7, 19].map((h) => `${T[h].counter} of ${open(h)}`).join(', ')}`);
const kinds = (h) => Object.entries(plan.shops.filter((s) => s.hours && h >= s.hours[0] && h < s.hours[1]).reduce((o, s) => ({ ...o, [s.kind]: (o[s.kind] ?? 0) + 1 }), {}));
check(kinds(4.9).every(([k]) => k === 'bakery') && kinds(19).every(([k]) => k === 'bar') && kinds(19)[0][1] > 60, `before dawn only the bakers, after dark only the bars: ${JSON.stringify(kinds(4.9))}, ${JSON.stringify(kinds(19))}`);
check(D.games.every((g) => { const p = Array.from({ length: g.players }, (_, i) => playerAt(g, i)); return p.every((q, i) => p.every((r, j) => i === j || Math.hypot(q[0] - r[0], q[1] - r[1]) > 0.7)); }), `${D.games.length} places to play, with room for each player`);

// ---- The lamps and the sky.
const bars = plan.shops.filter((s) => s.kind === 'bar'), lamps = light.lamps.at;
check(bars.every((s) => lamps.some((l) => Math.hypot(l[0] - s.at[0], l[1] + s.at[1]) < 4 && Math.abs(l[4] - s.hours[1]) < 0.011)), `a lamp burns in each of the ${bars.length} bars until it closes`);
const sky = sun.sky(20), t = sky.turn, det = t[0] * (t[4] * t[8] - t[5] * t[7]) - t[1] * (t[3] * t[8] - t[5] * t[6]) + t[2] * (t[3] * t[7] - t[4] * t[6]);
// What the sky turns about between two hours: the pole, due north, as high as the town's latitude.
const u = sun.sky(23).turn, R = [0, 1, 2].map((i) => [0, 1, 2].map((j) => u[i * 3] * t[j * 3] + u[i * 3 + 1] * t[j * 3 + 1] + u[i * 3 + 2] * t[j * 3 + 2]));
const ax = [R[2][1] - R[1][2], R[0][2] - R[2][0], R[1][0] - R[0][1]], L = Math.hypot(...ax), pole = ax.map((v) => (v / L) * -Math.sign(ax[2])), alt = (Math.asin(pole[1]) * 180) / Math.PI;
check(Math.abs(det - 1) < 1e-6 && Math.abs(alt - 40.75) < 0.2 && Math.abs(pole[0]) < 0.01 && pole[2] < 0, `the stars turn about the pole, ${alt.toFixed(1)}° up in the north`);
const moon = (h) => (Math.asin(sun.sky(h).moon[1]) * 180) / Math.PI;
check(moon(18.5) > 8 && moon(20.5) < 0 && sun.at(17).alt > 0 && sun.at(17.6).alt < 0, `the Moon, a crescent, is up at 18:30 (${moon(18.5).toFixed(0)}°) and down by 20:30 (${moon(20.5).toFixed(0)}°)`);

console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
