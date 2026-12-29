#!/usr/bin/env node
// Languages through time: checks langs.json, zones/*.json and words/*.json (README.md) and writes public/data/tongues/:
// index.json (the languages), map-<part>.json (its zones and their three timelines), zones-<part>.json (their shapes),
// who-<set>.json (the notes), words.json, pages/ and tree.json.
//
//   node scripts/data/tongues/build-tongues.mjs                       build (--shapes: the shapes too; --shapes americas: that part's)
//   node scripts/data/tongues/build-tongues.mjs --check               check, and that what is published is up to date
//   node scripts/data/tongues/build-tongues.mjs --set iberia          check one zone file (or several, with commas; --at 1200 prints it at a date)
//   node scripts/data/tongues/build-tongues.mjs --set iberia --out DIR  build only that set, shapes too, into DIR (to look at it)
//   node scripts/data/tongues/build-tongues.mjs --words               check words/*.json only
//   node scripts/data/tongues/build-tongues.mjs --page spanish        check pages/spanish.json (or several, with commas)
import fs from 'node:fs';
import { fixProvince } from '../region-fixes.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';
import polygonClipping from 'polygon-clipping';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const args = process.argv.slice(2);
const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null);
const OUT = arg('--out') ? path.resolve(arg('--out')) : path.join(ROOT, 'public/data/tongues');
const CHECK = args.includes('--check'), ONE = arg('--set'), AT = arg('--at'), WORDS = args.includes('--words');
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const errors = [], warnings = [];
const err = (m) => errors.push(m), warn = (m) => warnings.push(m);
const FIRST = -500, LAST = 2020;

