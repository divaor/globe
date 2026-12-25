#!/usr/bin/env node
// The famous buildings' names in Portuguese (Brazil), French and German (v0.89.0), so that the search finds the
// "Tour Eiffel" and the "Eiffelturm", and the filters show them: the art guide's buildings known in at least 30
// Wikipedias and the famous structures, from their Wikidata labels (CC0; QLever, scripts/data/lives/wdqs.mjs, kept in
// .cache/i18n). And the currencies' names, from Unicode's CLDR (Node's Intl). Added to i18n/data-<lang>.json, which
// names.mjs merges last, and to public/data/i18n/<lang>-data.json; a name that has a translation keeps it, and one that
// is also a town's, a country's or a region's, or two buildings', is left out.
// Usage: NODE_USE_ENV_PROXY=1 node scripts/i18n/buildings.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ask, askFor, qidOf } from '../data/lives/wdqs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CACHE = path.join(ROOT, '.cache/i18n');
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

const arch = read('public/data/artguide/architecture.json').buildings, structures = read('public/data/structures/items.json').items;
const count = new Map();
for (const b of arch) count.set(b[1], [...(count.get(b[1]) ?? []), b[10]].sort((x, y) => y - x));
/** One building's name, or one far better known than the others of that name (the Brandenburg Gate). */
const one = (b) => { const [first, second = 0] = count.get(b[1]); return b[10] === first && first >= second * 3; };
const no = new Set([...read('public/data/base/cities.json').rows.map((r) => r[2]), ...Object.values(read('public/data/base/countries-meta.json')).map((m) => m.n)]);
// The item behind each name: the art guide's own, the structures' by their Wikipedia article.
const item = new Map();
for (const b of arch) if (b[10] >= 30 && /^Q\d+$/.test(b[0]) && one(b) && !no.has(b[1])) item.set(b[1], b[0]);
const wiki = structures.filter((x) => !item.has(x.name.en) && !no.has(x.name.en)).map((x) => [x.name.en, typeof x.wiki === 'string' ? x.wiki : x.wiki?.en]).filter((x) => x[1]);
const lit = (s) => `${JSON.stringify(s.replaceAll('_', ' '))}@en`;
const rows = await ask(CACHE, `structures-${wiki.length}`, `SELECT ?t ?s WHERE { VALUES ?t { ${wiki.map((x) => lit(x[1])).join(' ')} } ?a schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?t ; schema:about ?s . }`);
const byTitle = new Map(rows.map((r) => [r.t.value, qidOf(r.s.value)]));
for (const [en, t] of wiki) { const q = byTitle.get(t.replaceAll('_', ' ')); if (q) item.set(en, q); }
const ids = [...new Set(item.values())];
const labels = new Map();
for (const r of await askFor(CACHE, `buildings-${ids.length}`, 's', ids, '?s ?l', '?s rdfs:label ?l . FILTER(LANG(?l) IN ("pt", "pt-br", "fr", "de"))', 2000)) {
  const tag = r.l['xml:lang'], k = `${qidOf(r.s.value)}|${tag.slice(0, 2)}`;
  if (!labels.has(k) || tag === 'pt-br') labels.set(k, r.l.value);
}
const money = read('public/data/attributes/countries.json').fields.currency.categories;
const HAND = {
  pt: { 'Cook Islands dollar': 'Dólar das Ilhas Cook', 'Faroese króna': 'Coroa feroesa', 'Guernsey pound': 'Libra de Guernsey', 'Manx pound': 'Libra manesa', 'Jersey pound': 'Libra de Jersey', 'Kiribati dollar': 'Dólar do Kiribati', 'Tuvaluan dollar': 'Dólar de Tuvalu' },
  fr: { 'Cook Islands dollar': 'Dollar des îles Cook', 'Faroese króna': 'Couronne féroïenne', 'Guernsey pound': 'Livre de Guernesey', 'Manx pound': 'Livre mannoise', 'Jersey pound': 'Livre de Jersey', 'Kiribati dollar': 'Dollar des Kiribati', 'Tuvaluan dollar': 'Dollar des Tuvalu' },
  de: { 'Cook Islands dollar': 'Cookinseln-Dollar', 'Faroese króna': 'Färöische Krone', 'Guernsey pound': 'Guernsey-Pfund', 'Manx pound': 'Isle-of-Man-Pfund', 'Jersey pound': 'Jersey-Pfund', 'Kiribati dollar': 'Kiribati-Dollar', 'Tuvaluan dollar': 'Tuvalu-Dollar' },
};
// Corrected by hand: where the article is about something wider or later, or the label says too little on a card.
const FIX = {
  'Great Dam of Marib': ['Grande Represa de Marib', 'Grande digue de Marib', 'Großer Damm von Marib'],
  'Mausoleum of the First Emperor': ['Mausoléu do Primeiro Imperador Qin', 'Mausolée de l’empereur Qin', 'Mausoleum Qin Shihuangdis'],
  'Great Wall of Qin': ['Grande Muralha Qin', 'Grande Muraille des Qin', 'Große Mauer der Qin'],
  'Great Wall of the Ming': ['Grande Muralha Ming', 'Grande Muraille des Ming', 'Große Mauer der Ming'],
  'Pyramid of Djoser': ['Pirâmide de Djoser', 'Pyramide de Djéser', 'Djoser-Pyramide'],
  'Ziggurat of Ur': ['Zigurate de Ur', 'Ziggourat d’Ur', 'Zikkurat von Ur'],
  'Grand Canal of China': ['Grande Canal da China', 'Grand Canal de Chine', 'Kaiserkanal'],
  'Great Stupa of Sanchi': ['Grande Estupa de Sanchi', 'Grand stupa de Sanchi', 'Großer Stupa von Sanchi'],
  'Stelae of Aksum': ['Estelas de Axum', 'Stèles d’Aksoum', 'Stelen von Aksum'],
  'Temples of Bagan': ['Templos de Bagan', 'Temples de Bagan', 'Tempel von Bagan'],
  'Dome of Florence Cathedral': ['Cúpula da Catedral de Florença', 'Dôme de la cathédrale de Florence', 'Kuppel des Doms von Florenz'],
  'Daisen Kofun': [null, 'Kofun Daisen', null],
  '1915 Çanakkale Bridge': ['Ponte Çanakkale 1915', 'Pont de Çanakkale 1915', 'Çanakkale-1915-Brücke'],
  "St Mary's Church, Stralsund": ['Igreja de Santa Maria, Stralsund', 'Église Sainte-Marie de Stralsund', 'Marienkirche, Stralsund'],
  "St Nicholas' Church, Hamburg": ['Igreja de São Nicolau, Hamburgo', 'Église Saint-Nicolas de Hambourg', 'Nikolaikirche, Hamburg'],
  "St Paul's Cathedral": ['Catedral de São Paulo, Londres', 'Cathédrale Saint-Paul de Londres', null],
  'Grand Palace, Bangkok': ['Grande Palácio de Bangkok', 'Grand Palais de Bangkok', 'Großer Palast, Bangkok'],
  'National Congress, Brasília': ['Congresso Nacional, Brasília', 'Congrès national, Brasilia', 'Nationalkongress, Brasília'],
  'Arecibo Telescope': ['Radiotelescópio de Arecibo', 'Radiotélescope d’Arecibo', 'Arecibo-Radioteleskop'],
  'FAST radio telescope': ['Radiotelescópio FAST', 'Radiotélescope FAST', 'FAST-Radioteleskop'],
  'Chhatrapati Shivaji Terminus': ['Estação Chhatrapati Shivaji', 'Gare Chhatrapati-Shivaji', null],
  'Maracanã Stadium': ['Estádio do Maracanã', 'Stade Maracanã', 'Maracanã-Stadion'],
  'Shah Mosque': ['Mesquita do Xá', 'Mosquée du Shah', 'Schah-Moschee'],
  'Buddhas of Bamiyan': ['Budas de Bamiyan', 'Bouddhas de Bâmiyân', 'Buddha-Statuen von Bamiyan'],
  'Arc de Triomphe': ['Arco do Triunfo', 'Arc de triomphe de l’Étoile', null],
  'Seville Cathedral': ['Catedral de Sevilha', 'Cathédrale de Séville', 'Kathedrale von Sevilla'],
  'Old City of Baku': ['Cidade Velha de Baku', 'Vieille ville de Bakou', 'Altstadt von Baku'],
  'White Tower of Thessaloniki': ['Torre Branca de Salonica', 'Tour blanche de Thessalonique', 'Weißer Turm von Thessaloniki'],
  'Kazimierz Górski National Stadium': ['Estádio Nacional de Varsóvia', 'Stade national de Varsovie', 'Nationalstadion Warschau'],
  'Big Ben': ['Big Ben', 'Big Ben', 'Big Ben'], // in French the name of Mawson Peak, on Heard Island
  'Willis Tower (Sears Tower)': [null, null, null], 'Willis Tower': [null, null, null], '40 Wall Street': [null, null, null], 'Space Needle': [null, null, null],
};
// Too general a name to be one building's, a town's or an area's, or a stadium whose label is out of date.
const OUT = new Set(['Alexandria', 'Kastoria', 'Monemvasia', 'Champ de Mars', 'Main Square', "St. Peter's Church", "St. Michael's Church", "St. Nicholas' Church", "Saint George's Cathedral", 'Trinity Cathedral', "St. James' Cathedral", 'National Centre for the Performing Arts', 'Arch of Triumph', 'Stadio Nazionale', 'Sphere', 'Arsenal Stadium', 'Rams Park', 'Etihad Stadium', 'Royal Palace of Aranjuez', 'Gulf of Corinth', 'Nationalmuseum', 'Liebfrauenkirche', 'Cathedral Basilica of the Virgin of Incarnation', 'Antipater of Sidon', 'OKO', 'Round city of Baghdad', 'International Stadium Yokohama', 'Denka Big Swan Stadium', 'Beşiktaş Stadium', 'Gazprom Arena', 'Lukoil Arena', 'Hyatt Regency Paris Etoile', 'Ajinomoto Stadium']);
const LATIN = /\b(?:Stadium|Arena|Park|Center|Centre|Field|Building|Plaza|Towers?|Airport|Company)\b/;
const up = (s) => s[0].toUpperCase() + s.slice(1);
for (const [l, tag] of [['pt', 'pt-BR'], ['fr', 'fr'], ['de', 'de']]) {
  const files = [`i18n/data-${l}.json`, `public/data/i18n/${l}-data.json`], [hand, out] = files.map(read);
  const add = { ...HAND[l] };
  const cur = new Intl.DisplayNames([tag], { type: 'currency' });
  for (const [k, v] of Object.entries(money)) { const n = cur.of(k); if (n && n !== k) add[v.en] = up(n); }
  let buildings = 0;
  for (const [en, q] of item) {
    if (OUT.has(en) || FIX[en]) continue;
    const n = labels.get(`${q}|${l}`)?.replace(/ \([^)]*\)$/, '').replaceAll("'", '’').trim();
    if (n && up(n) !== en && n.length <= 70 && !(LATIN.test(n) && LATIN.test(en))) { add[en] = up(n); if (!(en in out)) buildings++; }
  }
  for (const [en, v] of Object.entries(FIX)) { const n = v[['pt', 'fr', 'de'].indexOf(l)]; if (n && (n !== en || en in out)) { hand[en] = n; out[en] = n; } }
  let n = 0;
  for (const [en, v] of Object.entries(add)) if (!(en in out)) { hand[en] = v; out[en] = v; n++; }
  fs.writeFileSync(path.join(ROOT, files[0]), `${JSON.stringify(hand, null, 1)}\n`);
  fs.writeFileSync(path.join(ROOT, files[1]), `${JSON.stringify(out)}\n`);
  console.log(`${l}: ${n} names added, ${buildings} of them buildings (of ${item.size})`);
}
