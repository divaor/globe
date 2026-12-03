// Checks Companies of the world (src/companies/logic.ts and public/data/companies, v0.64.0) with Node: the two files
// joined (a place shared, owners linked across files, a chain of owners), and the three quizzes: Where is it from?
// (four countries, one right, a name that says its country left out), Which is the oldest? (four companies founded
// years apart, the oldest right, none owning another), Who owns it? (four owners, one right, none owning it further
// up), the same questions from the same seed. Then the real data: well-known companies where they belong, with the
// right owner and ownership, and enough questions for each quiz.
// Usage: node scripts/test/companies.mjs
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
const bundle = await rolldown({ input: path.join(ROOT, 'src/companies/logic.ts'), platform: 'neutral', logLevel: 'silent' });
const { output } = await bundle.generate({ format: 'esm' });
const G = await import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
/** mulberry32: the same questions from the same seed. */
const seeded = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };

// ---- A small made-up world: 12 countries in three parts, 40 companies, some owned by others. Their names (N00 Corp,
// N01 Corp…) share no first word, which would give an owner away in Who owns it?
const S = ['finance', 'tech', 'media', 'vehicles', 'transport', 'energy', 'industry', 'consumer', 'food', 'health', 'services', 'other'];
const countries = ['AAA', 'AAB', 'AAC', 'AAD', 'BBA', 'BBB', 'BBC', 'BBD', 'CCA', 'CCB', 'CCC', 'CCD'];
const places = countries.map((c, i) => [`Town ${c}`, 0, i * 10, i, c, 1]);
const row = (i, o = {}) => [`Q${1000 + i}`, o.sl ?? 30 + i, o.name ?? `N${String(i).padStart(2, '0')} Corp`, 0, 0, 0, o.place ?? i % 12, countries[o.place ?? i % 12], o.founded === undefined ? 1800 + i * 7 : o.founded, 0, o.sector ?? i % 12, o.own ?? 'p', 'n', o.parent ?? 0, 0, 0, 0, 0, 0, 0];
const first = { places, rows: [] };
for (let i = 0; i < 30; i++) first.rows.push(row(i, i >= 20 && i < 26 ? { parent: `Q${1000 + i - 20}`, own: 'g' } : {}));
first.rows.push(row(30, { name: 'Bank of Country AAA', place: 0 }));
// The second file: its own copy of a town, and companies owned by the first file's.
const second = { places: [['Town AAB', 0, 10, 1, 'AAB', 1], ['Village', 'Pueblo', 5, 5, 'AAA', 0]], rows: [] };
for (let i = 31; i < 40; i++) second.rows.push(row(i, { place: i % 2, parent: `Q${1000 + i - 30}`, own: 'g', sl: 26 }));
second.rows[0][6] = 0; // Town AAB, as the first file's
const d = G.emptyData();
G.join(d, first);
check(d.companies.length === 31 && d.version === 1, `the first file: ${d.companies.length} companies`);
G.join(d, second);
check(d.companies.length === 40 && d.version === 2, `both files: ${d.companies.length} companies`);
check(d.places.length === 13, `a town in both files is one place (${d.places.length} places)`);
const c31 = d.byId.get('Q1031'), c1 = d.byId.get('Q1001');
check(c31.place === c1.place && c31.parent === c1, 'a company of the second file joins its owner and its town in the first');
check(c1.kids.includes(c31) && c1.kids.includes(d.byId.get('Q1021')), `an owner knows its subsidiaries in both files (${c1.kids.map((k) => k.id).join(', ')})`);
check(G.chainOf(c31).map((x) => x.id).join() === 'Q1001' && G.topOf(c31) === c1, 'a chain of owners, and the one at the top');
check(d.byId.get('Q1037').place.name[1] === 'Pueblo' && !d.byId.get('Q1037').place.exact, 'a place with a Spanish name, not exact (the country\'s)');
check(G.periodOf(1799) === 'old' && G.periodOf(1946) === 'postwar' && G.periodOf(2024) === 'new' && G.periodOf(null) === null, 'founding periods');