/** The parts of the world told, each in files of its own that the app loads one by one: the box its places are in, and its sets. */
export const WORLDS = {
  europe: { box: [-32, 18, 62, 81], sets: ['iberia', 'france-low', 'italy-africa', 'germany-alps', 'north', 'britain-ireland', 'east-balkans', 'east-slavic', 'volga-caucasus'] },
  americas: { box: [-180, -57, -10, 84], sets: ['us-east', 'us-west', 'canada-arctic', 'mexico-central', 'caribbean', 'andes', 'brazil', 'south-cone'] },
  africa: { box: [-26, -41, 66, 43.5], sets: ['nile-horn', 'sahel', 'west-africa', 'gulf-guinea', 'congo-angola', 'east-africa', 'southern-africa', 'levant-arabia', 'anatolia-caucasus'] },
  asia: { box: [43, -12, 180, 82], sets: ['siberia', 'iran-afghan', 'central-asia', 'pakistan-northwest', 'north-india', 'east-india', 'south-india'] },
  fareast: { box: [73, -12.6, 154, 55], sets: ['china-north', 'china-south', 'china-west-mongolia', 'japan-korea', 'mainland-sea', 'malay-world', 'east-indonesia-philippines'] },
  // The Pacific crosses the line where east meets west: from 112 east to 109 west.
  pacific: { box: [112, -56, -109.5, 30], sets: ['australia', 'new-guinea-melanesia', 'polynesia-micronesia'] },
};
/** The countries each set covers, whole (the Atlantic islands included, the far territories not); "USA:Texas" is one province. */
const US_WEST = ['Alaska', 'Hawaii', 'Washington', 'Oregon', 'California', 'Nevada', 'Idaho', 'Montana', 'Wyoming', 'Utah', 'Colorado', 'Arizona', 'New Mexico', 'Texas', 'Oklahoma', 'Kansas', 'Nebraska', 'South Dakota', 'North Dakota'].map((s) => `USA:${s}`);
/** Russia west of the Urals, in two sets; what is left of it is Siberia. */
const RUS_WEST = ['Pskov', 'Saint Petersburg', 'Bryansk', 'Smolensk', 'Novgorod', 'Leningrad', 'Karelia', 'Autonomous Republic of Crimea', 'Sevastopol', 'Murmansk', 'Kaluga', 'Tver', 'Kursk', 'Oryol', 'Belgorod', 'Tula', 'Moscow', 'Lipetsk', 'Yaroslavl', 'Voronezh', 'Ryazan', 'Vladimir', 'Vologda', 'Tambov', 'Ivanovo', 'Arkhangelsk', 'Kostroma', 'Nenets Autonomous Okrug'].map((s) => `RUS:${s}`);
const RUS_VOLGA = ['Krasnodar Krai', 'Republic of Adygea', 'Rostov', 'Karachay-Cherkess Republic', 'Kabardino-Balkaria', 'Stavropol Krai', 'Republic of North Ossetia-Alania', 'Volgograd', 'Republic of Mordovia', 'Republic of Ingushetia', 'Republic of Kalmykia', 'Penza', 'Nizhny Novgorod', 'Chechen Republic', 'Republic of Dagestan', 'Saratov', 'Ulyanovsk', 'Chuvash Republic', 'Astrakhan', 'Mari El Republic', 'Samara', 'Kirov', 'Republic of Tatarstan', 'Udmurt Republic', 'Orenburg', 'Komi Republic', 'Bashkortostan', 'Perm Krai'].map((s) => `RUS:${s}`);
const IND = (l) => l.map((s) => `IND:${s}`);
const CHN = (l) => l.map((s) => `CHN:${s}`);
const IDN = (l) => l.map((s) => `IDN:${s}`);
/** Indonesia east of Bali and Borneo, and its half of New Guinea; what is left is the Malay world. */
const IDN_EAST = IDN(['West Nusa Tenggara', 'East Nusa Tenggara', 'Maluku', 'North Maluku', 'North Sulawesi', 'Gorontalo', 'Central Sulawesi', 'West Sulawesi', 'South Sulawesi', 'Southeast Sulawesi']);
const IDN_PAPUA = IDN(['South Papua', 'Papua', 'Central Papua', 'West Papua', 'Highland Papua', 'Southwest Papua']);
export const SETS = {
  iberia: ['ESP', 'PRT', 'AND', 'GIB'],
  'france-low': ['FRA', 'BEL', 'LUX', 'NLD', 'MCO', 'JEY', 'GGY'],
  'italy-africa': ['ITA', 'SMR', 'VAT', 'MLT', 'TUN', 'DZA', 'LBY', 'MAR'],
  'germany-alps': ['DEU', 'AUT', 'CHE', 'LIE', 'CZE'],
  north: ['DNK', 'SWE', 'NOR', 'ISL', 'FRO', 'FIN', 'ALA', 'EST', 'LVA', 'LTU', 'RUS:Kaliningrad'],
  'britain-ireland': ['GBR', 'IRL', 'IMN'],
  'east-balkans': ['POL', 'SVK', 'HUN', 'ROU', 'MDA', 'SVN', 'HRV', 'BIH', 'SRB', 'MNE', 'XKX', 'MKD', 'ALB', 'GRC', 'BGR'],
  'us-west': US_WEST,
  'us-east': ['USA', 'BMU'],
  'canada-arctic': ['CAN', 'GRL', 'SPM'],
  'mexico-central': ['MEX', 'GTM', 'BLZ', 'HND', 'SLV', 'NIC', 'CRI', 'PAN'],
  caribbean: ['CUB', 'DOM', 'HTI', 'JAM', 'PRI', 'TTO', 'BHS', 'BRB', 'LCA', 'VCT', 'GRD', 'ATG', 'DMA', 'KNA', 'ABW', 'CUW', 'SXM', 'MAF', 'BLM', 'BES', 'VGB', 'VIR', 'AIA', 'MSR', 'CYM', 'TCA', 'GUY', 'SUR', 'FRA', 'NLD'],
  andes: ['COL', 'VEN', 'ECU', 'PER', 'BOL'],
  brazil: ['BRA'],
  'south-cone': ['CHL', 'ARG', 'PRY', 'URY', 'FLK'],
  'nile-horn': ['EGY', 'SDN', 'SSD', 'ETH', 'ERI', 'DJI', 'SOM'],
  sahel: ['ESH', 'MRT', 'MLI', 'BFA', 'NER', 'TCD'],
  'west-africa': ['SEN', 'GMB', 'GNB', 'GIN', 'SLE', 'LBR', 'CIV', 'CPV'],
  'gulf-guinea': ['GHA', 'TGO', 'BEN', 'NGA', 'CMR', 'GNQ', 'STP'],
  'congo-angola': ['CAF', 'GAB', 'COG', 'COD', 'AGO'],
  'east-africa': ['KEN', 'UGA', 'TZA', 'RWA', 'BDI', 'MDG', 'COM', 'SYC', 'MUS', 'FRA:Réunion', 'FRA:Mayotte'],
  'southern-africa': ['ZAF', 'LSO', 'SWZ', 'NAM', 'BWA', 'ZWE', 'ZMB', 'MWI', 'MOZ', 'SHN'],
  'levant-arabia': ['SYR', 'LBN', 'ISR', 'PSE', 'JOR', 'IRQ', 'KWT', 'BHR', 'QAT', 'ARE', 'OMN', 'YEM', 'SAU'],
  'anatolia-caucasus': ['TUR', 'CYP', 'ESB', 'WSB', 'GEO', 'ARM', 'AZE'],
  'east-slavic': ['UKR', 'BLR', ...RUS_WEST],
  'volga-caucasus': RUS_VOLGA,
  siberia: ['RUS'],
  'iran-afghan': ['IRN', 'AFG'],
  'central-asia': ['KAZ', 'KGZ', 'UZB', 'TKM', 'TJK'],
  'pakistan-northwest': ['PAK', ...IND(['Jammu and Kashmir', 'Ladakh', 'Himachal Pradesh', 'Punjab', 'Chandigarh', 'Haryana', 'Rajasthan', 'Gujarat', 'Dadra and Nagar Haveli and Daman and Diu'])],
  'north-india': ['NPL', ...IND(['Delhi', 'Uttarakhand', 'Uttar Pradesh', 'Bihar', 'Jharkhand', 'Madhya Pradesh', 'Chhattisgarh'])],
  'east-india': ['BGD', 'BTN', ...IND(['West Bengal', 'Odisha', 'Sikkim', 'Assam', 'Meghalaya', 'Tripura', 'Mizoram', 'Manipur', 'Nagaland', 'Arunachal Pradesh', 'Andaman and Nicobar Islands'])],
  'south-india': ['LKA', 'MDV', 'IOT', ...IND(['Maharashtra', 'Goa', 'Karnataka', 'Kerala', 'Tamil Nadu', 'Puducherry', 'Telangana', 'Andhra Pradesh', 'Lakshadweep'])],
  'china-north': CHN(['Heilongjiang', 'Jilin', 'Liaoning', 'Hebei', 'Beijing', 'Tianjin', 'Shandong', 'Shanxi', 'Shaanxi', 'Henan', 'Anhui', 'Jiangsu', 'Shanghai', 'Hubei', 'Ningxia']),
  'china-south': ['TWN', 'HKG', 'MAC', ...CHN(['Zhejiang', 'Fujian', 'Jiangxi', 'Hunan', 'Guangdong', 'Guangxi', 'Hainan', 'Paracel Islands', 'Guizhou', 'Yunnan', 'Sichuan', 'Chongqing'])],
  'china-west-mongolia': ['MNG', ...CHN(['Xinjiang', 'Tibet', 'Qinghai', 'Gansu', 'Inner Mongolia'])],
  'japan-korea': ['JPN', 'KOR', 'PRK'],
  'mainland-sea': ['MMR', 'THA', 'LAO', 'KHM', 'VNM', 'PGA'],
  'malay-world': ['MYS', 'SGP', 'BRN', 'IDN', 'IOA'],
  'east-indonesia-philippines': ['PHL', 'TLS', ...IDN_EAST],
  australia: ['AUS', 'CSI', 'NFK'],
  'new-guinea-melanesia': ['PNG', 'SLB', 'VUT', 'NCL', 'FJI', ...IDN_PAPUA],
  'polynesia-micronesia': ['NZL', 'WSM', 'ASM', 'TON', 'TUV', 'NIU', 'COK', 'PYF', 'PCN', 'WLF', 'CLP', 'KIR', 'NRU', 'MHL', 'FSM', 'PLW', 'GUM', 'MNP', 'UMI'],
};
/** Sets that take a country's provinces but the ones another set names. */
const BUT = { 'us-east': US_WEST, siberia: [...RUS_WEST, ...RUS_VOLGA, 'RUS:Kaliningrad'], 'malay-world': [...IDN_EAST, ...IDN_PAPUA] };
const worldOf = (s) => Object.keys(WORLDS).find((w) => WORLDS[w].sets.includes(s));
const inside = (b, x, y) => (b[0] < b[2] ? x > b[0] && x < b[2] : x > b[0] || x < b[2]) && y > b[1] && y < b[3];

