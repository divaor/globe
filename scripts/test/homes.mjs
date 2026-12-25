// Checks the two quizzes of Homes of the world (src/learn/homes-quiz.ts, v0.94.0) with Node, on the real homes: Where is
// this home from? (four countries, one right, no name that says it, none of the others a country where it is built) and
// What was it built for? (four problems, one right, no other that the home also solves), and the same from the same seed.
// Usage: node scripts/test/homes.mjs
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
const bundle = await rolldown({ input: path.join(ROOT, 'src/learn/homes-quiz.ts'), platform: 'neutral', logLevel: 'silent' });
const { output } = await bundle.generate({ format: 'esm' });
const G = await import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const seeded = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let x = Math.imul(a ^ (a >>> 15), a | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };

const homes = J('public/data/homes/homes.json').homes, byId = new Map(homes.map((h) => [h.id, h]));
const facts = J('public/data/attributes/countries.json').data;
const isos = [...new Set(homes.flatMap((h) => h.c))];
const name = new Intl.DisplayNames(['en'], { type: 'region' }), es = new Intl.DisplayNames(['es'], { type: 'region' });
const a2 = Object.fromEntries(isos.map((k) => [k, facts[k]?.iso_a2 ?? null]));
const names = (k) => (a2[k] ? [name.of(a2[k]), es.of(a2[k])] : []);
const near = (k) => isos.filter((x) => x !== k).slice(0, 20);
const ANSWERS = ['cold', 'heat', 'rain', 'flood', 'wind', 'snow', 'quake', 'moving', 'many', 'defence', 'little'];

const askable = homes.filter((h) => h.s !== 'past' && !G.saysWhere(h, names(h.c[0])));
if (process.argv.includes('--list')) console.log(askable.map((h) => `${h.n[0]} / ${h.n[1]} = ${h.c[0]}`).join('\n'));
check(askable.length >= 80, `${askable.length} homes can be asked in "Where is this home from?"`);
for (const id of ['ger', 'yaodong', 'fale', 'hogan']) if (byId.has(id)) check(askable.some((h) => h.id === id), `${byId.get(id).n[0]} can be asked`);
for (const id of ['thai-house', 'malay-house', 'hong-kong-village-house', 'nairobi-tenement', 'balinese-compound', 'damascus-courtyard-house']) if (byId.has(id)) check(!askable.some((h) => h.id === id), `${byId.get(id).n[0]} is not asked: its name says it`);

let from = 0, why = 0, bad = [];
for (let s = 1; s <= 200; s++) {
  const a = G.homeFromQs(homes, 10, seeded(s), near, names), b = G.homeWhyQs(homes, 10, seeded(s), ANSWERS);
  if (a.length !== 10 || b.length !== 10) bad.push(`seed ${s}: ${a.length} and ${b.length} questions`);
  for (const q of a) {
    const h = byId.get(q.id); from++;
    if (q.options.length !== 4 || new Set(q.options).size !== 4 || q.options.filter((x) => h.c.includes(x)).length !== 1 || !q.options.includes(q.answer)) bad.push(`from ${q.id}: ${q.options}`);
  }
  for (const q of b) {
    const h = byId.get(q.id); why++;
    if (q.options.length !== 4 || new Set(q.options).size !== 4 || q.options.filter((x) => h.a.includes(x)).length !== 1 || q.answer !== h.a[0]) bad.push(`why ${q.id}: ${q.options}`);
  }
}
check(!bad.length, `${from} and ${why} questions have four answers and one right${bad.length ? `: ${bad.slice(0, 5).join('; ')}` : ''}`);
const one = JSON.stringify(G.homeFromQs(homes, 10, seeded(7), near, names)), two = JSON.stringify(G.homeFromQs(homes, 10, seeded(7), near, names));
check(one === two, 'the same seed gives the same questions');
console.log(failed ? `${failed} failed` : 'all homes quiz checks passed');
process.exit(failed ? 1 : 0);