// Where is it from?
const near = (k) => countries.filter((x) => x[0] === k[0]);
const names = (k) => [`Country ${k}`];
const fq = G.fromQuestions(d, 10, seeded(7), near, names);
check(fq.length === 10, `Where is it from?: 10 questions (${fq.length})`);
check(fq.every((q) => q.options.length === 4 && new Set(q.options).size === 4 && q.options.includes(q.country) && d.byId.get(q.id).country === q.country), 'four different countries, one of them the right one');
check(fq.every((q) => q.options.filter((o) => o[0] === q.country[0]).length >= 2), 'wrong countries of the same part of the world first');
check(!fq.some((q) => q.id === 'Q1030'), 'a company named after its country is never asked');
check(JSON.stringify(G.fromQuestions(d, 10, seeded(7), near, names)) === JSON.stringify(fq), 'the same questions from the same seed');
// Which is the oldest?
const oq = G.olderQuestions(d, 5, seeded(3));
check(oq.length >= 3, `Which is the oldest?: ${oq.length} questions`);
check(oq.every((q) => q.ids.length === 4 && q.ids.includes(q.answer) && q.ids.every((id) => d.byId.get(id).founded >= d.byId.get(q.answer).founded)), 'four companies, the oldest the answer');
check(oq.every((q) => q.ids.every((a) => q.ids.every((b) => a === b || Math.abs(d.byId.get(a).founded - d.byId.get(b).founded) >= 5))), 'founded at least five years apart');
check(oq.every((q) => q.ids.every((a) => q.ids.every((b) => d.byId.get(a).parent !== d.byId.get(b)))), 'none of them owns another');
// Who owns it?
const wq = G.ownerQuestions(d, 10, seeded(5));
check(wq.length >= 4, `Who owns it?: ${wq.length} questions`);
check(wq.every((q) => q.options.length === 4 && new Set(q.options).size === 4 && q.options.includes(q.owner) && d.byId.get(q.id).parent.id === q.owner), 'four owners, one of them the right one');
check(wq.every((q) => q.options.every((o) => o === q.owner || !G.chainOf(d.byId.get(q.id)).some((x) => x.id === o))), 'no wrong owner owns it further up');
check(new Set(wq.map((q) => q.owner)).size === wq.length, 'each owner asked about once');