// ---- Languages -----------------------------------------------------------------------------------------------------
const G5 = ['en', 'es', 'pt', 'fr', 'de'];
const langs = read(path.join(HERE, 'langs.json'));
const BR = new Map(langs.branches.map((b) => [b.id, b])), LANG = new Map(langs.langs.map((l) => [l.id, l])), DIA = new Map(langs.dialects.map((d) => [d.id, d]));
const five = (w, n) => { for (const g of G5) if (!n?.[g]) err(`${w}: no name in ${g}`); };
for (const b of langs.branches) five(`branch ${b.id}`, b.name);
for (const l of langs.langs) {
  five(l.id, l.name);
  if (!BR.has(l.branch)) err(`${l.id}: no branch ${l.branch}`);
  if (!/^#[0-9a-f]{6}$/.test(l.color)) err(`${l.id}: colour`);
  if (l.also && (!Array.isArray(l.also) || l.also.some((a) => !a || typeof a !== "string"))) err(`${l.id}: also is a list of names`);
  if (l.short) five(`${l.id} short`, l.short);
  let p = -Infinity; for (const s of l.stages ?? []) { five(`${l.id} ${s.y}`, s.name); if (s.y <= p) err(`${l.id}: stages out of order`); p = s.y; }
}
for (const d of langs.dialects) { five(d.id, d.name); if (!LANG.has(d.of)) err(`${d.id}: no language ${d.of}`); if (LANG.has(d.id)) err(`${d.id}: a language and a dialect`); }
const langOf = (c) => LANG.get(DIA.get(c)?.of ?? c);

// ---- Timelines -----------------------------------------------------------------------------------------------------
/** "-500 celtiberian60 latin*; 100 latin*" → [[-500, {celtiberian: 60, latin: 40}], …] */
function homeOf(w, text) {
  const out = []; let prev = -Infinity;
  for (const part of String(text ?? '').split(';').map((s) => s.trim()).filter(Boolean)) {
    const [ys, ...rest] = part.split(/\s+/), y = Number(ys);
    if (!Number.isInteger(y)) { err(`${w}: "${part}" doesn't start with a year`); continue; }
    if (y <= prev) err(`${w}: ${y} comes after ${prev}`); prev = y;
    if (rest.length === 1 && rest[0] === 'x') { out.push([y, { x: 100 }]); continue; }
    const m = {}; let star = null, sum = 0;
    for (const c of rest) {
      const r = /^([a-z][a-z-]*?)(\*|\d+(?:\.\d+)?)$/.exec(c);
      if (!r) { err(`${w}: ${y}: can't read "${c}"`); continue; }
      const l = langOf(r[1]);
      if (!l) { err(`${w}: ${y}: no language "${r[1]}"`); continue; }
      if (y < l.from - 1 || (l.to != null && y > l.to)) err(`${w}: ${y}: ${r[1]} is told from ${l.from}${l.to != null ? ` to ${l.to}` : ''}`);
      if (r[1] in m) err(`${w}: ${y}: ${r[1]} twice`);
      if (r[2] === '*') { if (star) err(`${w}: ${y}: two *`); star = r[1]; m[star] = 0; } else { m[r[1]] = Number(r[2]); sum += Number(r[2]); }
    }
    if (star) { m[star] = Math.round((100 - sum) * 10) / 10; if (m[star] <= 0) err(`${w}: ${y}: nothing left for ${star}`); } else if (Math.abs(sum - 100) > 0.05) err(`${w}: ${y}: adds up to ${sum}`);
    if (Object.keys(m).length > 5) err(`${w}: ${y}: more than 5 languages`);
    out.push([y, m]);
  }
  ends(w, out);
  // A language must not be there at the end of a straight line before it was born, nor after it was gone.
  for (let i = 1; i < out.length; i++) {
    const [a, A] = out[i - 1], [b, B] = out[i];
    for (const c of Object.keys(B)) { const l = langOf(c); if (l && !(c in A) && a < l.from - 40 && b - a > 60 && B[c] > 5) warn(`${w}: ${c} grows from ${a}, but it is told from ${l.from}: write a date near ${l.from}`); }
    for (const c of Object.keys(A)) { const l = langOf(c); if (l?.to != null && !(c in B) && b > l.to + 60 && A[c] > 5) warn(`${w}: ${c} fades until ${b}, but it is told until ${l.to}: write a date near ${l.to}`); }
  }
  return out;
}
const ends = (w, out) => { if (out[0]?.[0] !== FIRST) err(`${w}: starts at ${out[0]?.[0]}, not ${FIRST}`); if (out.at(-1)?.[0] !== LAST) err(`${w}: ends at ${out.at(-1)?.[0]}, not ${LAST}`); };
/** "-133 latin; 480 latin gothic; 700 -" → [[-133, ['latin']], …] */
function stepsOf(w, text) {
  const out = []; let prev = -Infinity;
  for (const part of String(text ?? '').split(';').map((s) => s.trim()).filter(Boolean)) {
    const [ys, ...rest] = part.split(/\s+/), y = Number(ys);
    if (!Number.isInteger(y)) { err(`${w}: "${part}" doesn't start with a year`); continue; }
    if (y <= prev) err(`${w}: ${y} comes after ${prev}`); prev = y;
    const l = rest.filter((c) => c !== '-');
    if (!rest.length) err(`${w}: ${y}: nothing after the year (- for none)`);
    if (l.length > 3) err(`${w}: ${y}: more than 3`);
    if (new Set(l).size !== l.length) err(`${w}: ${y}: one twice`);
    for (const c of l) { const g = langOf(c); if (!g) err(`${w}: ${y}: no language "${c}"`); else if (y < g.from - 1) err(`${w}: ${y}: ${c} is told from ${g.from}`); }
    out.push([y, l]);
  }
  ends(w, out);
  return out;
}

// ---- Zones ---------------------------------------------------------------------------------------------------------
const topo = read(path.join(ROOT, 'public/data/base/admin1.json'));
const where = new Map(); // "ESP:Burgos" → the parts of the world whose box it is in
const DC = 'USA:District of Columbia';
/** Islands the maps leave without a name: the Phoenix and Line Islands, east of the line. */
const NAMELESS = { KIR: 'Phoenix and Line Islands' };
const adm = new Map(); // "ESP:Burgos" → geometries (some provinces come in several)
for (const g of topo.objects.admin1.geometries) {
  const p = g.properties, n = p.n ?? NAMELESS[p.a];
  const w = n ? Object.keys(WORLDS).filter((x) => inside(WORLDS[x].box, p.lx, p.ly)) : [];
  if (!w.length) continue;
  // Washington is both a state and the capital's district.
  const k = p.a === 'USA' && p.n === 'Washington' && p.lx > -90 ? DC : `${p.a}:${n}`; if (!adm.has(k)) { adm.set(k, []); where.set(k, w); } adm.get(k).push(g);
}
const names = fs.existsSync(path.join(HERE, 'zones')) ? fs.readdirSync(path.join(HERE, 'zones')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort() : [];
const sets = ONE ? ONE.split(',') : names;
const zones = [], cuts = new Map(), seen = new Set();
const tidy = (w, s) => {
  if (/[—]/.test(s)) err(`${w}: an em dash`);
  if (/[’‘“”]/.test(s)) err(`${w}: curly quotes (straight ones here)`);
  if (/\b(BCE|CE)\b/.test(s)) err(`${w}: BCE or CE`);
  if (/\s{2,}|^\s|\s$/.test(s)) err(`${w}: stray spaces`);
  if (/(?<![\p{L}\d])'(?:[^'"]|(?<=\p{L})'(?=\p{L}))+'(?![\p{L}\d])/u.test(s) && !/line|means/.test(w)) err(`${w}: words quoted with single marks (double ones here)`);
  if (/ es$/.test(w) && /\d%|(?<![\d.])\d{1,3}\.\d{1,2}(?![\d.])/.test(s)) err(`${w}: Spanish numbers go 11,7 %`);
};
const text2 = (w, t, en, es) => {
  for (const [g, max] of [['en', en], ['es', es]]) { const s = t?.[g]; if (!s) { err(`${w}: no ${g}`); continue; } if (s.length > max) err(`${w}: ${g} has ${s.length} characters, the most is ${max}`); tidy(`${w} ${g}`, s); }
};
if (!WORDS) for (const s of sets) {
  if (!SETS[s]) { err(`no set called ${s} (${Object.keys(SETS).join(', ')})`); continue; }
  const d = read(path.join(HERE, 'zones', `${s}.json`));
  for (const [n, ring] of Object.entries(d.cuts ?? {})) { if (!Array.isArray(ring) || ring.length < 3 || ring.some((p) => p.length !== 2)) err(`${s}: cut ${n} isn't a polygon`); cuts.set(`${s}/${n}`, ring); }
  const mine = new Set([...adm.keys()].filter((k) => where.get(k).includes(worldOf(s)) && (SETS[s].includes(k.slice(0, 3)) || SETS[s].includes(k)) && !BUT[s]?.includes(k)));
  const whole = new Set(), cutUsed = new Map();
  for (const z of d.zones) {
    const w = `${s}: ${z.id}`;
    if (!/^[a-z]{2}-[a-z0-9-]+$/.test(z.id ?? '')) err(`${w}: id`);
    if (seen.has(z.id)) err(`${w}: twice`); seen.add(z.id);
    text2(`${w} name`, z.name, 44, 50);
    if (!z.adm?.length) err(`${w}: no adm`);
    for (const a of z.adm ?? []) {
      const [k, c] = a.split('@');
      if (!adm.has(k)) { err(`${w}: no province ${k}`); continue; }
      if (!mine.has(k)) err(`${w}: ${k} isn't in the set`);
      if (c) { if (!cuts.has(`${s}/${c}`)) err(`${w}: no cut ${c}`); const l = cutUsed.get(k) ?? []; if (l.includes(c)) err(`${w}: ${a} is in two zones`); l.push(c); cutUsed.set(k, l); } else { if (whole.has(k)) err(`${w}: ${k} is in two zones`); whole.add(k); }
    }
    const home = homeOf(`${w} home`, z.home), court = stepsOf(`${w} court`, z.court), written = stepsOf(`${w} written`, z.written);
    const who = z.who ?? []; let p = -Infinity;
    if (who.length < 4 || who.length > 10) err(`${w}: ${who.length} notes in who (4 to 10)`);
    who.forEach((n, i) => { if (!Number.isInteger(n.y) || n.y < p) err(`${w}: who ${i}: year out of order`); p = n.y; text2(`${w} who ${n.y}`, n.t, 190, 230); });
    zones.push({ id: z.id, set: s, name: z.name, adm: z.adm ?? [], at: z.at, home, court, written, who });
  }
  for (const k of mine) if (!whole.has(k) && !cutUsed.has(k)) err(`${s}: ${k} is in no zone`);
  if (d.zones.length < 20) warn(`${s}: only ${d.zones.length} zones`);
}

// ---- Words ---------------------------------------------------------------------------------------------------------
const WDIR = path.join(HERE, 'words');
const wfiles = fs.existsSync(WDIR) && !ONE ? fs.readdirSync(WDIR).filter((f) => f.endsWith('.json')).sort() : [];
const words = wfiles.length ? { words: langs.words, said: {} } : null;
if (words) {
  const W = new Set(langs.words.map((x) => x.id));
  for (const x of langs.words) five(`word ${x.id}`, x.name);
  for (const f of wfiles) for (const [c, l] of Object.entries(read(path.join(WDIR, f)))) { if (words.said[c]) err(`words: ${c} is in two files`); words.said[c] = l; }
  for (const [c, list] of Object.entries(words.said)) {
    const l = LANG.get(c); if (!l) { err(`words: no language ${c}`); continue; }
    let p = -Infinity;
    for (const s of list) {
      const w = `words ${c} ${s.y}`;
      if (!Number.isInteger(s.y) || s.y <= p) err(`${w}: out of order`); p = s.y;
      if (!['attested', 'rebuilt'].includes(s.sure)) err(`${w}: sure`);
      if (s.now != null && s.now !== true) err(`${w}: now is true or left out`);
      for (const [k, v] of Object.entries(s.w ?? {})) { if (!W.has(k)) err(`${w}: no word ${k}`); if (typeof v !== 'string' || !v || v.length > 40) err(`${w}: ${k}`); }
      if (Object.keys(s.w ?? {}).length < 3 && !s.line && !s.note) err(`${w}: hardly anything`);
      for (const k of Object.keys({ ...(s.lat ?? {}), ...(s.say ?? {}) })) if (!s.w?.[k]) err(`${w}: ${k} said, not written`);
      if (s.line) { if (!s.line.text || s.line.text.length > 140) err(`${w}: line`); text2(`${w} line means`, s.line.means, 180, 215); text2(`${w} line from`, s.line.from, 110, 130); }
      if (s.note) text2(`${w} note`, s.note, 200, 240);
    }
    const st = l.stages?.map((x) => x.y) ?? [];
    if (st.length && list.length < st.length) warn(`words ${c}: ${list.length} of ${st.length} stages`);
  }
  for (const l of langs.langs) if (!words.said[l.id] && l.id !== 'unknown') warn(`words: nothing for ${l.id}`);
}

const inBox = (at) => at?.length === 2 && Object.values(WORLDS).some((w) => inside(w.box, at[0], at[1]));

// ---- Moments -------------------------------------------------------------------------------------------------------
const moments = fs.existsSync(path.join(HERE, 'moments.json')) ? read(path.join(HERE, 'moments.json')).moments : [];
moments.forEach((m, i) => {
  const w = `moment ${m.y}`;
  if (!Number.isInteger(m.y) || m.y < FIRST || m.y > LAST || (i && (m.part ?? 'europe') === (moments[i - 1].part ?? 'europe') && m.y <= moments[i - 1].y)) err(`${w}: out of order`);
  if (m.part && !WORLDS[m.part]) err(`${w}: part`);
  if (!inside(WORLDS[m.part ?? 'europe'].box, ...(m.at ?? [999, 999]))) err(`${w}: not in its part of the world`);
  if (m.view && !['home', 'court', 'written'].includes(m.view)) err(`${w}: view`);
  if (!m.icon) err(`${w}: icon`);
  text2(`${w} t`, m.t, 60, 72); text2(`${w} x`, m.x, 330, 400);
});

// ---- Pages of the languages, and the tree ---------------------------------------------------------------------------
const PDIR = path.join(HERE, 'pages'), ONEPAGE = arg('--page');
const pages = new Map((fs.existsSync(PDIR) && !ONE && !WORDS ? fs.readdirSync(PDIR) : []).filter((f) => f.endsWith('.json') && (!ONEPAGE || ONEPAGE.split(',').includes(f.slice(0, -5)))).sort().map((f) => [f.slice(0, -5), read(path.join(PDIR, f))]));
for (const [id, p] of pages) {
  const l = LANG.get(id), w = `page ${id}`;
  if (!l) { err(`${w}: no such language`); continue; }
  for (const [k, en, es] of [['intro', 260, 310], ['before', 450, 540], ['began', 550, 660], ['court', 450, 540], ['today', 330, 400]]) text2(`${w} ${k}`, p[k], en, es);
  const range = (k, a, b) => { const n = p[k]?.length ?? 0; if (n < a || n > b) err(`${w}: ${n} ${k}, ${a} to ${b}`); return p[k] ?? []; };
  range('changes', l.to != null && l.to < 700 ? 0 : 2, 6).forEach((c, i) => { if (!c.a || !c.b || c.a.length > 40 || c.b.length > 40) err(`${w} change ${i}: a, b`); if (/[()]/.test(c.a + c.b)) err(`${w} change ${i}: a note in brackets goes in an or bn, in both languages`); for (const k of ['an', 'bn']) if (c[k]) text2(`${w} change ${i} ${k}`, c[k], 30, 30); text2(`${w} change ${i}`, c.x, 160, 190); });
  let prev = -Infinity;
  range('steps', 4, 20).forEach((s) => {
    const v = `${w} step ${s.y}`;
    if (!Number.isInteger(s.y) || s.y <= prev || s.y > LAST) err(`${v}: out of order`); prev = s.y;
    if (s.y < FIRST) err(`${v}: the map starts in ${FIRST}`);
    if (!inBox(s.at)) err(`${v}: at`);
    if (s.zoom != null && !(s.zoom >= 3 && s.zoom <= 7)) err(`${v}: zoom`);
    if (s.view && !['home', 'court', 'written'].includes(s.view)) err(`${v}: view`);
    if (!s.icon) err(`${v}: icon`);
    text2(`${v} t`, s.t, 50, 60); text2(`${v} x`, s.x, 330, 400);
  });
  prev = -Infinity;
  range('works', l.to != null ? 0 : 1, 8).forEach((s) => {
    const v = `${w} work ${s.y}`;
    if (!Number.isInteger(s.y) || s.y < prev) err(`${v}: out of order`); prev = s.y;
    text2(`${v} t`, s.t, 70, 85); if (s.by) text2(`${v} by`, s.by, 50, 60); text2(`${v} x`, s.x, 230, 280);
    if (s.line) { if (!s.line.text || s.line.text.length > 140) err(`${v}: line`); text2(`${v} line means`, s.line.means, 180, 215); }
  });
  range('dialects', 0, 8).forEach((d, i) => { text2(`${w} dialect ${i}`, d.n, 50, 60); text2(`${w} dialect ${i} x`, d.x, 170, 200); });
  range('sources', 2, 8);
  for (const k of Object.keys(p)) if (!['intro', 'before', 'began', 'court', 'changes', 'steps', 'works', 'dialects', 'today', 'sources'].includes(k)) err(`${w}: ${k}?`);
  const raw = JSON.stringify(p); if (/[—–]/.test(raw)) warn(`${w}: a long dash`);
}
// The family tree: groups of sisters, and what each language grew out of.
const tree = !ONE && !WORDS && fs.existsSync(path.join(HERE, 'tree.json')) ? read(path.join(HERE, 'tree.json')) : null;
if (tree) {
  const seen = new Set();
  for (const v of tree.views) { five(`tree view ${v.id}`, v.name); for (const b of v.branches) if (!tree.groups.some((g) => g.branch === b)) err(`tree view ${v.id}: nothing of ${b}`); }
  for (const g of tree.groups) {
    if (tree.views.filter((v) => v.branches.includes(g.branch)).length !== 1) err(`tree ${g.id}: in no view, or in two`);
    five(`tree ${g.id}`, g.name); if (g.note) text2(`tree ${g.id} note`, g.note, 220, 250); if (!BR.has(g.branch)) err(`tree ${g.id}: no branch ${g.branch}`);
    for (const c of g.langs) { if (LANG.get(c)?.branch !== g.branch) err(`tree ${g.id}: ${c}?`); if (seen.has(c)) err(`tree: ${c} twice`); seen.add(c); }
  }
  for (const b of new Set(tree.groups.map((g) => g.branch))) for (const l of langs.langs) if (l.branch === b && !seen.has(l.id)) err(`tree: ${l.id} is missing`);
  for (const [c, p] of Object.entries(tree.of)) { const a = LANG.get(c), b = LANG.get(p); if (!a || !b) err(`tree: ${c} of ${p}?`); else if (a.from < b.from || (b.to != null && a.from > b.to)) err(`tree: ${c} (${a.from}) can't have grown out of ${p} (${b.from} to ${b.to ?? 'today'})`); }
}
if (ONEPAGE) {
  for (const x of ONEPAGE.split(',')) if (!pages.has(x)) err(`no pages/${x}.json`);
  for (const w of warnings.filter((x) => x.startsWith('page '))) console.log(`! ${w}`);
  if (errors.length) { for (const e of errors) console.log(`✗ ${e}`); process.exit(1); }
  for (const [id, p] of pages) console.log(`ok ${id}: ${p.steps.length} steps, ${p.works.length} works, ${p.changes.length} changes, ${p.dialects.length} dialects`); process.exit(0);
}

// ---- A date in the terminal ----------------------------------------------------------------------------------------
const mixAt = (home, y) => {
  let i = home.findIndex((h) => h[0] > y); if (i < 0) return home.at(-1)[1]; if (i === 0) return home[0][1];
  const [a, A] = home[i - 1], [b, B] = home[i], t = (y - a) / (b - a), o = {};
  if (A.x) return A;
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) { const v = (A[k] ?? 0) + ((B[k] ?? 0) - (A[k] ?? 0)) * t; if (v > 0.5) o[k] = Math.round(v); }
  return o;
};
const stepAt = (st, y) => { let r = st[0]?.[1] ?? []; for (const [d, l] of st) if (d <= y) r = l; return r; };
if (AT != null && !errors.length) for (const z of zones) console.log(`${z.id.padEnd(26)} ${Object.entries(mixAt(z.home, +AT)).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}  | court: ${stepAt(z.court, +AT).join(', ') || '-'} | written: ${stepAt(z.written, +AT).join(', ') || '-'}`);
if (AT != null && !errors.length) process.exit(0); // a question about a date publishes nothing

// ---- Shapes --------------------------------------------------------------------------------------------------------
// The app's own provinces are drawn with few points. The zones are cut from Natural Earth's own (the file build-base.mjs
// --download leaves in .cache/ne), found by the same names; a province it doesn't have keeps the app's shape.
const NE = path.join(ROOT, '.cache/ne/ne_10m_admin_1_states_provinces.geojson');
/** Countries (or single regions) that were drawn again under the old names: Natural Earth's old ones and the app's new ones don't fit together. */
const REDRAWN = new Set(['ESH', 'VNM', 'LAO', 'KHM', 'NPL', 'CIV', 'GHA', 'TCD', 'MRT', 'QAT', 'SDN:North Darfur', 'SDN:West Darfur', 'SDN:Central Darfur', 'SDN:South Darfur', 'SDN:East Darfur', 'ETH:Gambela', 'IDN:Papua', 'IDN:West Papua']);
function fine() {
  if (!fs.existsSync(NE)) { console.log(`no ${path.relative(ROOT, NE)} (node scripts/data/build-base.mjs --download): the app's coarser provinces are used`); return new Map(); }
  const out = new Map(), str = (v) => (typeof v === 'string' ? v.trim() : ''), iso = { SAH: 'ESH', KOS: 'XKX', ALD: 'ALA', PSX: 'PSE', SDS: 'SSD' };
  for (const f of read(NE).features) {
    const p = fixProvince(f.properties), c = iso[p.adm0_a3] ?? p.adm0_a3, k = p.iso_3166_2 === 'US-DC' ? DC : str(p.name_en) === 'Federally Administered Tribal Areas' ? 'PAK:Khyber Pakhtunkhwa' : [`${c}:${str(p.name_en)}`, `${c}:${str(p.name)}`].find((x) => adm.has(x)) ?? `${c}:${str(p.name_en) || str(p.name) || NAMELESS[c]}`;
    if (!Object.values(WORLDS).some((w) => inside(w.box, p.longitude, p.latitude))) continue;
    if (REDRAWN.has(k)) continue;
    if (!out.has(k)) out.set(k, []); out.get(k).push(...(f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates));
  }
  // Morocco's regions were redrawn: where most of a country's are not there, all of it keeps the app's shapes, so that no gap is left.
  const used = [...new Set(zones.flatMap((z) => z.adm.map((a) => a.split('@')[0])))], by = new Map();
  for (const k of used) { const c = k.slice(0, 3), n = by.get(c) ?? [0, 0]; n[0]++; if (!out.has(k)) n[1]++; by.set(c, n); }
  for (const [c, [all, not]] of by) if (not * 2 > all || REDRAWN.has(c)) for (const k of used) if (k.startsWith(`${c}:`)) out.delete(k);
  return out;
}
/** Every zone as GeoJSON: whole provinces, and the pieces of the cut ones. */
function geojson(from, list = zones) {
  const parts = [], of = new Map(), coarse = [];
  for (const z of list) for (const a of z.adm) { const [k, c] = a.split('@'); if (!adm.has(k)) continue; if (c) { const l = of.get(k) ?? []; l.push([z.set, c]); of.set(k, l); } }
  const coords = (k) => { const n = from?.get(k); if (n) return n; if (from) coarse.push(k); return adm.get(k).filter((g) => g.type).flatMap((g) => { const f = feature(topo, g).geometry; return f.type === 'Polygon' ? [f.coordinates] : f.coordinates; }); };
  const ringOf = (s, c) => { const r = cuts.get(`${s}/${c}`); return [[...r, r[0]]]; };
  for (const z of list) for (const a of z.adm) {
    const [k, c] = a.split('@');
    if (!adm.has(k)) continue;
    let m = coords(k);
    if (c) {
      // Where two cuts overlap, the first one named keeps the piece.
      m = polygonClipping.intersection(m, ringOf(z.set, c));
      const list = of.get(k); for (const [s, o] of list.slice(0, list.findIndex((x) => x[1] === c))) if (m.length) m = polygonClipping.difference(m, ringOf(s, o));
    } else for (const [s, o] of of.get(k) ?? []) if (m.length) m = polygonClipping.difference(m, ringOf(s, o));
    if (!m.length) { if (c) err(`${z.id}: nothing is left of ${a}`); continue; } // the Vatican has no shape in the app's provinces
    parts.push({ type: 'Feature', properties: { id: z.id }, geometry: { type: 'MultiPolygon', coordinates: m } });
  }
  if (coarse.length) console.log(`${coarse.length} provinces in the app's coarser shapes: ${coarse.slice(0, 40).join(', ')}`);
  return { type: 'FeatureCollection', features: parts };
}
async function shapes(list = zones) {
  const { default: mapshaper } = await import('mapshaper');
  const { rewindTopology } = await import('../winding.mjs');
  // A group of small islands (under some 15,000 km² in all, with small pieces) keeps every islet and all its points: simplified, an
  // archipelago would be left with three islands. The same holds for any zone that small: it costs little.
  const g = geojson(fine(), list), size = new Map(), few = arg('--keep') ?? '30%';
  const km2 = (r) => { let a = 0, y = 0; for (let i = 0; i < r.length - 1; i++) { a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; y += r[i][1]; } return Math.abs(a / 2) * 12392 * Math.cos((y / (r.length - 1)) * Math.PI / 180); };
  for (const f of g.features) size.set(f.properties.id, (size.get(f.properties.id) ?? 0) + f.geometry.coordinates.reduce((s, c) => s + km2(c[0]), 0));
  const many = new Map(); for (const f of g.features) many.set(f.properties.id, (many.get(f.properties.id) ?? 0) + f.geometry.coordinates.length);
  for (const f of g.features) f.properties.keep = size.get(f.properties.id) < 15000 && many.get(f.properties.id) > 3 && size.get(f.properties.id) / many.get(f.properties.id) < 60 ? '100%' : f.geometry.coordinates[0][0][0][1] > 70 ? '10%' : few; // the Arctic's coasts have far more points than people
  const res = await mapshaper.applyCommands(`-i in.json snap -simplify variable percentage=keep keep-shapes -dissolve id -clean -o out.json format=topojson quantization=60000`, { 'in.json': JSON.stringify(g) });
  const out = JSON.parse(Object.values(res)[0].toString());
  out.objects = { zones: out.objects[Object.keys(out.objects)[0]] };
  rewindTopology(out);
  const got = new Set(out.objects.zones.geometries.map((x) => x.properties.id));
  for (const z of list) if (!got.has(z.id)) err(`${z.id} has no shape`);
  return JSON.stringify(out);
}
if (ONE && !errors.length) geojson(fine()); // the cuts leave something

// ---- Out -----------------------------------------------------------------------------------------------------------
const done = () => {
  if (args.includes('--lint')) for (const w of warnings) console.log(`! ${w}`);
  if (errors.length) { for (const e of errors) console.log(`✗ ${e}`); console.log(`${errors.length} errors`); process.exit(1); }
};
done();
const pack = (st) => st.map(([y, m]) => [y, m]);
const packed = (z) => ({ id: z.id, set: z.set, name: z.name, ...(z.at ? { at: z.at } : {}), home: pack(z.home), court: pack(z.court), written: pack(z.written) });
const parts = Object.keys(WORLDS).filter((w) => zones.some((z) => worldOf(z.set) === w)), zonesOf = (w) => zones.filter((z) => worldOf(z.set) === w);
const files = {
  // One set to look at (--set … --out DIR) keeps its zones in index.json and zones.json; the app's zones are in a file for each part of the world.
  'index.json': JSON.stringify({ about: 'Languages through time (scripts/data/tongues): the languages, and the parts of the world told (map-<part>.json: each zone with what was spoken at home, in per cent, changing in a straight line between dates, at court and in writing, from each date on; zones-<part>.json: its shape).', branches: langs.branches, langs: langs.langs.map(({ also, ...l }) => l), dialects: langs.dialects, ...(ONE ? { zones: zones.map(packed) } : { parts: parts.map((w) => ({ id: w, box: WORLDS[w].box })) }) }),
  ...(ONE ? {} : Object.fromEntries(parts.map((w) => [`map-${w}.json`, JSON.stringify({ zones: zonesOf(w).map(packed) })]))),
  // The notes are the biggest part: one file for each set, read when a place of it is tapped.
  ...Object.fromEntries([...new Set(zones.map((z) => z.set))].map((s) => [`who-${s}.json`, JSON.stringify(Object.fromEntries(zones.filter((z) => z.set === s).map((z) => [z.id, z.who.map((n) => [n.y, n.t])])))])),
  // What the search needs before the section is opened.
  'names.json': JSON.stringify(langs.langs.map((l) => ({ id: l.id, from: l.from, ...(l.to != null ? { to: l.to } : {}), n: l.name, ...(l.stages ? { stages: l.stages.map((x) => ({ y: x.y, n: x.name })) } : {}), ...(l.also ? { also: l.also } : {}) })).concat(langs.dialects.map((d) => ({ id: d.id, of: d.of, n: d.name })))),
  'moments.json': JSON.stringify(moments),
  ...(words ? { 'words.json': JSON.stringify(words) } : {}),
  ...(tree ? { 'tree.json': JSON.stringify({ ...tree, pages: [...pages.keys()] }) } : {}),
  ...Object.fromEntries([...pages].map(([id, p]) => [`pages/${id}.json`, JSON.stringify(p)])),
};
const say = `ok: ${zones.length} zones in ${sets.length} sets, ${zones.reduce((n, z) => n + z.who.length, 0)} notes, ${words ? Object.keys(words.said).length : 0} languages with words; ${warnings.length} warnings (--lint lists them)`;
if ((ONE && !arg('--out')) || WORDS) { console.log(say); process.exit(0); }
if (CHECK) {
  for (const [f, t] of Object.entries(files)) if (!fs.existsSync(path.join(OUT, f)) || fs.readFileSync(path.join(OUT, f), 'utf8') !== t) err(`${f} is not up to date: run node scripts/data/tongues/build-tongues.mjs`);
  for (const w of parts) {
    const f = `zones-${w}.json`, s = path.join(OUT, f);
    if (!fs.existsSync(s)) { err(`${f} missing: run with --shapes`); continue; }
    const got = new Set(read(s).objects.zones.geometries.map((x) => x.properties.id)), want = new Set(zonesOf(w).map((z) => z.id));
    for (const z of want) if (!got.has(z)) err(`${z} has no shape: run with --shapes`);
    for (const z of got) if (!want.has(z)) err(`${f} has a shape for ${z}, which isn't a zone any more: run with --shapes`);
  }
  done(); console.log(say); process.exit(0);
}
fs.mkdirSync(path.join(OUT, 'pages'), { recursive: true });
for (const [f, t] of Object.entries(files)) fs.writeFileSync(path.join(OUT, f), t);
const shapeFiles = ONE ? [['zones.json', zones]] : parts.map((w) => [`zones-${w}.json`, zonesOf(w)]);
const ofPart = arg('--shapes'), again = (f) => args.includes('--shapes') && (!ofPart || ofPart.startsWith('--') || f === `zones-${ofPart}.json`);
for (const [f, list] of shapeFiles) if (again(f) || !fs.existsSync(path.join(OUT, f))) { const t = await shapes(list); done(); fs.writeFileSync(path.join(OUT, f), t); }
// Zones added since the shapes were drawn: the map would leave them blank, and the app can't open them.
for (const [f, list] of shapeFiles) {
  const got = new Set(read(path.join(OUT, f)).objects.zones.geometries.map((x) => x.properties.id)), none = list.filter((z) => !got.has(z.id)).map((z) => z.id);
  if (none.length) console.error(`! ${f} has no shape for ${none.length} zones (${none.slice(0, 5).join(', ')}${none.length > 5 ? '…' : ''}): run with --shapes ${f.replace(/^zones-?|\.json$/g, '')}`);
}
console.log(say);
console.log(Object.keys(files).filter((f) => !f.startsWith('pages/')).concat(shapeFiles.map(([f]) => f)).map((f) => `${f} ${(fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0)} KB`).join(', '));
