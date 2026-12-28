// Checks the search box's matching (src/ui/match.ts, v0.29.0) with Node: a name found in any word order, by the start
// of its words, with a typo or two, without accents; the order of the scores (whole name, its start, the words
// together, every word, typos, inside); no far-fetched matches; the everyday names (src/search/aliases.ts, v0.89.0): each names something in
// the data and finds it; the stories, their subjects and the countries that no longer exist (v0.90.0); and coordinates typed in several ways.
// Usage: node scripts/test/search.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { rolldown } = await import('rolldown');
const bundle = await rolldown({ input: path.join(ROOT, 'src/ui/match.ts'), platform: 'neutral', logLevel: 'silent' });
const { output } = await bundle.generate({ format: 'esm' });
const M = await import(`data:text/javascript;base64,${Buffer.from(output[0].code).toString('base64')}`);

let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const s = (q, name) => M.matcher(q)(name);

// Found, however it is typed.
for (const [q, name] of [['Rafael Nadal', 'Rafael Nadal'], ['rafa nadal', 'Rafael Nadal'], ['Nadal Rafael', 'Rafael Nadal'], ['rafael nadl', 'Rafael Nadal'],
  ['nadal', 'Rafael Nadal'], ['pikaso', 'Pablo Picasso'], ['velazquez', 'Diego Velázquez'], ['sao paulo', 'São Paulo'], ['mexico', 'México'],
  ['frida', 'Frida Kahlo'], ['amadeus', 'Wolfgang Amadeus Mozart'], ['sagrada familia', 'Templo Expiatorio de la Sagrada Familia'], ['MOZART', 'Mozart'], ['lodz', 'Łódź'], ["cote d'ivoire", 'Côte d’Ivoire'], ['tromso', 'Tromsø']]) {
  check(s(q, name) > 0, `"${q}" finds ${name} (${s(q, name)})`);
}
// Not found: far-fetched.
for (const [q, name] of [['meninas', 'Papiro de las minas de oro'], ['lima', 'Paris'], ['nadal', 'Natalia'], ['x', ''], ['rafael', null]]) {
  check(s(q, name) === 0, `"${q}" does not find ${name === '' ? 'an empty name' : name === null ? 'no name' : name} (${s(q, name)})`);
}
// The order of the scores.
const order = [['Rafael Nadal', 'Rafael Nadal'], ['rafael', 'Rafael Nadal'], ['sagrada familia', 'La Sagrada Familia de Barcelona'], ['nadal rafael', 'Rafael Nadal'], ['rafael nadl', 'Rafael Nadal'], ['fael', 'Rafael Nadal']];
const sc = order.map(([q, n]) => s(q, n));
check(sc.every((v, i) => i === 0 || v < sc[i - 1]) && sc[0] === 100 && sc[1] === 80 && sc[2] === 75 && sc[5] === 30,
  `the whole name ${sc[0]} > its start ${sc[1]} > the words together ${sc[2]} > every word ${sc[3]} > with a typo ${sc[4]} > inside ${sc[5]}`);
check(s('nadal', 'Rafael Nadal') > s('nadal', 'Natal'), `the name itself before a typo away: Rafael Nadal ${s('nadal', 'Rafael Nadal')}, Natal ${s('nadal', 'Natal')}`);
check(M.editDistance('nadl', 'nadal', 2) === 1 && M.editDistance('pikaso', 'picasso', 2) === 2 && M.editDistance('form', 'from', 2) === 1 && M.editDistance('abc', 'xyzw', 2) === 3,
  'edits: a letter dropped, two changed, two swapped, too many');

