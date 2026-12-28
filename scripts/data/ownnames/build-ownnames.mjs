#!/usr/bin/env node
/**
 * What each country calls itself (v0.102.0): checks names.json and writes public/data/attributes/own-names.json, which
 * the filter "What countries call themselves", the line on every country's card and the search read.
 *
 *   node scripts/data/ownnames/build-ownnames.mjs           checks and writes
 *   node scripts/data/ownnames/build-ownnames.mjs --check   fails when something is wrong or the file is out of date
 *   node scripts/data/ownnames/build-ownnames.mjs --cldr    lists where our names differ from Unicode's (to look at by eye)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const OUT = path.join(ROOT, 'public/data/attributes/own-names.json');
const src = read('scripts/data/ownnames/names.json');
const meta = read('public/data/base/countries-meta.json');
const langs = { ...read('public/data/attributes/regional-languages.json').languages, ...read('public/data/attributes/countries.json').fields.languages.categories };
const errors = [];
/** Letters a reader of English or Spanish can read: Latin, its accents, spaces and punctuation. */
const latin = (s) => /^[\p{Script=Latin}\p{M}\p{P}\s]+$/u.test(s.replace(/[ʻʼ]/g, ''));

for (const id of Object.keys(meta)) {
  const n = src.names[id], none = src.none[id];
  if (!n && !none) errors.push(`${id} (${meta[id].n}): no name, and no reason for having none`);
  if (n && none) errors.push(`${id}: has a name and a reason for having none`);
}
for (const id of [...Object.keys(src.names), ...Object.keys(src.none)]) if (!meta[id]) errors.push(`${id}: not a country of the map`);
const used = new Set();
for (const [id, list] of Object.entries(src.names)) {
  if (!list.length) errors.push(`${id}: an empty list`);
  const seen = new Set();
  for (const e of list) {
    const at = `${id} "${e.name}"`;
    if (e.name !== e.name.normalize('NFC') || e.name !== e.name.trim() || /'/.test(e.name)) errors.push(`${at}: write it composed (NFC), trimmed and with a curly apostrophe`);
    if (!e.langs?.length) errors.push(`${at}: in no language`);
    for (const l of e.langs ?? []) { if (langs[l]) used.add(l); else errors.push(`${at}: the app has no name for the language ${l}`); }
    if (latin(e.name) && e.read) errors.push(`${at}: already in our letters, it needs no reading`);
    if (!latin(e.name) && !(e.read && latin(e.read))) errors.push(`${at}: in another script, it needs how it is read, in our letters`);
    const k = `${e.name}|${e.langs}`;
    if (seen.has(k)) errors.push(`${at}: twice`);
    seen.add(k);
  }
}

if (process.argv.includes('--cldr')) {
  const alone = (s) => s.normalize('NFC').replace(/[’'ʻʼ]/g, '’').toLowerCase();
  for (const [id, list] of Object.entries(src.names)) for (const e of list) for (const l of e.langs) {
    const loc = { yue: 'zh-Hant-HK', cnr: 'sr-Latn-ME', prs: 'fa-AF', smi: 'se', ber: 'zgh' }[l] ?? (id === 'TWN' ? 'zh-Hant' : Intl.getCanonicalLocales(l)[0]);
    if (!meta[id].a2 || !Intl.DisplayNames.supportedLocalesOf([loc]).length) continue;
    const c = new Intl.DisplayNames([loc], { type: 'region' }).of(meta[id].a2);
    if (alone(c) !== alone(e.name)) console.log(`${id} ${l}: ours ${e.name}, Unicode ${c}`);
  }
}

const out = {
  source: 'UNGEGN List of Country Names (the UN’s experts on geographical names), Unicode CLDR and the countries’ own governments; see SOURCES.md',
  languages: Object.fromEntries([...used].sort().map((l) => [l, { en: langs[l].en, es: langs[l].es }])),
  names: Object.fromEntries(Object.entries(src.names).sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, l]) => [id, l.map((e) => (e.read ? [e.name, e.langs.join(), e.read] : [e.name, e.langs.join()]))])),
};
const text = `{\n "source": ${JSON.stringify(out.source)},\n "languages": ${JSON.stringify(out.languages)},\n "names": {\n${Object.entries(out.names).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n }\n}\n`;
if (!errors.length) {
  if (process.argv.includes('--check')) { if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== text) errors.push('public/data/attributes/own-names.json is out of date: run node scripts/data/ownnames/build-ownnames.mjs'); }
  else fs.writeFileSync(OUT, text);
}
if (errors.length) { console.error(`Own names: ${errors.length} problems\n  ${errors.join('\n  ')}`); process.exit(1); }
console.log(`own names: ${Object.keys(out.names).length} countries and territories, ${Object.values(out.names).flat().length} names in ${used.size} languages, ${Object.keys(src.none).length} places without one`);
