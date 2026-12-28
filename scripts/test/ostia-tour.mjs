// Checks what there is to follow in Ostia in 3D (Phase 6, step 5 of docs/pompeii-3d-plan.md) with Node, on the town's own files:
// the four people of src/city3d/ostia-lives.ts get to each stop in time and by open ground, nobody else stands in their place,
// their ways cross where their stories say so, and each stop has its story; and at the stops of the tour (ostia-tour.ts) and
// the places of the quiz (ostia-quiz.ts) one stands on open ground, and sees what is told there at its hour.
// Usage: node scripts/test/ostia-tour.mjs
import path from 'node:path';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DIR = path.join(ROOT, 'public/data/city3d/ostia');
const { rolldown } = await import('rolldown');
/** A module of the app; `L` (the app's two-language texts) gives both, so that they can be read here. */
async function load(file) {
  const bundle = await rolldown({ input: path.join(ROOT, `src/city3d/${file}.ts`), platform: 'neutral', logLevel: 'silent', external: ['astronomy-engine'], plugins: [{ name: 'both', resolveId: (id) => (id.endsWith('app/i18n') ? '\0i18n' : null), load: (id) => (id === '\0i18n' ? 'export const L = (en, es) => ({ en, es }), lang = () => "en";' : null) }] });
  const { output } = await bundle.generate({ format: 'esm' });
  const out = path.join(ROOT, '.cache', `test-ostia-tour-${file}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
const [{ OSTIA_LIVES }, { lifeText }, { POMPEII_LIVES }, { OSTIA_TOURS }, { stopText }, { POMPEII_TOURS }, { ostiaQuestions }, { WalkMap }, { Day }, { SunDay }, { ostiaScenes }, { basins }] = await Promise.all(['ostia-lives', 'life-texts', 'lives', 'ostia-tour', 'tour-texts', 'tour-stops', 'ostia-quiz', 'walkmap', 'day', 'sun', 'ostia-work', 'detour'].map(load));
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const but = (l) => (l.length ? `, but for ${l.slice(0, 8).join(', ')}` : '');
const C = JSON.parse(fs.readFileSync(path.join(DIR, 'city.json'), 'utf8')), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const file = (f) => { let b = fs.readFileSync(path.join(DIR, f)); if (b[0] === 0x1f) b = gunzipSync(b); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const walk = WalkMap.read(file(fs.readdirSync(DIR).find((f) => /^walk-/.test(f)))), free = (p, r = 0.3) => !!walk.near('then', p, r);
// The city's own places are read from cities.ts as text: it brings the app with it.
const src = fs.readFileSync(path.join(ROOT, 'src/city3d/cities.ts'), 'utf8'), def = src.slice(src.indexOf("  id: 'ostia'")), lit = (k, close) => eval(`(${def.match(new RegExp(`\\n  ${k}: ([\\[{][\\s\\S]*?${close}),\\n`))[1]})`);
const sq = lit('squares', '\\n  \\}\\]')[0], stands = lit('stands', '\\n  \\}'), sun = new SunDay(41.754074, 12.288301, 200, 7, 5);
const D = new Day({ streets: [...C.walks, ...sq.ways.map((line) => ({ w: 0.5, line }))], doors: [...C.doors, ...C.great], great: C.great, shops: C.shops, baths: lit('baths', '\\]'), fountains: C.places.filter((p) => p.kind === 'fountain' || p.kind === 'basin').map((p) => p.at), basins: basins(C.places),
  gates: C.places.filter((p) => p.kind === 'gate').map((p) => p.at), square: { from: sq.from, to: sq.to, half: sq.half, school: sq.school, clear: Object.values(stands).map((s) => s.at) }, lives: OSTIA_LIVES, rise: sun.rise, set: sun.set, full: +def.match(/\n  full: ([\d.]+)/)[1] }).make();
const clock = (h) => `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`, words = (t) => t.split(/\s+/).length;
/** What is wrong with the words of a stop, if anything. */
function amiss({ title, text }, name, most = 80) {
  if (!title?.en || !title.es || !text?.en || !text.es) return [`${name} (nothing told)`];
  return ['en', 'es'].flatMap((l) => [...(words(text[l]) < 25 || words(text[l]) > most ? [`${name} (${l}: ${words(text[l])} words)`] : []), ...(title[l].length > 46 ? [`${name} (${l}: its title)`] : []), ...(/—| - /.test(text[l] + title[l]) ? [`${name} (${l}: a dash)`] : [])]);
}

// ---- The four people's days
check(D.lives.length === OSTIA_LIVES.length && !OSTIA_LIVES.some((l) => POMPEII_LIVES.some((m) => m.id === l.id)), `${D.lives.length} people to follow: ${D.lives.map((s) => s.life.id).join(', ')}`);
const S = ostiaScenes(C).flatMap((g) => (g.boat ? [] : g.hands));
for (const s of D.lives) {
  const { id } = s.life, stops = s.life.stops.filter((q) => !q.quiet), got = s.stays.filter((t) => t.stop), story = lifeText(id);
  const untold = stops.flatMap((q) => (story?.stops[q.id] ? amiss(story.stops[q.id], q.id, 70) : [q.id])), spare = Object.keys(story?.stops ?? {}).filter((k) => !stops.some((q) => q.id === k));
  check(got.length === stops.length && story?.name.en && story.who.es && !untold.length && !spare.length, `${id}: all ${stops.length} stops are there, each with its story${but([...untold, ...spare.map((k) => `${k}, a story without a stop`)])}`);
  const late = got.map((t, i) => [stops[i], t.from - stops[i].from]).filter(([, d]) => Math.abs(d) > 0.05);
  check(!late.length && s.stays.length === s.life.stops.length + 1 && s.stays.every((t, i) => t.till >= t.from && (!i || t.from >= s.stays[i - 1].till)), `${id}: on time everywhere${but(late.map(([q, d]) => `${q.id} (${Math.round(d * 60)} min)`))}`);
  const company = D.souls.filter((c) => c.with === s), here = [...got, ...company.flatMap((c) => c.stays)].filter((t) => t.do !== 'in'), shut = here.filter((t) => !free(t.p));
  check(!shut.length, `${id}: every place to stand is open ground${but(shut.map((t) => `${t.stop ?? 'their company'} ${t.p[0].toFixed(1)},${(-t.p[1]).toFixed(1)}`))}`);
  let steps = 0, off = 0; const where = new Set();
  for (let i = 1; i < s.stays.length; i++) {
    const w = D.way(s, i);
    for (let j = 1; j < w.length; j++) { const n = Math.ceil(dist(w[j - 1], w[j]) / 0.5); for (let k = 0; k < n; k++) { steps++; const p = [0, 1].map((c) => w[j - 1][c] + ((w[j][c] - w[j - 1][c]) * k) / n); if (!free(p)) { off++; where.add(`${s.stays[i].stop ?? 'quiet'} ${p[0].toFixed(0)},${(-p[1]).toFixed(0)}`); } } }
  }
  check(off / steps < 0.03, `${id}: ${Math.round(steps / 2)} m on foot in the day, ${((100 * off) / steps).toFixed(1)}% of it not open ground${off ? ` (${[...where].slice(0, 6).join('; ')})` : ''}`);
  // Nobody else in their place while they are there: neither of the town's people, nor of those at work by the river and in the yards.
  const crew = new Set([s, ...company]), taken = [...crew].flatMap((c) => c.stays.filter((t) => t.do !== 'in').flatMap((t) => [
    ...D.souls.filter((o) => o !== c && o.stays.some((q) => q.do !== 'in' && dist(q.p, t.p) < 0.45 && q.from < t.till && q.till > t.from)).map((o) => `${t.stop ?? c.role} (${o.role})`),
    ...S.filter((h) => h.hours.some(([a, b]) => a < t.till && b > t.from) && h.p.some((p) => dist(p, t.p) < 0.45)).map((h) => `${t.stop ?? c.role} (${h.role} at work)`)]));
  check(!taken.length, `${id}: nobody else stands where they do${but([...new Set(taken)])}`);
}
const stay = (id, q) => D.lives.find((s) => s.life.id === id)?.stays.find((t) => t.stop === q), near = [['porter', 'hired', 'shipper', 'ship', 6], ['shipper', 'goose', 'poultry', 'goose', 4], ['porter', 'cup', 'fireman', 'round', 2.5]].map(([a, p, b, q, most]) => {
  const x = stay(a, p), y = stay(b, q), h = Math.max(x.from, y.from), n = Math.min(x.till, y.till) - h, d = dist(x.p, y.p);
  return { ok: n > 0.12 && d < most, said: `${a} and ${b} at ${clock(h)}, ${d.toFixed(1)} m apart for ${Math.round(n * 60)} min` };
});
check(near.every((n) => n.ok), `they meet where their stories say so: ${near.map((n) => n.said).join('; ')}`);

// ---- The tour
const stops = OSTIA_TOURS.flatMap((t) => t.stops.map((s) => ({ ...s, tour: t.id, name: `${t.id}/${s.id}` }))), at = (id) => stops.find((s) => s.name === id);
check(OSTIA_TOURS.length === 1 && !OSTIA_TOURS.some((t) => POMPEII_TOURS.some((p) => p.id === t.id)) && new Set(stops.map((s) => s.name)).size === stops.length, `a tour of its own: ${OSTIA_TOURS.map((t) => `${t.id} (${t.stops.length} stops)`).join(', ')}`);
const views = [...stops.filter((s) => s.stand).map((s) => [s.name, s.stand]), ...Object.entries(stands)], closed = [], blind = [];
for (const [name, { at: [x, y], look: [u, v] }] of views) {
  const p = [x, -y], q = [u, -v], d = Math.min(0.8, dist(p, q)) / dist(p, q);
  if (!free(p, 0.35)) closed.push(name); else if (!walk.clear('then', p, [0, 1].map((k) => p[k] + (q[k] - p[k]) * d))) blind.push(name);
}
check(!closed.length && !blind.length, `at the tour's ${stops.filter((s) => s.stand).length} stops on foot and the ${Object.keys(stands).length} places to go to one stands on open ground, with room in front${but([...closed, ...blind.map((n) => `${n} (a wall)`)])}`);
const far = +def.match(/farthest: (\d+)/)[1], out = stops.filter((s) => s.over && (Math.abs(s.over.at[0]) > 1200 || Math.abs(s.over.at[1]) > 1200 || s.over.high < 12 || Math.hypot(...s.over.from) < s.over.high * 0.5 || Math.hypot(...s.over.from) > far));
check(!out.length, `from the air one looks at the town, not straight down${but(out.map((s) => s.name))}`);
const back = stops.filter((s, i) => i && !s.epoch && s.hour < stops[i - 1].hour);
check(!back.length && stops.every((s) => s.id === 'lamps' ? s.hour > sun.set + 0.5 : s.hour > sun.rise + 1 && s.hour < sun.set - 1), `one after the other through the day, by daylight, and the bar by lamplight${but(back.map((s) => s.name))}`);
const bar = at('port/lamps'), mill = at('port/mill'), busy = (r, h, p, m) => S.filter((x) => x.role === r && x.hours.some(([a, b]) => a < h && b > h) && x.p.some((q) => dist(q, [p[0], -p[1]]) < m)).length;
check(C.shops.filter((s) => s.kind === 'bar' && dist(s.at, bar.stand.look) < 4 && s.hours[0] < bar.hour && s.hours[1] > bar.hour).length === 1 && C.lamps.some((l) => l[3] < bar.hour && l[4] > bar.hour && dist([l[0], -l[1]], bar.stand.look) < 5), 'the bar is open when one gets there, and its lamp is lit');
check(C.mills.some((m) => dist(m.at, mill.stand.look) < 2.5 && m.hours[0] < mill.hour && m.hours[1] > mill.hour), 'the mill is turning');
const crossing = ['porter', 'fireman'].map((id) => D.lives.find((s) => s.life.id === id)).filter((s) => s.stays.some((t) => t.do !== 'in' && t.from < bar.hour && t.till > bar.hour && dist(t.p, [bar.stand.at[0], -bar.stand.at[1]]) < 9)).length;
check(crossing === 2, `the porter and the fireman of the stories are at that bar then (${crossing} of 2)`);
const q = at('port/quay'), dockers = busy('docker', q.hour, q.stand.at, 60), guild = at('port/guilds'), traders = busy('merchant', guild.hour, guild.stand.look, 60) + busy('clerk', guild.hour, guild.stand.look, 60);
check(dockers >= 2 && traders >= 2, `porters are at work on the quay (${dockers}), and traders before their offices (${traders})`);
check(stops.at(-1).id === 'today' && stops.at(-1).epoch === 'compare', 'the end of the port is told last, with today beside it');
const badly = stops.flatMap((s) => amiss(stopText(s.tour, s.id), s.name, s.id === 'today' ? 110 : 80)), told = [...fs.readFileSync(path.join(ROOT, 'src/city3d/ostia-tour-texts.ts'), 'utf8').matchAll(/case '([a-z]+)'/g)].map((m) => m[1]).filter((k) => !stops.some((s) => s.id === k));
check(!badly.length && !told.length, `every stop has its story in both languages, of 25 to 80 words, the last up to 110${but([...badly, ...told.map((k) => `${k}, a story without a stop`)])}`);

// ---- The quiz
const Q = ostiaQuestions(), odd = [];
for (const x of Q) {
  const all = [x.right, ...x.wrong];
  for (const l of ['en', 'es']) {
    if (!x.q[l] || !x.note[l] || all.some((a) => !a[l]) || new Set(all.map((a) => a[l])).size !== 4) odd.push(`${x.id} (${l}: texts)`);
    if (!/\?$/.test(x.q[l]) || x.q[l].length > 95 || x.note[l].length > 200 || all.some((a) => a[l].length > 48)) odd.push(`${x.id} (${l}: too long)`);
    // The right answer isn't given away by its length alone.
    if (x.right[l].length > 2.2 * Math.max(...x.wrong.map((a) => a[l].length))) odd.push(`${x.id} (${l}: the right one stands out)`);
  }
  if (!(x.see.includes('/') ? at(x.see) : stands[x.see])) odd.push(`${x.id} (nothing to see at ${x.see})`);
}
check(Q.length >= 20 && new Set(Q.map((x) => x.id)).size === Q.length && !odd.length, `the quiz: ${Q.length} questions, each with four answers and a place to go and see${but(odd)}`);
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