// The names people use (v0.89.0, src/search/aliases.ts): each names something that is in the data, and finds it.
const bundled = async (file) => {
  const b = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent' });
  const { output: o } = await b.generate({ format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(o[0].code).toString('base64')}`);
};
const { ALIASES, findAliases } = await bundled('src/search/aliases.ts');
/** Every id written in the filters' code. */
const filterIds = () => ['src/layers/packs', 'src/religions', 'src/then', 'src/seasons', 'src/compare', 'src/master', 'src/sky', 'src/layers', 'src/personal'].flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((x) => x.endsWith('.ts')).flatMap((x) => fs.readFileSync(path.join(ROOT, d, x), 'utf8').match(/(?<=\bid: ')[\w-]+(?=')|(?<=(?:ID|LAYER|LIFE_THEN) = ')[\w-]+(?=')/g) ?? []));
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data', f), 'utf8'));
{
  const facts = read('attributes/countries.json').fields, cities = read('base/cities.json').rows;
  const strings = new Set();
  const walk = (x) => { if (typeof x === 'string') strings.add(x); else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
  for (const f of ['religions/index.json', 'artguide/architecture.json', 'artguide/collections.json', 'layers/heritage.json', 'wild/animals.json', 'breeds/items.json', 'born/people.json', 'legacies/index.json', ...fs.readdirSync(path.join(ROOT, 'public/data/breeds-atlas')).map((x) => `breeds-atlas/${x}`)]) walk(read(f));
  const has = {
    country: new Set(Object.keys(read('base/countries-meta.json'))), city: new Set(cities.map((r) => `${r[2]}|${r[8]}`)),
    lang: new Set([...Object.keys(read('attributes/regional-languages.json').languages), ...Object.keys(facts.languages.categories)]),
    money: new Set(Object.keys(facts.currency.categories)), org: new Set(Object.keys(facts.organizations.categories)), name: strings,
    // The filters: those written in the code, and one for each country fact.
    filter: new Set([...Object.keys(facts).map((k) => `fact-${k}`), ...filterIds()]),
  };
  const lost = Object.entries(ALIASES).flatMap(([kind, t]) => Object.keys(t).filter((k) => !has[kind].has(k)).map((k) => `${kind} ${k}`));
  const n = Object.values(ALIASES).flatMap((t) => Object.values(t)).reduce((sum, l) => sum + l.split('|').length, 0);
  check(!lost.length, `${n} everyday names, each of something in the data${lost.length ? ': not ' + lost.join(', ') : ''}`);
  const odd = Object.entries(ALIASES).flatMap(([kind, t]) => Object.entries(t).flatMap(([k, l]) => { const p = l.split('|'); return p.filter((a, i) => !a.trim() || a !== a.trim() || p.indexOf(a) !== i || /[*+]./.test(a.slice(1))).map((a) => `${kind} ${k}: "${a}"`); }));
  check(!odd.length, `none empty, twice or badly written${odd.length ? ': ' + odd.join(', ') : ''}`);
  // The best match of each kind for what is typed.
  const best = (q, kind) => [...findAliases(q)[kind]].sort((a, b) => b[1].score - a[1].score)[0];
  const says = (q, kind, id, how = 'same') => { const b = best(q, kind); return b?.[0] === id && b[1].score === 100 && b[1].how === how; };
  const wrong = (list) => list.filter((a) => !says(...a)).map(([q, kind, id]) => `${q} (${kind} ${id}): ${JSON.stringify(best(q, kind))}`);
  for (const [what, list] of [
    ['countries', [['UK', 'country', 'GBR'], ['u.k.', 'country', 'GBR'], ['america', 'country', 'USA'], ['EEUU', 'country', 'USA'], ['ee. uu.', 'country', 'USA'], ['Holland', 'country', 'NLD'], ['UAE', 'country', 'ARE'], ['Deutschland', 'country', 'DEU'], ['cote d\'ivoire', 'country', 'CIV'], ['Turkiye', 'country', 'TUR'], ['EUA', 'country', 'USA'], ['Hollande', 'country', 'NLD'], ['Großbritannien', 'country', 'GBR']]],
    ['former names of countries', [['Burma', 'country', 'MMR', 'old'], ['Persia', 'country', 'IRN', 'old'], ['Ceylon', 'country', 'LKA', 'old'], ['Zaire', 'country', 'COD', 'old'], ['Swaziland', 'country', 'SWZ', 'old'], ['Nauru', 'country', 'NRU', 'old']]],
    ['cities', [['NYC', 'city', 'New York City|USA'], ['LA', 'city', 'Los Angeles|USA'], ['cdmx', 'city', 'Mexico City|MEX'], ['Köln', 'city', 'Cologne|DEU'], ['koln', 'city', 'Cologne|DEU'], ['Peking', 'city', 'Beijing|CHN'], ['Saigon', 'city', 'Ho Chi Minh City|VNM'], ['Constantinople', 'city', 'Istanbul|TUR', 'old'], ['Leningrad', 'city', 'Saint Petersburg|RUS', 'old']]],
    ['languages', [['Tagalog', 'lang', 'fil'], ['tagalo', 'lang', 'fil'], ['Farsi', 'lang', 'fas'], ['Mandarin', 'lang', 'zho'], ['mandarim', 'lang', 'zho'], ['Euskera', 'lang', 'eus'], ['Castellano', 'lang', 'spa'], ['Kiswahili', 'lang', 'swa'], ['Valenciano', 'lang', 'cat'], ['Flemish', 'lang', 'nld'], ['Shanghainese', 'lang', 'wuu']]],
    ['money and organisations', [['Dollar', 'money', 'USD'], ['quid', 'money', 'GBP'], ['RMB', 'money', 'CNY'], ['Rupee', 'money', 'INR'], ['EU', 'org', 'eu'], ['OTAN', 'org', 'nato'], ['ONU', 'org', 'un'], ['NAFTA', 'org', 'usmca', 'old']]],
    ['other things', [['Muslim', 'name', 'Islam'], ['judío', 'name', 'Judaism'], ['católico', 'name', 'Christianity', 'part'], ['Mormon', 'name', 'Latter-day Saints'], ['Catholicism', 'name', 'Christianity', 'part'], ['Alsatian', 'name', 'German Shepherd Dog'], ['sausage dog', 'name', 'Dachshund'], ['Killer whale', 'name', 'Orca'], ['Sagrada Familia', 'name', 'Basilica and Expiatory Church of the Holy Family']]],
    ['filters', [['wealth', 'filter', 'fact-gdp_per_capita'], ['riqueza', 'filter', 'fact-gdp_per_capita'], ['quakes', 'filter', 'quakes'], ['Einwohner', 'filter', 'fact-population'], ['HDI', 'filter', 'fact-hdi'], ['perros', 'filter', 'dog-breeds'], ['ISS', 'filter', 'iss'], ['drapeaux', 'filter', 'flags'], ['Brújula', 'filter', 'magnetic']]],
    ['peoples', [['Vikings', 'name', 'Norse and Vikings'], ['aztecas', 'name', 'Mexica (Aztecs)'], ['Romans', 'name', 'Ancient Romans'], ['Gaulois', 'name', 'Ancient Celts'], ['Ägypter', 'name', 'Ancient Egyptians']]],
  ]) { const bad = wrong(list); check(!bad.length, `${what}: ${list.map(([q]) => q).join(', ')}${bad.length ? ' — not ' + bad.join('; ') : ''}`); }
  // Short ones only whole; a former name from its start; nothing from the middle of a name.
  check(!best('u', 'country') && !best('ny', 'city') && !best('la p', 'city') && best('Holland', 'country')[0] === 'NLD' && !findAliases('Holland').country.has('AUS') && best('constantin', 'city')?.[0] === 'Istanbul|TUR' && !findAliases('tinople').city.size,
    '"u", "ny" and "la p" are nobody\'s short name; "Holland" is not New Holland; "constantin" is on its way to Istanbul');
}

// What countries call themselves (v0.102.0): every name finds its country, in its own script and as it is read.
{
  const { setOwnNames, findAliases: find } = await bundled('src/search/aliases.ts');
  const D = read('attributes/own-names.json').names, plain = (n) => n.replace(/[\u064b-\u0652]/g, '');
  setOwnNames(Object.fromEntries(Object.entries(D).map(([id, l]) => [id, l.flatMap(([n, , r]) => [plain(n), ...(r?.split(', ') ?? [])])])));
  const all = Object.entries(D).flatMap(([id, l]) => l.flatMap(([n, , r]) => [plain(n), ...(r?.split(', ') ?? [])].map((q) => [q, id])));
  const lost = all.filter(([q, id]) => find(q).country.get(id)?.score !== 100);
  check(!lost.length && all.length > 400, `${all.length} own names and readings, each finds its country${lost.length ? ': not ' + lost.slice(0, 12).map((x) => x.join(' ')).join(', ') : ''}`);
  const begun = [['suom', 'FIN'], ['sakart', 'GEO'], ['Hrvat', 'HRV'], ['росс', 'RUS'], ['ประเทศ', 'THA'], ['日本', 'JPN'], ['مصر', 'EGY'], ['Aotea', 'NZL'], ['Shqip', 'ALB']].filter(([q, id]) => !find(q).country.has(id));
  check(!begun.length, `found from their first letters: suom, sakart, Hrvat, росс, ประเทศ, 日本, مصر, Aotea, Shqip${begun.length ? ' — not ' + begun.map((x) => x.join(' ')).join(', ') : ''}`);
}

// The stories, their famous subjects and the countries that no longer exist (v0.90.0): each found by all its names.
{
  const { stories, topics, items } = read('search/stories.json'), past = read('search/past.json').rows;
  const uniq = (l) => new Set(l).size === l.length, whole = (n) => s(n, n) === 100;
  const words = [...stories.flatMap((r) => [r[3], r[4], ...r[7].split('|')]), ...topics.flatMap((r) => [...r.slice(4, 9), ...r[9].split('|')]), ...past.flatMap((r) => [...r.slice(6, 11), ...r[11].split('|')])].filter(Boolean);
  const odd = words.filter((w) => !whole(w) || w !== w.trim() || /  /.test(w));
  check(!odd.length, `${stories.length} stories, ${topics.length} famous subjects and ${past.length} former countries: ${words.length} names, each finds its own${odd.length ? ': not ' + odd.slice(0, 12).join(', ') : ''}`);
  check(uniq(past.map((r) => r[0])) && uniq(items.map((r) => r[5].toLowerCase())) && items.length > 5000, `${items.length} battles, works, events and people in the stories, none twice`);
  // The famous ones, by what people type.
  const T = (q) => topics.find((r) => [...r.slice(4, 9), ...r[9].split('|')].some((n) => n && (s(q, n) === 100 || s(q, n) === 75)))?.[4], S = (q) => stories.find((r) => [r[3], r[4] || '', ...r[7].split('|')].some((n) => s(q, n) === 100))?.[1], P = (q) => past.find((r) => [...r.slice(6, 11), ...r[11].split('|')].some((n) => n && s(q, n) === 100))?.[0];
  const said = [...[['French Revolution', 'The French Revolution'], ['muro de Berlín', 'The Berlin Wall'], ['Apollo 11', 'The first Moon landing'], ['Mauerfall', 'The Berlin Wall'], ['suffragettes', 'Votes for women']].map(([q, w]) => [q, w, T(q)]),
    ...[['WW2', 'ww2'], ['Segunda Guerra Mundial', 'ww2'], ['Schwarzer Tod', 'black-death'], ['Spanish flu', 'flu-1918'], ['esclavitud', 'people-as-property'], ['trata atlántica', 'atlantic-slave-trade'], ['Middle Passage', 'atlantic-slave-trade'], ['Route de la soie', 'silk-road'], ['9/11', 'september-11'], ['11-S', 'september-11'], ['Malvinas', 'falklands-war'], ['Kubakrise', 'cuban-missile-crisis'], ['Boxer Uprising', 'boxer-rebellion'], ['Reparto de África', 'scramble-for-africa'], ['Guerre des Six Jours', 'six-day-war'], ['Guerra Irã-Iraque', 'iran-iraq-war'], ['Irakkrieg', 'iraq-war'], ['Guerra de Afganistán', 'afghanistan-war'], ['Carta Magna', 'magna-carta'], ['Primavera Árabe', 'arab-spring'], ['ninjas', 'ninja'], ['Zamenhof', 'esperanto'], ['Gebärdensprache', 'sign-languages'], ['Língua de sinais', 'sign-languages']].map(([q, w]) => [q, w, S(q)]),
    ...[['USSR', 'soviet-union'], ['URSS', 'soviet-union'], ['Sowjetunion', 'soviet-union'], ['DDR', 'east-germany'], ['Yugoslavia', 'yugoslavia'], ['Imperio otomano', 'ottoman-empire'], ['Byzantium', 'byzantine-empire'], ['HRE', 'holy-roman-empire']].map(([q, w]) => [q, w, P(q)])];
  const not = said.filter(([, w, g]) => w !== g);
  check(!not.length, `found by what people type: ${said.map(([q]) => q).join(', ')}${not.length ? ' — not ' + not.map(([q, w, g]) => `${q} (${w}): ${g}`).join('; ') : ''}`);
}

// Coordinates.
const c = (q) => M.parseCoords(q);
const near = (a, b) => a && Math.abs(a[0] - b[0]) < 1e-3 && Math.abs(a[1] - b[1]) < 1e-3;
check(near(c('40.4, -3.7'), [40.4, -3.7]) && near(c('40.4 -3.7'), [40.4, -3.7]) && near(c('40.4N 3.7W'), [40.4, -3.7]) && near(c('-33.86, 151.21'), [-33.86, 151.21]),
  'coordinates: "40.4, -3.7", "40.4 -3.7", "40.4N 3.7W", "-33.86, 151.21"');
check(near(c('40°24′N 3°42′W'), [40.4, -3.7]) && near(c("33°52'S 151°13'E"), [-33.8667, 151.2167]), 'degrees and minutes: 40°24′N 3°42′W, 33°52\'S 151°13\'E');
check(c('100, 20') === null && c('45, 200') === null && c('Madrid') === null && c('10 20') === null, 'not coordinates: 100, 20 / 45, 200 / Madrid / 10 20');
check(M.fmtCoords([40.4, -3.7]) === '40.40° N, 3.70° W', `shown as ${M.fmtCoords([40.4, -3.7])}`);

// More ways of writing them (v0.70.0, src/tools/coords.ts).
const C = await (async () => {
  const b = await rolldown({ input: path.join(ROOT, 'src/tools/coords.ts'), platform: 'neutral', logLevel: 'silent' });
  const { output: o } = await b.generate({ format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(o[0].code).toString('base64')}`);
})();
const madrid = [40.4168, -3.7038];
check(near(c('N 40 25 0.5 W 3 42 13.7'), [40.41681, -3.70381]) && near(c('40 25 0.5 N, 3 42 13.7 W'), [40.41681, -3.70381]) && near(c("40° 25.008' N 3° 42.228' W"), madrid)
  && near(c('3.7038W 40.4168N'), madrid) && near(c('lat: 40.4168 lon: -3.7038'), madrid), 'degrees in other orders: N 40 25 0.5 W 3 42 13.7 / 40° 25.008\' N / 3.7038W 40.4168N / lat: … lon: …');