// ---- The real data.
const OUT = 'public/data/companies/companies.json', MORE = 'public/data/companies/more.json';
if (fs.existsSync(path.join(ROOT, OUT))) {
  const r = G.emptyData();
  G.join(r, J(OUT));
  const n1 = r.companies.length;
  G.join(r, J(MORE));
  check(n1 > 4000 && r.companies.length > 10000, `the real lists: ${n1} companies first, ${r.companies.length} in all`);
  const countriesSeen = new Set(r.companies.map((c) => c.country));
  check(countriesSeen.size >= 170, `companies of ${countriesSeen.size} countries`);
  const is = (id, label, test, msg) => { const c = r.byId.get(id); check(!!c && test(c), `${label}: ${msg}${c ? ` (${c.name[0]}: ${c.country}, ${c.place.name[0]}, ${c.founded}, ${c.sector}, ${c.own}, ${c.reach}${c.parent ? `, part of ${c.parent.name[0]}` : ''})` : ' (missing)'}`); };
  is('Q53268', 'Toyota', (c) => c.country === 'JPN' && c.founded === 1937 && c.sector === 'vehicles' && c.reach === 'global', 'Japanese, 1937, vehicles, worldwide');
  is('Q160746', 'Nestlé', (c) => c.country === 'CHE' && c.sector === 'food' && c.own === 'listed', 'Swiss, food, listed');
  is('Q871308', 'Pemex', (c) => c.country === 'MEX' && c.own === 'state' && c.sector === 'energy', 'Mexican, state-owned, energy');
  is('Q679322', 'Saudi Aramco', (c) => c.country === 'SAU' && c.own === 'state' && c.sector === 'energy', 'Saudi, state-owned, energy');
  is('Q380', 'Meta Platforms', (c) => c.country === 'USA' && c.sector === 'tech' && c.reach === 'global', 'American, tech, worldwide');
  is('Q188217', 'SEAT', (c) => c.country === 'ESP' && G.chainOf(c).some((x) => x.id === 'Q156578'), 'Spanish, in the Volkswagen Group');
  is('Q23317', 'Audi', (c) => c.country === 'DEU' && c.sector === 'vehicles' && c.parent?.id === 'Q156578', 'German, vehicles, owned by the Volkswagen Group');
  is('Q156578', 'Volkswagen Group', (c) => c.kids.length >= 5 && G.groupOf(c).some((x) => x.id === 'Q188217'), 'owns SEAT and more on the map');
  is('Q775031', 'Grupo Bimbo', (c) => c.country === 'MEX' && c.sector === 'food', 'Mexican, food');
  is('Q6496310', 'Banco Santander', (c) => c.country === 'ESP' && c.sector === 'finance' && c.own === 'listed', 'Spanish bank, listed');
  is('Q163327', 'Mondragon Corporation', (c) => c.country === 'ESP' && c.own === 'coop', 'a co-operative');
  // Wikidata gives IKEA no country and no headquarters, only its country of origin.
  is('Q54078', 'IKEA', (c) => c.country === 'SWE' && c.sector === 'consumer', 'Swedish, shops and consumer goods');
  // Well known all over the world, each of them in the lists.
  const famous = { Q38076: "McDonald's", Q483551: 'Walmart', Q3884: 'Amazon', Q95: 'Google', Q312: 'Apple', Q2283: 'Microsoft', Q20718: 'Samsung Electronics', Q478214: 'Tesla', Q3295867: 'The Coca-Cola Company', Q54078: 'IKEA', Q191615: 'Pizza Hut', Q509349: 'Decathlon', Q37158: 'Starbucks', Q177054: 'Burger King' };
  const missing = Object.entries(famous).filter(([q]) => !r.byId.has(q)).map(([, n]) => n);
  check(!missing.length, `the world's best known are in: ${Object.values(famous).join(', ')}${missing.length ? ` (missing: ${missing.join(', ')})` : ''}`);
  // Services of a company, and brands with no country of their own, are not companies.
  const not = { Q9366: 'Gmail', Q866: 'YouTube', Q355: 'Facebook', Q79576: 'Google Play', Q150248: 'Metacritic', Q15954223: 'Redmi' };
  const wrong = Object.entries(not).filter(([q]) => r.byId.has(q)).map(([, n]) => n);
  check(!wrong.length, `services and brands alone are not: ${Object.values(not).join(', ')}${wrong.length ? ` (in: ${wrong.join(', ')})` : ''}`);
  const byOwn = (o) => r.companies.filter((c) => c.own === o).length;
  // Co-operatives are few among the best-known companies (Crédit Agricole, Rabobank, Migros, Arla, Fonterra, Mondragon…).
  check(['listed', 'private', 'state', 'coop', 'group'].every((o) => byOwn(o) > (o === 'coop' ? 25 : 50)), `every kind of owner: ${['listed', 'private', 'state', 'coop', 'group'].map((o) => `${o} ${byOwn(o)}`).join(', ')}`);
  const byReach = (o) => r.companies.filter((c) => c.reach === o).length;
  check(['global', 'international', 'regional', 'national', 'local'].every((o) => byReach(o) > 50), `every reach: ${['global', 'international', 'regional', 'national', 'local'].map((o) => `${o} ${byReach(o)}`).join(', ')}`);
  const other = r.companies.filter((c) => c.sector === 'other').length;
  check(other < r.companies.length * 0.12, `few without a sector (${other})`);
  const first2 = G.emptyData();
  G.join(first2, J(OUT));
  const m = J('public/data/base/countries-meta.json');
  const rn = (k) => [m[k]?.n, m[k]?.es].filter(Boolean);
  const nr = (k) => Object.keys(m).filter((x) => m[x].sr === m[k]?.sr);
  check(G.fromQuestions(first2, 10, seeded(1), nr, rn).length === 10 && G.olderQuestions(first2, 10, seeded(1)).length === 10 && G.ownerQuestions(first2, 10, seeded(1)).length === 10, 'ten questions for each quiz from the first file');
}

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
