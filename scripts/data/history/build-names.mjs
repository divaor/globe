// The names on the border maps of the past in the app's five languages: names.txt (written by hand) →
// public/data/history/names.json, {the map's name: [en, es, pt, fr, de]}; a language that says the same as the English
// is '' and one that is the same from there on is left out. `--check` tells whether the file is up to date, `--list` which
// names have no line: the peoples' own names, the same in every language.
import fs from 'node:fs';
const root = new URL('../../../', import.meta.url), read = (p) => fs.readFileSync(new URL(p, root), 'utf8');
const LANGS = ['en', 'es', 'pt', 'fr', 'de'], dir = 'public/data/history/', errors = [];

// Every name on the maps: a place's own, its overlord's and its wider group's.
const on = new Map();
for (const f of fs.readdirSync(new URL(dir, root)).filter((x) => /^world_.*\.json$/.test(x)).sort()) {
  for (const g of JSON.parse(read(dir + f)).objects.world.geometries) for (const k of ['n', 'd', 'rn', 's', 'p']) { const n = g.properties?.[k]; if (n) { if (!on.has(n)) on.set(n, new Set()); on.get(n).add(f.slice(6, -5)); } }
}

const out = {};
read('scripts/data/history/names.txt').split('\n').forEach((line, i) => {
  if (!line.trim() || line.startsWith('#')) return;
  const at = line.indexOf(' = '), keys = line.slice(0, at).split(' | '), v = line.slice(at + 3).split(' / ').map((x) => x.trim());
  const bad = (t) => errors.push(`line ${i + 1}: ${t} (${line.slice(0, 60)})`);
  if (at < 0 || v.length !== 5 || v.some((x) => !x)) return bad('five names wanted');
  for (const k of keys) {
    if (out[k]) bad(`${k} is written twice`);
    if (!on.has(k)) bad(`${k} is on no map`);
    const en = v[0] === '.' ? k : v[0];
    const row = [en === k ? '' : en, ...v.slice(1).map((x) => (x === '.' || x === en ? '' : x))];
    while (row.length && !row.at(-1)) row.pop();
    out[k] = row;
  }
  if (v.some((x) => /'/.test(x))) bad('a straight apostrophe in a name shown to the reader');
});

// A name in ordinary English words that has no translation: a people's own name has none of these.
const WORDS = /\b(empires?|kingdoms?|states?|culture|tribes?|peoples?|hunters?|farmers|republic|islands?|duchy|sultanate|caliphate|khanate|emirate|confedera\w+|dynasty|colony|colonies|principalit\w+|chiefdoms?|minor|(north|south|east|west)(ern)?|british|french|dutch|spanish|portuguese|german|italian|belgian|union|city|coast|land)\b/i;
const none = [...on.keys()].filter((n) => !out[n]);
const plain = none.filter((n) => WORDS.test(n));
for (const n of plain) errors.push(`${n} (${[...on.get(n)].slice(0, 3).join(', ')}) has a word to translate and no line in names.txt`);
if (process.argv.includes('--list')) console.log(`${none.length} names without a line:\n${none.sort().join(' | ')}\n`);

const json = `{\n${Object.keys(out).sort().filter((k) => out[k].length).map((k) => `${JSON.stringify(k)}:${JSON.stringify(out[k])}`).join(',\n')}\n}\n`;
if (process.argv.includes('--check')) { let have = ''; try { have = read(`${dir}names.json`); } catch { /* none yet */ } if (have !== json) errors.push('public/data/history/names.json is out of date: run node scripts/data/history/build-names.mjs'); }
else if (!errors.length) fs.writeFileSync(new URL(`${dir}names.json`, root), json);
console.log(`old maps' names: ${on.size} on the maps, ${Object.keys(out).length} written (${LANGS.slice(1).map((l, i) => `${l} ${Object.values(out).filter((r) => r[i + 1]).length}`).join(', ')}), ${none.length} left as they are`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