// UTM and MGRS: two known points (the equator at Greenwich, 45° N on a zone's central meridian) and Madrid.
const u0 = C.toUtm(0, 0), u45 = C.toUtm(45, 3);
check(u0.zone === 31 && Math.abs(u0.e - 166021.443) < 0.01 && u0.n === 0 && Math.abs(u45.e - 500000) < 1e-6 && Math.abs(u45.n - 4982950.40) < 0.01, `UTM: 0°, 0° is 31N ${u0.e.toFixed(3)} ${u0.n}; 45° N 3° E is ${u45.e.toFixed(2)} ${u45.n.toFixed(2)}`);
check(C.toMgrs(0, 0) === '31N AA 66021 00000' && C.fmtUtm(madrid) === '30T 440290 4474257' && C.toMgrs(...madrid) === '30T VK 40290 74257', `MGRS: ${C.toMgrs(0, 0)}; Madrid ${C.fmtUtm(madrid)}, ${C.toMgrs(...madrid)}`);
check(near(c('30T 440290 4474257'), madrid) && near(c('30T 440290E 4474257N'), madrid) && near(c('30TVK4029074257'), madrid) && near(c('30T VK 40290 74257'), madrid) && near(c('31N AA 66021 00000'), [0, 0]),
  'UTM and MGRS read back: 30T 440290 4474257, 30TVK4029074257, 31N AA 66021 00000');
