// Checks the Time machine's dates (src/then/when.ts, v0.65.0) with Node: years and years ago, the bar's scale both
// ways, rounding while dragging, the stops and stepping through them, the ages of the Earth's picture, reading typed
// dates in five languages, links, and the buckets filters cache by. Then the world's numbers (src/then/world.ts) on the
// real public/data/then files, when built.
// Usage: node scripts/test/then.mjs
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
async function load(file) {
  const bundle = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent' });
  const { output } = await bundle.generate({ format: 'esm' });
  // (Written into the project so the packages it still imports resolve from node_modules.)
  const out = path.join(ROOT, '.cache', `test-then-${path.basename(file, '.ts')}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`${out}?${Date.now()}`);
}
const W = await load('src/then/when.ts');

let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const NOW = 2026;

// ---- Years.
check(W.astro(1) === 1 && W.astro(-1) === 0 && W.astro(-500) === -499 && W.fromAstro(0) === -1 && W.fromAstro(-499) === -500, 'no year 0: 1 BC is astronomical 0');
check(W.agoOf(2026, NOW) === 0 && W.agoOf(1, NOW) === 2025 && W.agoOf(-1, NOW) === 2026 && W.agoOf(2030, NOW) === 0, 'years ago count across the BC/AD line without a year 0');
check(W.yearOfAgo(2026, NOW) === -1 && W.yearOfAgo(2025, NOW) === 1 && W.yearOfAgo(534, NOW) === 1492, 'and back');
check(near(W.maOf(W.yearOfMa(66, NOW), NOW), 66), '66 million years ago round trip');
check(W.ageOf(1492, NOW) === 'history' && W.ageOf(-10000, NOW) === 'history' && W.ageOf(-10001, NOW) === 'ice' && W.ageOf(W.yearOfMa(2.6, NOW), NOW) === 'ice' && W.ageOf(W.yearOfMa(3, NOW), NOW) === 'deep' && W.ageOf(W.yearOfMa(4000, NOW), NOW) === 'deep', 'ages: borders from 10,000 BC, ice ages to 2.6 Ma, then the deep past');

// ---- The bar.
check(W.posOfAgo(0) === 1 && W.posOfAgo(4.54e9) === 0 && W.posOfAgo(9e9) === 0, 'the bar runs from the Earth’s first days to today');
let mono = true;
for (let p = 0; p < 1; p += 0.001) if (W.agoOfPos(p + 0.001) > W.agoOfPos(p) + 1e-9) mono = false;
check(mono, 'years ago fall steadily along the bar');
let round = true;
for (const a of [1, 10, 60, 100, 534, 1000, 2026, 5026, 12000, 21000, 123000, 2.6e6, 66e6, 252e6, 1e9, 4e9]) if (!near(W.agoOfPos(W.posOfAgo(a)), a, a * 1e-9 + 1e-6)) round = false;
check(round, 'position ↔ years ago round trip');
check(W.posOf(null, NOW) === 1 && near(W.posOf(1492, NOW), W.posOfAgo(534)), 'today is the end of the bar');
check(W.posOf(1900, NOW) - W.posOf(1800, NOW) > W.posOf(W.yearOfMa(200, NOW), NOW) - W.posOf(W.yearOfMa(300, NOW), NOW), 'recent centuries get room, the deep past is squeezed: a century from 1800 takes more of the bar than 100 million years from 300 Ma');
check(W.yearAtPos(1, NOW) === null && W.yearAtPos(W.posOf(1492, NOW), NOW) === 1492 && Number.isInteger(W.yearAtPos(0.7, NOW)), 'dragging gives whole years in history');
const deep = W.yearAtPos(0.25, NOW), deepAgo = W.agoOf(deep, NOW);
check(deepAgo % 1e6 === 0, `dragging gives round millions in the deep past (${deepAgo})`);
check(W.yearAtPos(W.posOf(-1, NOW), NOW) === -1, 'the bar never lands on a year 0');

// ---- Stops.
const st = W.stops(NOW);
check(st.length >= 50 && st.every((s, i) => i === 0 || W.agoOf(s.y, NOW) < W.agoOf(st[i - 1].y, NOW)), `${st.length} stops, oldest first`);
check(st.every((s) => s.en && s.es && Number.isFinite(s.y)), 'every stop has a year and words in English and Spanish');
const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/history/index.json'), 'utf8'));
const maps = new Set(idx.snapshots.map((s) => s.year));
const hist = st.filter((s) => s.y >= -10000);
check(hist.every((s) => maps.has(s.y)), `the ${hist.length} history stops are on years with a border map`);
check(W.stopAt(1492, NOW)?.en === 'Columbus reaches the Americas' && W.stopAt(1493, NOW) === null && W.stopAt(W.yearOfMa(66, NOW), NOW)?.en === 'The asteroid', 'the stop a date is on');
check(W.nextStop(null, -1, NOW) === 2000 && W.nextStop(2000, 1, NOW) === null && W.nextStop(null, 1, NOW) === undefined, 'from today, back is 2000; forward from 2000 is today');
check(W.nextStop(1492, -1, NOW) === 1400 && W.nextStop(1492, 1, NOW) === 1530 && W.nextStop(1450, -1, NOW) === 1400 && W.nextStop(1450, 1, NOW) === 1492, 'stepping from a stop and from between stops');
check(W.nextStop(W.OLDEST(), -1, NOW) === undefined || W.nextStop(st[0].y, -1, NOW) === undefined, 'nothing before the Earth forms');
let walk = null, n = 0;
do { walk = W.nextStop(walk, -1, NOW); n++; } while (walk !== undefined && n < 200);
check(n === st.length + 1, `stepping back from today visits every stop (${n - 1})`);
check(W.BANDS[0].from === 4.54e9 && W.BANDS.at(-1).to === 0 && W.BANDS.every((b, i) => i === 0 || b.from === W.BANDS[i - 1].to), 'the bands cover the whole bar without gaps');

// ---- Saying a date.
const P = (y) => W.partsOf(y, NOW);
check(P(null).k === 'today' && P(1492).k === 'ad' && P(1492).n === 1492 && P(-500).k === 'bc' && P(-500).n === 500, 'years AD and BC');
check(P(W.yearOfAgo(21000, NOW)).k === 'ka' && P(W.yearOfAgo(21000, NOW)).n === 21000, 'thousands of years ago');
check(P(W.yearOfMa(66, NOW)).k === 'ma' && P(W.yearOfMa(66, NOW)).n === 66 && P(W.yearOfMa(2.6, NOW)).n === 2.6, 'millions of years ago (tenths under 10)');
check(P(W.yearOfMa(2400, NOW)).k === 'ga' && P(W.yearOfMa(2400, NOW)).n === 2.4, 'billions of years ago');

// ---- Links.
check(W.toParam(null, NOW) === null && W.toParam(1492, NOW) === '1492' && W.toParam(-500, NOW) === '-500' && W.toParam(W.yearOfMa(66, NOW), NOW) === '66ma' && W.toParam(W.yearOfAgo(21000, NOW), NOW) === '21ka' && W.toParam(W.yearOfMa(2400, NOW), NOW) === '2.4ga', 'dates in links');
let links = true;
for (const y of [1492, -500, -1, 1, 1914, W.yearOfAgo(21000, NOW), W.yearOfMa(66, NOW), W.yearOfMa(2400, NOW), W.yearOfMa(4540, NOW)]) {
  const back = W.fromParam(W.toParam(y, NOW), NOW);
  if (!near(back, y, Math.max(0.5, W.agoOf(y, NOW) * 1e-6))) { links = false; console.log('   ', y, W.toParam(y, NOW), back); }
}
check(links, 'a link gives back its date');
check(W.fromParam('0', NOW) === undefined && W.fromParam('x', NOW) === undefined && W.fromParam('3000', NOW) === null && W.fromParam(null, NOW) === undefined, 'no year 0, nothing odd, the future is today');

// ---- Typed dates.
const T = (s) => W.parseWhen(s, NOW);
const cases = [
  ['1492', 1492], ['500 BC', -500], ['500 a. C.', -500], ['500 a.C.', -500], ['-500', -500], ['AD 800', 800], ['800 d. C.', 800],
  ['500 av. J.-C.', -500], ['500 v. Chr.', -500], ['today', null], ['hoy', null],
  ['21000 years ago', W.yearOfAgo(21000, NOW)], ['21,000 years ago', W.yearOfAgo(21000, NOW)], ['21 000 years ago', W.yearOfAgo(21000, NOW)],
  ['21 ka', W.yearOfAgo(21000, NOW)], ['hace 21 mil años', W.yearOfAgo(21000, NOW)],
  ['66 Ma', W.yearOfMa(66, NOW)], ['66 million years ago', W.yearOfMa(66, NOW)], ['hace 66 millones de años', W.yearOfMa(66, NOW)],
  ['vor 66 Millionen Jahren', W.yearOfMa(66, NOW)], ['il y a 66 millions d’années', W.yearOfMa(66, NOW)], ['66 milhões de anos', W.yearOfMa(66, NOW)],
  ['2.4 billion', W.yearOfMa(2400, NOW)], ['2,4 Ga', W.yearOfMa(2400, NOW)], ['2.4 mil millones de años', W.yearOfMa(2400, NOW)], ['9 billion', W.yearOfMa(4540, NOW)],
];
let typed = true;
for (const [s, want] of cases) { const got = T(s); if (!(got === want || (got != null && want != null && near(got, want, 1)))) { typed = false; console.log('    ', JSON.stringify(s), '→', got, 'wanted', want); } }
check(typed, `${cases.length} ways of writing a date`);
check(T('') === undefined && T('banana') === undefined && T('0') === undefined && T('0 BC') === undefined, 'nonsense is not a date');

// ---- Buckets.
check(W.bucketOf(null, NOW) === 'now' && W.bucketOf(1492, NOW) === '1492' && W.bucketOf(W.yearOfMa(66.04, NOW), NOW) === W.bucketOf(W.yearOfMa(66, NOW), NOW), 'filters cache by the year, coarser in the deep past');

// ---- The world's numbers at a date (src/then/world.ts), on the real data when built.
const worldFile = path.join(ROOT, 'public/data/then/world.json');
if (fs.existsSync(path.join(ROOT, 'src/then/world.ts'))) {
  const Wd = await load('src/then/world.ts');
  const fake = { pop: [[-9999, 4e6], [1, 230e6], [1900, 1.6e9], [2023, 8e9]], co2: [[-800000, 190], [1850, 285], [2024, 422]], sea: [[-798000, -100], [-19050, -125], [-9000, -50], [1950, 0], [2026, 0.2]] };
  check(near(Wd.seriesAt(fake, 'pop', 1900), 1.6e9) && Wd.seriesAt(fake, 'pop', -20000) === null && near(Wd.seriesAt(fake, 'pop', 2026), 8e9) && near(Wd.seriesAt(fake, 'pop', -10000), 4e6), 'a series at a date: its points (10,000 BC is astronomical −9999), nothing before the first, the last one after');
  const mid = Wd.seriesAt(fake, 'pop', 950);
  check(mid > 230e6 && mid < 1.6e9 && mid < (230e6 + 1.6e9) / 2, 'population between two points grows by a share each year, not on a straight line');
  check(near(Wd.seriesAt(fake, 'co2', 1850), 285) && near(Wd.seriesAt(fake, 'co2', 1937), (285 + 422) / 2, 1), 'CO₂ on a straight line between points');
  const years = idx.snapshots.map((s) => s.year);
  check(Wd.mapYearFor(years, 1492, NOW) === 1492 && Wd.mapYearFor(years, 1491, NOW) === 1400 && Wd.mapYearFor(years, 2025, NOW) === 2010 && Wd.mapYearFor(years, -10000, NOW) === -10000 && Wd.mapYearFor(years, null, NOW) === null, 'the border map: the newest at or before the date');
  check(Wd.mapYearFor(years, W.yearOfAgo(21000, NOW), NOW) === null && Wd.mapYearFor(years, W.yearOfAgo(70000, NOW), NOW) === -123000 && Wd.mapYearFor(years, W.yearOfAgo(400000, NOW), NOW) === null, 'the oldest map stands for the time of the other humans only');
  const slices = [{ id: 'na21.8', region: 'na', ka: 21.8, x: 1950 - 21800 }, { id: 'na13.9', region: 'na', ka: 13.9, x: 1950 - 13900 }, { id: 'na0.93', region: 'na', ka: 0.93, x: 1950 - 930 }, { id: 'eu20', region: 'eu', ka: 20, x: 1950 - 20000 }, { id: 'eu10', region: 'eu', ka: 10, x: 1950 - 10000 }];
  const ids = (y, r = 'na') => Wd.iceFor(slices, fake, y).filter((s) => s.region === r).map((s) => s.id).join();
  check(ids(W.yearOfAgo(21000, NOW)) === 'na21.8' && ids(W.yearOfAgo(14000, NOW)) === 'na21.8' && ids(W.yearOfAgo(13000, NOW)) === 'na13.9' && ids(null) === '' && ids(1950) === 'na0.93', 'ice: the newest slice at or before the date (a young last slice to today); none today');
  check(ids(W.yearOfAgo(9500, NOW), 'eu') === 'eu10' && ids(W.yearOfAgo(8000, NOW), 'eu') === '' && ids(1492, 'eu') === '', 'an old last slice holds for a thousand years only (Europe\'s ice was gone by 9,000 years ago)');
  check(ids(W.yearOfAgo(30000, NOW)) === 'na21.8' && ids(W.yearOfAgo(798000, NOW)) === 'na21.8', 'before the slices: the one with the nearest sea level, when the sea was low');
  if (fs.existsSync(worldFile)) {
    const real = JSON.parse(fs.readFileSync(worldFile, 'utf8'));
    const pop1492 = Wd.seriesAt(real, 'pop', 1492);
    check(pop1492 > 300e6 && pop1492 < 600e6, `world population in 1492 ≈ ${Math.round(pop1492 / 1e6)} million`);
    const sea21 = Wd.seriesAt(real, 'sea', W.yearOfAgo(21000, NOW));
    const sea125 = Wd.seriesAt(real, 'sea', W.yearOfAgo(125000, NOW));
    check(sea125 != null && sea125 > -10 && sea125 < 15, `sea level 125,000 years ago ≈ ${sea125?.toFixed(1)} m`);
    check(sea21 != null && sea21 < -90 && sea21 > -140, `sea level 21,000 years ago ≈ ${Math.round(sea21)} m`);
    const co2 = Wd.seriesAt(real, 'co2', 1700);
    check(co2 > 260 && co2 < 290, `CO₂ in 1700 ≈ ${Math.round(co2)} ppm`);
  } else console.log('skip world.json not built');
} else console.log('skip src/then/world.ts not written yet');

// ---- What filters use to follow the date (src/then/filters.ts) and the people per country (src/then/population.ts).
{
  const F = await load('src/then/filters.ts');
  check(F.begunBy(1900, null) && F.begunBy(1900, 1950) && !F.begunBy(1900, 1850) && !F.begunBy(null, 1950), 'begun by: today everything; at a date only what had started (and nothing undated)');
  check(F.aliveAt(1800, null, null) && !F.aliveAt(1800, 1900, null) && F.aliveAt(1800, 1900, 1850) && !F.aliveAt(1800, 1900, 1950) && !F.aliveAt(1800, 1900, 1700), 'alive at: from its start to its end');
  check(F.windowOf(1815, NOW) === 1 && F.windowOf(1000, NOW) === 10 && F.windowOf(-5000, NOW) === 50 && near(F.windowOf(W.yearOfAgo(1e6, NOW), NOW), 2e4), 'how near counts as "then": a year, a decade, 50 years, a fiftieth of the time ago');
  check(F.happeningAt(1815, null, 1815) && !F.happeningAt(1815, null, 1817) && F.happeningAt(1810, 1820, 1815) && F.happeningAt(-4000, null, -3970), 'happening at: a moment within the window, or a span around the date');
  const Pw = await load('src/then/world.ts');
  const d = { years: [W.astro(-1000), W.astro(1), 1000, 2000], c: { A: [null, 100, 400, 1600], B: [10, 20, 40, 80] } };
  const p1 = Pw.populationIn(d, -500), p2 = Pw.populationIn(d, 500), p3 = Pw.populationIn(d, 2026), p0 = Pw.populationIn(d, -2000);
  check(p1.A === null && near(p1.B, 10 * 2 ** 0.5, 0.01), 'people: none before a country’s first number; on a curve between two');
  check(near(p2.A, 200, 0.6) && near(p2.B, 20 * 2 ** (499 / 999), 0.01), 'people in AD 500: half-way on the curve');
  check(p3.A === 1600 && p3.B === 80 && p0.A === null && p0.B === null, 'people after the last year: its numbers; before the first: none');
  const popFile = path.join(ROOT, 'public/data/then/population.json');
  if (fs.existsSync(popFile)) {
    const real = JSON.parse(fs.readFileSync(popFile, 'utf8'));
    const at = (y) => Pw.populationIn(real, y);
    const esp = at(1492).ESP, chn = at(1492).CHN, ind2000 = at(2000).IND;
    check(esp > 4e6 && esp < 12e6, `Spain in 1492 ≈ ${Math.round(esp / 1e5) / 10} million`);
    check(chn > 60e6 && chn < 200e6, `China in 1492 ≈ ${Math.round(chn / 1e6)} million`);
    check(ind2000 > 900e6 && ind2000 < 1.2e9, `India in 2000 ≈ ${Math.round(ind2000 / 1e6)} million`);
  } else console.log('skip population.json not built');
}

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
