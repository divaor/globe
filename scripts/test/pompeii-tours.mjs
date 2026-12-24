// Checks the guided tours of Pompeii in 3D (src/city3d/tour-stops.ts, tour-texts.ts; Phase 5 of docs/pompeii-3d-plan.md), the quiz
// about it (quiz.ts), what the cards say of how sure we are (sure.ts) and the Herculaneum Gate's three passages with
// Node, on the town's own files: that one can stand at every stop and is not put with one's nose to a wall, that the camera
// stays over the country that is there, that each stop shows what it tells of at its hour (the bar open, the mill turning, the
// one who fetches the water at her fountain), and that every stop has its story, short enough for a phone.
// Usage: node scripts/test/pompeii-tours.mjs
import path from 'node:path';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DIR = path.join(ROOT, 'public/data/city3d/pompeii');
const { rolldown } = await import('rolldown');
/** A module of the app; `L` (the app's two-language texts) gives both, so that they can be read here. */
async function load(file) {
  const bundle = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent', plugins: [{ name: 'both', resolveId: (id) => (id.endsWith('app/i18n') ? '\0i18n' : null), load: (id) => (id === '\0i18n' ? 'export const L = (en, es) => ({ en, es });' : null) }] });
  const { output } = await bundle.generate({ format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);
}
const [{ POMPEII_TOURS }, { stopText }, { WalkMap }, { DATES }, { POMPEII_LIVES }, { pompeiiQuestions }, { sureClasses, evidence }] = await Promise.all(['tour-stops', 'tour-texts', 'walkmap', 'seasons', 'lives', 'quiz', 'sure'].map((f) => load(`src/city3d/${f}.ts`)));
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const json = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), C = json('city.json'), X = json('crossroads.json'), V = json('villas.json'), P = json('port.json');
const map = (f) => { let b = fs.readFileSync(path.join(DIR, f)); if (b[0] === 0x1f) b = gunzipSync(b); return WalkMap.read(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const town = map('walk.bin'), villas = V.walks.map(map), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const stops = POMPEII_TOURS.flatMap((t) => t.stops.map((s) => ({ ...s, tour: t.id, name: `${t.id}/${s.id}` })));

check(POMPEII_TOURS.length === 3 && new Set(stops.map((s) => s.name)).size === stops.length, `${POMPEII_TOURS.length} tours: ${POMPEII_TOURS.map((t) => `${t.id} (${t.stops.length} stops)`).join(', ')}`);

// ---- Where one stands
const shut = [], blind = [];
let foot = 0;
for (const s of stops) {
  if (!s.stand) continue;
  foot++;
  const time = s.epoch === 'now' ? 'now' : 'then', p = [s.stand.at[0], -s.stand.at[1]], q = [s.stand.look[0], -s.stand.look[1]], d = dist(p, q), m = villas.find((v) => v.holds(p)) ?? (town.holds(p) && town.near(time, p, 3) ? town : null);
  // (Out in the open country there is no finer map: the farm tracks and the quay are tried in country.mjs.)
  if (!m) continue;
  if (!m.near(time, p, 0.35)) shut.push(s.name);
  else if (!m.clear(time, p, [0, 1].map((k) => p[k] + ((q[k] - p[k]) * Math.min(d, 0.8)) / d))) blind.push(s.name);
}
check(!shut.length, `at all ${foot} stops on foot one stands on open ground${shut.length ? `, but for ${shut}` : ''}`);
check(!blind.length, `and has room in front${blind.length ? `, but for ${blind}` : ''}`);
const far = stops.filter((s) => s.over && (Math.abs(s.over.at[0]) > 1200 || Math.abs(s.over.at[1]) > 1300 || s.over.high < 12 || Math.hypot(...s.over.from) < s.over.high * 0.5));
check(!far.length, `from the air one looks at places within the country round the town, not straight down${far.length ? `, but for ${far.map((s) => s.name)}` : ''}`);

// ---- When
const day = (s) => s.date ?? 'october', back = POMPEII_TOURS.flatMap((t) => t.stops.filter((s, i) => i && !s.epoch && !t.stops[i - 1].epoch && day(s) === day(t.stops[i - 1]) && s.hour < t.stops[i - 1].hour).map((s) => `${t.id}/${s.id}`));
check(stops.every((s) => DATES.some((d) => d.id === day(s)) && s.hour >= 6.5 && s.hour < 17) && !back.length, `every stop by daylight, one after the other through the day${back.length ? `, but for ${back}` : ''}`);
const at = (id) => stops.find((s) => s.name === id), open = (l, p, h, r) => l.filter((s) => dist(s.at, p) < r && s.hours[0] < h && s.hours[1] > h);
const bar = at('table/bar'), mill = at('table/mill'), fountain = at('table/fountain');
check(open([...C.shops, ...X.shops].filter((s) => s.kind === 'bar'), bar.stand.look, bar.hour, 4).length === 1, 'the bar is open when one gets there');
check(open([...(C.mills ?? []), ...(X.mills ?? [])], mill.stand.look, mill.hour, 2).length === 1, 'the mill is turning');
const water = POMPEII_LIVES.find((l) => l.id === 'water').stops.find((s) => s.by === 'well' && s.from < fountain.hour && s.till > fountain.hour);
check(!!water && dist(water.at, fountain.stand.look) < 3 && C.places.some((p) => p.kind === 'fountain' && dist(p.at, fountain.stand.look) < 1.5), 'and somebody is at the fountain: Elpis, with her jug');
check(at('town/end').epoch === 'now' && POMPEII_TOURS[0].stops.at(-1).id === 'end', 'the eruption is told at the last stop of the first tour, among the ruins of today');
const named = [[at('table/port'), P.spots, 'port'], [at('road/room'), V.spots, 'misteri-room']];
check(named.every(([s, l, id]) => { const q = l.find((x) => x.id === id).stand; return dist(q.at, s.stand.at) < 3; }), 'the quay and the painted room are where Go to has them');

// ---- What is told
const words = (t) => t.split(/\s+/).length, bad = [], long = [];
for (const s of stops) {
  const { title, text } = stopText(s.tour, s.id);
  if (!title?.en || !title.es || !text?.en || !text.es) { bad.push(s.name); continue; }
  for (const l of ['en', 'es']) if (words(text[l]) < 25 || words(text[l]) > (s.id === 'end' ? 110 : 80) || title[l].length > 40) long.push(`${s.name} (${l}: ${words(text[l])} words, title ${title[l].length})`);
  if (/[—]| - /.test(text.en + text.es)) bad.push(`${s.name} (a dash)`);
}
check(!bad.length, `every stop has its story in both languages${bad.length ? `, but for ${bad.join(', ')}` : ''}`);
check(!long.length, `of 25 to 80 words, the eruption's up to 110${long.length ? `, but for ${long.join(', ')}` : ''}`);
const told = [...fs.readFileSync(path.join(ROOT, 'src/city3d/tour-texts.ts'), 'utf8').matchAll(/case '([a-z]+\/[a-z]+)'/g)].map((m) => m[1]), spare = told.filter((t) => !stops.some((s) => s.name === t));
check(!spare.length, `no story without a stop${spare.length ? `: ${spare}` : ''}`);

// ---- The Herculaneum Gate: through the middle and through both sides, then and today
{
  const g = C.places.find((p) => p.kind === 'gate' && p.name.en === 'Herculaneum Gate'), r = g.poly[0], sides = r.slice(1).map((b, i) => [r[i], b, dist(r[i], b)]).sort((a, b) => b[2] - a[2]);
  // (Its long sides run the way one goes through it.)
  const [a, b, L] = sides[0], n = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], d = [-n[1], n[0]], no = [];
  for (const time of ['then', 'now']) for (const s of [0, -4.575, 4.575]) for (let t = -L / 2 + 1; t < L / 2 - 1; t += 0.5) { const p = [g.at[0] + n[0] * t + d[0] * s, -(g.at[1] + n[1] * t + d[1] * s)]; if (!town.near(time, p, s ? 0.45 : 0.3)) no.push(`${time} ${s} ${t.toFixed(1)}`); }
  check(sides[0][2] > 17 && sides[2][2] > 13 && !no.length, `one can walk through all three passages of the Herculaneum Gate (${sides[2][2].toFixed(1)} by ${L.toFixed(1)} m)${no.length ? `, but for ${no.slice(0, 6)}` : ''}`);
}

// ---- The quiz
{
  const Q = pompeiiQuestions(), stands = new Set([...fs.readFileSync(path.join(ROOT, 'src/city3d/cities.ts'), 'utf8').matchAll(/^ {4}([a-z]+\d*): \{ at: \[/gm)].map((m) => m[1])), odd = [];
  for (const q of Q) {
    const all = [q.right, ...q.wrong];
    for (const l of ['en', 'es']) {
      if (!q.q[l] || !q.note[l] || all.some((x) => !x[l]) || new Set(all.map((x) => x[l])).size !== 4) odd.push(`${q.id} (${l}: texts)`);
      if (!/\?$/.test(q.q[l]) || q.q[l].length > 95 || q.note[l].length > 200 || all.some((x) => x[l].length > 48)) odd.push(`${q.id} (${l}: too long)`);
      // The right answer isn't given away by its length alone.
      if (q.right[l].length > 2.2 * Math.max(...q.wrong.map((x) => x[l].length))) odd.push(`${q.id} (${l}: the right one stands out)`);
    }
    if (!(q.see.includes('/') ? stops.some((s) => s.name === q.see) : stands.has(q.see))) odd.push(`${q.id} (nothing to see at ${q.see})`);
  }
  check(Q.length >= 20 && new Set(Q.map((q) => q.id)).size === Q.length && !odd.length, `the quiz: ${Q.length} questions, each with four answers and a place to go and see${odd.length ? `, but for ${odd.join(', ')}` : ''}`);
}

// ---- How sure are we?
{
  const said = ['forum', 'basilica', 'temple', 'theatre', 'amphitheatre', 'baths', 'palaestra', 'quadriporticus', 'shop', 'bar', 'bakery', 'fullery'].filter((k) => !evidence(k)?.en), noted = C.places.filter((p) => p.note).map((p) => p.name.en);
  check(sureClasses().length === 4 && sureClasses().every(([n, t]) => n.en && n.es && t.en && t.es) && !said.length, 'four ways of being sure, each explained, and what each kind of building rests on');
  check(['Herculaneum Gate', 'Water tower'].every((n) => noted.includes(n)), 'the gate and the water tower say what is measured and what is imagined');
}

console.log(failed ? `\n${failed} check(s) of Pompeii's tours failed` : "\nPompeii's tours check out");
process.exit(failed ? 1 : 0);