check(C.utmZone(60, 5) === 32 && C.utmZone(78, 15) === 33 && C.toUtm(85, 0) === null, 'UTM zones: Norway (32), Svalbard (33), none beyond 84° N');
// Plus Codes: one worked out by hand (47.0000625° N, 8.0000625° E is 8FVC2222+22), a full and a short code read back.
check(C.toPlusCode(47.0000625, 8.0000625) === '8FVC2222+22' && C.toPlusCode(...madrid) === '8CGRC78W+PF' && near(c('8CGRC78W+PF'), [40.4169, -3.7039]) && near(M.parseCoords('C78W+PF', [40.4, -3.7]), [40.4169, -3.7039]) && c('C78W+PF') === null,
  `Plus Codes: ${C.toPlusCode(47.0000625, 8.0000625)}, Madrid ${C.toPlusCode(...madrid)}; a short code needs the map's centre`);
// Links from the map sites.
const links = ['https://www.google.com/maps/place/Madrid/@40.43,-3.81,11z/data=!3m1!4b1!8m2!3d40.4168!4d-3.7038', 'https://www.openstreetmap.org/#map=15/40.4168/-3.7038', 'geo:40.4168,-3.7038', 'https://maps.apple.com/?ll=40.4168,-3.7038&q=Madrid', 'https://www.bing.com/maps?cp=40.4168~-3.7038&lvl=11', 'https://www.google.com/maps/@40.4168,-3.7038,15z'];
check(links.every((l) => near(c(l), madrid)), 'map links: Google Maps (a pin and a view), OpenStreetMap, geo:, Apple Maps, Bing');
// Not coordinates.
check(['1984', '7 11', 'route 66', '2024 olympics', 'A1 B2', 'PS5', '5G NR', '4K TV', '22+22'].every((q) => M.parseCoords(q, [40, -3]) === null), 'not coordinates: 1984, 7 11, route 66, 2024 olympics, A1 B2, PS5, 5G NR, 4K TV, 22+22');
// Written out and read back, anywhere on Earth.
let worst = 0;
for (let i = 0; i < 500; i++) {
  const lat = -79.5 + ((i * 37) % 163), lon = -179.5 + ((i * 71.3) % 359), p = [lat + (i % 7) / 10, lon];
  for (const s of [C.fmtDms(p), C.fmtDdm(p), C.fmtDecimal(p), C.fmtSigned(p), C.fmtUtm(p), C.toMgrs(...p), C.toPlusCode(...p)]) {
    const r = c(s);
    worst = Math.max(worst, r ? Math.max(Math.abs(r[0] - p[0]), Math.abs(((r[1] - p[1] + 540) % 360) - 180)) : 99);
  }
}
check(worst < 1e-4, `every format read back within ${worst.toExponential(1)}° (500 places)`);
check(C.fmtDms(madrid) === '40°25′00.5″ N, 3°42′13.7″ W' && C.fmtDdm(madrid) === '40°25.008′ N, 3°42.228′ W' && String(C.antipode(madrid)) === '-40.4168,176.2962', `written: ${C.fmtDms(madrid)} · ${C.fmtDdm(madrid)}; antipode ${C.antipode(madrid)}`);

console.log(failed ? `\n${failed} check(s) failed` : '\nsearch checks passed');
process.exit(failed ? 1 : 0);
