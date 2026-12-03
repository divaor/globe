// Companies of the world (v0.64.0, v0.64.1): where the world's companies are based, when they were founded, what they do, who
// owns them and what they own, from Wikidata (CC0), in two files.
//
//   node scripts/data/companies/build-companies.mjs --fetch   asks Wikidata (answers kept in .cache/companies) and
//                                                             writes scripts/data/companies/wikidata-companies.json
//   node scripts/data/companies/build-companies.mjs           builds public/data/companies/companies.json and more.json
//   node scripts/data/companies/build-companies.mjs --check   in check:data: fails if those files are out of date, or a
//                                                             known company is missing or wrong
//
// Which companies: businesses on Wikidata (P31/P279* business) that still exist (no P576), with a country that is one
// of today's (P17; with none, their headquarters', their country of origin or the one they were founded in), and
// articles in FLOOR Wikipedias or more; not schools, places, clubs, events, ships, agencies of a government or
// criminal groups (ALWAYS), nor brands alone (a brand is not a business; a restaurant or store chain is); a building, a
// website, a shop or a charity only when Wikidata also says what kind of business it is (isCompany); with no country
// of its own, not a website, a channel or a periodical at all, nor a brand that is only "a business" (NO_COUNTRY_NOT).
// companies.json, loaded first: the world's best known (articles in MIN Wikipedias or more, picked to keep the list
// near TARGET), and every company above them in a chain of owners (P749 parent organization).
// more.json, loaded after it: each country's own best known below the world's list, down to FLOOR Wikipedias and up to
// a share scaled to the size of its economy (capOf), with their parents too.
// See README.md for how each company's place, sector, ownership and reach are worked out.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ask, val, qidOf, point, yearOf } from '../lives/wdqs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const HERE = path.join(ROOT, 'scripts/data/companies');
const CACHE = path.join(ROOT, '.cache/companies');
const RAW = path.join(HERE, 'wikidata-companies.json');
const OUT = path.join(ROOT, 'public/data/companies/companies.json');
const OUT_MORE = path.join(ROOT, 'public/data/companies/more.json');
const args = process.argv.slice(2);

/** The world's list: about this many companies. */
const TARGET = 5000;
/** Each country's own list reaches down to this many Wikipedias. */
const FLOOR = 4;
/**
 * A country's share of the second file, scaled to the size of its economy (GDP, millions of US dollars): 12
 * companies, and 2.5 more for each square root of a billion dollars, up to 400 (the United States: 378; Mexico: 102;
 * Iceland: 25).
 */
export const capOf = (gdp) => Math.min(400, Math.round(12 + 2.5 * Math.sqrt((gdp || 0) / 1000)));

/** Kinds of thing that are not companies, whatever else they are (P31, and everything below them). */
const HARD = {
  Q2385804: 'educational institution', Q7075: 'library', Q33506: 'museum', Q486972: 'human settlement', Q56061: 'administrative territorial entity',
  Q327333: 'government agency', Q31855: 'research institute', Q41176: 'building', Q811979: 'architectural structure', Q11446: 'ship',
  Q35127: 'website', Q19967801: 'online service', Q7397: 'software', Q194195: 'amusement park', Q623109: 'sports league', Q847017: 'sports club',
  Q12973014: 'sports team', Q1616075: 'television station', Q14350: 'radio station', Q2001305: 'television channel', Q955824: 'learned society',
  Q66344: 'central bank', Q11032: 'newspaper', Q41298: 'magazine', Q1002697: 'periodical', Q16917: 'hospital', Q30941437: 'pornographic film studio',
  Q11707: 'restaurant', Q27686: 'hotel', Q213441: 'shop', Q1656682: 'event', Q16510064: 'sporting event', Q163740: 'nonprofit organization',
  Q79913: 'non-governmental organization', Q157031: 'foundation', Q708676: 'charitable organization', Q17149090: 'criminal organization',
  Q21234891: 'Mexican cartel', Q728937: 'railway line', Q18325841: 'public transport network', Q12162186: 'tram system', Q30014735: 'bus-based transport system',
  Q11812394: 'theatre company', Q742421: 'theatre company', Q20819922: 'opera company', Q3982337: 'puppetry company', Q829080: 'professional association',
  Q1328899: 'standards organization', Q7278: 'political party', Q188913: 'plantation', Q131596: 'farm', Q820477: 'mine', Q15081032: 'historical motorcycle manufacturer',
  Q105758271: 'multilateral development bank', Q24040733: 'mixed martial arts organization', Q18536800: 'mixed martial arts event',
};
/** Of HARD, the kinds that are never a company on the map, whatever else the item is. */
const ALWAYS = new Set(['Q2385804', 'Q7075', 'Q33506', 'Q486972', 'Q56061', 'Q327333', 'Q31855', 'Q11446', 'Q623109', 'Q847017', 'Q12973014', 'Q955824',
  'Q66344', 'Q30941437', 'Q1656682', 'Q16510064', 'Q17149090', 'Q21234891', 'Q11812394', 'Q742421', 'Q20819922', 'Q3982337', 'Q829080', 'Q1328899', 'Q7278',
  'Q105758271', 'Q18536800']);
/**
 * With no country of its own: Wikidata leaves out the country of a service, a publication or a brand far more often
 * than a company's, so an item with none that is also one of these is left out, whatever kind of business it says it
 * is (Facebook, Telegram, Google Play, Metacritic; Vice, the magazine).
 */
const NO_COUNTRY_NOT = new Set(['Q35127', 'Q19967801', 'Q1616075', 'Q14350', 'Q2001305', 'Q11032', 'Q41298', 'Q1002697', 'Q163740']);
/** Brands, trademarks and imprints. */
const BRAND = { Q431289: 'brand', Q167270: 'trademark', Q2608849: 'imprint' };
/** Kinds that say only that it is a business (or an organisation), not what kind. */
const GENERIC = new Set(['Q4830453', 'Q6881511', 'Q783794', 'Q43229', 'Q167037']);

/** A short fingerprint of a list: a list that has changed is asked again instead of read from an old answer. */
const tag = (list) => crypto.createHash('sha1').update([...new Set(list)].sort().join(' ')).digest('hex').slice(0, 8);
/**
 * The same question for a list of items, 2,500 at a time, each answer kept under `name-<fingerprint of the list>-NN`.
 * The mirror answers some batches with a server error and each of their halves without one (names in every language,
 * headquarters), so a batch it fails on is asked again in two halves, and so on down to 150 items or so: below that,
 * the mirror is down and the fetch stops.
 */
const askMany = async (name, variable, ids, select, body, size = 2500) => {
  const list = [...new Set(ids)].filter((q) => typeof q === 'string' && (/^Q\d+$/.test(q) || /^<[^<>\s"]+>$/.test(q)));
  const one = async (key, part) => {
    const values = part.map((q) => (/^Q\d+$/.test(q) ? `wd:${q}` : q)).join(' ');
    const rows = await ask(CACHE, key, `SELECT ${select} WHERE { VALUES ?${variable} { ${values} } ${body} }`, { optional: part.length >= 300, tries: 2 });
    if (rows) return rows;
    const h = part.length >> 1;
    return [...await one(`${key}a`, part.slice(0, h)), ...await one(`${key}b`, part.slice(h))];
  };
  const rows = [];
  for (let i = 0; i < list.length; i += size) rows.push(...await one(`${name}-${tag(ids)}-${String(i / size).padStart(2, '0')}`, list.slice(i, i + size)));
  return rows;
};
const langOf = (b, k) => b[k]?.['xml:lang'];
const qn = (q) => Number(String(q).slice(1));
const push = (m, k, v) => (m.get(k) ?? m.set(k, []).get(k)).push(v);
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const META = read(path.join(ROOT, 'public/data/base/countries-meta.json'));
/** Today's countries of the app's map, by Wikidata id. */
const BY_WD = new Map(Object.entries(META).filter(([, m]) => m.wd).map(([k, m]) => [m.wd, k]));

async function fetchAll() {
  // ---- 1. Candidates: businesses that still exist, in FLOOR Wikipedias or more, with a country (P17); or, with none,
  // with headquarters (P159), a country of origin (P495) or a place where they were founded (P740): Wikidata gives
  // IKEA no country and no headquarters, only Sweden as its country of origin.
  const cands = await ask(CACHE, `cands-${FLOOR}-all`, `SELECT ?c ?sl WHERE { ?c wikibase:sitelinks ?sl . FILTER(?sl >= ${FLOOR}) ?c wdt:P31/wdt:P279* wd:Q4830453 . FILTER EXISTS { ?c wdt:P17 ?k } FILTER NOT EXISTS { ?c wdt:P576 ?e } }`);
  const elseCands = await ask(CACHE, `cands-${FLOOR}-no-country`, `SELECT ?c ?sl WHERE { ?c wikibase:sitelinks ?sl . FILTER(?sl >= ${FLOOR}) ?c wdt:P31/wdt:P279* wd:Q4830453 . FILTER NOT EXISTS { ?c wdt:P17 ?k } FILTER NOT EXISTS { ?c wdt:P576 ?e } FILTER EXISTS { { ?c wdt:P159 ?h } UNION { ?c wdt:P495 ?o } UNION { ?c wdt:P740 ?f } } }`);
  const sl = new Map([...cands, ...elseCands].map((b) => [qidOf(val(b, 'c')), Number(val(b, 'sl'))]).filter(([q]) => q));
  const withCountry = [...new Set(cands.map((b) => qidOf(val(b, 'c'))).filter(Boolean))];
  const without = [...new Set(elseCands.map((b) => qidOf(val(b, 'c'))).filter((q) => q && !withCountry.includes(q)))];
  const ids = [...sl.keys()];
  // Each list asked on its own, so that the answers for the first are kept from before.
  const askBoth = async (name, select, body) => [...await askMany(name, 'c', withCountry, select, body), ...await askMany(name, 'c', without, select, body)];
  const kinds = new Map(), ctys = new Map(), parents = new Map();
  for (const b of await askBoth('kind', '?c ?t', '?c wdt:P31 ?t .')) push(kinds, qidOf(val(b, 'c')), qidOf(val(b, 't')));
  for (const b of await askMany('country', 'c', withCountry, '?c ?k', '?c wdt:P17 ?k .')) { const k = BY_WD.get(qidOf(val(b, 'k'))); if (k) push(ctys, qidOf(val(b, 'c')), k); }
  // With no country: its headquarters' country, else its country of origin, else the country it was founded in.
  const elseCty = new Map();
  for (const b of await askMany('country-else', 'c', without, '?c ?k ?how', '{ ?c wdt:P159/wdt:P17 ?k . BIND(1 AS ?how) } UNION { ?c wdt:P495 ?k . BIND(2 AS ?how) } UNION { ?c wdt:P740/wdt:P17 ?k . BIND(3 AS ?how) } UNION { ?c wdt:P740 ?k . BIND(3 AS ?how) }')) {
    const c = qidOf(val(b, 'c')), k = BY_WD.get(qidOf(val(b, 'k'))), how = Number(val(b, 'how'));
    if (!c || !k) continue;
    const was = elseCty.get(c);
    if (!was || how < was[0]) elseCty.set(c, [how, [k]]);
    else if (how === was[0] && !was[1].includes(k)) was[1].push(k);
  }
  for (const [c, [, ks]] of elseCty) for (const k of ks.sort()) push(ctys, c, k);
  for (const b of await askBoth('parent', '?c ?p', '?c wdt:P749 ?p .')) push(parents, qidOf(val(b, 'c')), qidOf(val(b, 'p')));
  // Kinds of business (to tell a company, a chain among them, from a brand alone), and the kinds that are not
  // companies (HARD) each kind falls under.
  const allKinds = [...new Set([...kinds.values()].flat())].filter(Boolean);
  const bizKinds = new Set((await askMany('biz-kinds', 't', allKinds, '?t', '?t wdt:P279* wd:Q4830453 .')).map((b) => qidOf(val(b, 't'))));
  const hardOf = new Map();
  const brandKinds = new Set((await ask(CACHE, 'brand-kinds', `SELECT DISTINCT ?t WHERE { VALUES ?r { ${Object.keys(BRAND).map((q) => `wd:${q}`).join(' ')} } ?t wdt:P279* ?r . }`)).map((b) => qidOf(val(b, 't'))));
  const noCountry = new Set(without);
  for (const b of await askMany(`hard-kinds-${tag(Object.keys(HARD))}`, 't', allKinds, '?t ?r', `?t wdt:P279* ?r . VALUES ?r { ${Object.keys(HARD).map((x) => `wd:${x}`).join(' ')} }`, 1000)) push(hardOf, qidOf(val(b, 't')), qidOf(val(b, 'r')));
  /**
   * A company: a business, and not a brand alone. Something that is also a school, a town, a club, an agency, a
   * party, a gang, a ship, an event, a museum or a stage company (ALWAYS) never is. Something that is also a building,
   * a website, a shop, a restaurant, a hotel, a channel, a newspaper, a charity (the other HARD kinds) is one only when
   * Wikidata also says what kind of business it is ("state-owned enterprise", "restaurant chain", "technology
   * company"), not just "business": Pemex is a state-owned enterprise and a chain of petrol stations; a hotel that is
   * only "a business" is left out.
   */
  const isCompany = (q) => {
    const ks = kinds.get(q) ?? [];
    const roots = ks.flatMap((k) => hardOf.get(k) ?? []);
    if (roots.some((r) => ALWAYS.has(r))) return false;
    // A chain (restaurant chain, store chain) is both a business and a brand on Wikidata: it is a business (IKEA, Pizza
    // Hut, Starbucks). A brand alone, whose kinds are brands and not businesses, is not.
    const biz = ks.filter((k) => bizKinds.has(k));
    if (!biz.length) return false;
    // With no country of its own, not a service or a publication (Facebook, Google Play), nor a brand that says only
    // that it is a business (Redmi, Durex, Axe): a chain says what kind (IKEA, a furniture store chain).
    if (noCountry.has(q) && (roots.some((r) => NO_COUNTRY_NOT.has(r))
      || (ks.some((k) => brandKinds.has(k) && !bizKinds.has(k)) && biz.every((k) => GENERIC.has(k))))) return false;
    return !roots.length || biz.some((k) => !GENERIC.has(k));
  };
  const ok = ids.filter((q) => ctys.has(q) && isCompany(q));
  console.log(`candidates: ${ids.length} (${without.length} with no country of their own, ${elseCty.size} given one); companies with one of today's countries: ${ok.length}`);

  // ---- 2. The world's list: the lowest number of Wikipedias that keeps it near TARGET.
  const by = new Map();
  for (const q of ok) by.set(sl.get(q), (by.get(sl.get(q)) ?? 0) + 1);
  let total = 0, min = Math.max(...by.keys());
  for (const s of [...by.keys()].sort((a, b) => b - a)) { if (total + by.get(s) > TARGET && total > 0) break; total += by.get(s); min = s; }
  const first = new Set(ok.filter((q) => sl.get(q) >= min));
  // Each country's own, below it, up to its share; a company of two countries counts for each.
  const rest = ok.filter((q) => !first.has(q)).sort((a, b) => sl.get(b) - sl.get(a) || qn(a) - qn(b));
  const taken = new Map(), second = new Set();
  for (const q of rest) {
    const cs = ctys.get(q);
    if (!cs.some((c) => (taken.get(c) ?? 0) < capOf(META[c].gdp))) continue;
    second.add(q);
    for (const c of cs) taken.set(c, (taken.get(c) ?? 0) + 1);
  }
  // The owners above them (P749), however known, when they are companies too: the first file's in the first.
  const okSet = new Set(ok);
  const climb = (set, also = new Set()) => {
    for (let changed = true; changed;) {
      changed = false;
      for (const q of [...set]) for (const p of parents.get(q) ?? []) if (okSet.has(p) && !set.has(p) && !also.has(p)) { set.add(p); changed = true; }
    }
  };
  climb(first);
  for (const q of first) second.delete(q);
  climb(second, first);
  console.log(`world's list: ${first.size} (${min}+ Wikipedias); countries' own: ${second.size}`);

  // ---- 3. What we want to know about each.
  const all = [...first, ...second];
  const q = (name, select, body, size) => askMany(name, 'c', all, select, body, size);
  const labels = async (name, v, list, kind) => {
    const out = new Map();
    for (const lang of ['en', 'es', 'mul']) for (const b of await askMany(`${name}-${lang}`, v, list, `?${v} ?l`, `?${v} ${kind} ?l . FILTER(LANG(?l) = "${lang}")`)) {
      const x = qidOf(val(b, v));
      (out.get(x) ?? out.set(x, {}).get(x))[lang] = val(b, 'l');
    }
    return out;
  };
  const names = await labels('name', 'c', all, 'rdfs:label');
  const descs = await labels('desc', 'c', all, 'schema:description');
  const hq = await q('hq', '?c ?h', '?c wdt:P159 ?h .');
  const own = await q('own-at', '?c ?p', '?c wdt:P625 ?p .');
  const founded = await q('founded', '?c ?t ?pr', '?c p:P571 ?st . ?st wikibase:rank ?rk . FILTER(?rk != wikibase:DeprecatedRank) ?st psv:P571 ?v . ?v wikibase:timeValue ?t ; wikibase:timePrecision ?pr .');
  const industry = await q('industry', '?c ?i', '?c wdt:P452 ?i .');
  const owners = await q('owner-dated', '?c ?o ?share ?when', '?c p:P127 ?st . ?st ps:P127 ?o . FILTER NOT EXISTS { ?st pq:P582 ?end } OPTIONAL { ?st pq:P1107 ?share } OPTIONAL { ?st pq:P585 ?when }');
  const parent = await q('parent', '?c ?p', '?c p:P749 ?st . ?st ps:P749 ?p . FILTER NOT EXISTS { ?st pq:P582 ?end }');
  const subs = await q('subs', '?c ?s ?k', '{ ?s wdt:P749 ?c } UNION { ?c wdt:P355 ?s } FILTER NOT EXISTS { ?s wdt:P576 ?e } OPTIONAL { ?s wdt:P17 ?k }', 1000);
  const listed = await q('listed', '?c ?x', '?c p:P414 ?st . ?st ps:P414 ?x . FILTER NOT EXISTS { ?st pq:P582 ?end }');
  const area = await q('area', '?c ?a', '?c wdt:P2541 ?a .');
  const staff = await q('staff', '?c ?n ?when', '?c p:P1128 ?st . ?st ps:P1128 ?n . OPTIONAL { ?st pq:P585 ?when }');

  // The places of their headquarters, climbing up to three steps (P131) for one with no coordinates of its own.
  const hqIds = [...new Set(hq.map((b) => qidOf(val(b, 'h'))).filter(Boolean))];
  const hqAt = new Map((await askMany('hq-at', 'h', hqIds, '?h ?p', '?h wdt:P625 ?p .')).map((b) => [qidOf(val(b, 'h')), point(val(b, 'p'), 3)]));
  const hqCty = new Map();
  for (const b of await askMany('hq-country', 'h', hqIds, '?h ?k', '?h wdt:P17 ?k .')) { const k = BY_WD.get(qidOf(val(b, 'k'))); if (k && !hqCty.has(qidOf(val(b, 'h')))) hqCty.set(qidOf(val(b, 'h')), k); }
  const up = new Map();
  let front = hqIds.filter((h) => !hqAt.get(h)).map((h) => [h, h]);
  for (let step = 1; step <= 3 && front.length; step++) {
    const rows = await askMany(`hq-up${step}`, 'h', [...new Set(front.map((f) => f[1]))], '?h ?x ?p', '?h wdt:P131 ?x . OPTIONAL { ?x wdt:P625 ?p }');
    const next = [];
    const byH = new Map();
    for (const b of rows) push(byH, qidOf(val(b, 'h')), [qidOf(val(b, 'x')), point(val(b, 'p'), 3)]);
    for (const [from, at] of front) {
      const ps = (byH.get(at) ?? []).sort((a, b) => qn(a[0]) - qn(b[0]));
      const hit = ps.find(([, p]) => p);
      if (hit) { if (!up.has(from)) up.set(from, hit[1]); continue; }
      for (const [x] of ps) next.push([from, x]);
    }
    front = next;
  }
  const hqNames = await labels('hq-name', 'h', hqIds, 'rdfs:label');

  // The industries, owners and operating areas named: their names and kinds.
  const indIds = [...new Set(industry.map((b) => qidOf(val(b, 'i'))).filter(Boolean))];
  const indNames = await labels('ind-name', 'i', indIds, 'rdfs:label');
  const indUp = await askMany('ind-up', 'i', indIds, '?i ?u', '?i wdt:P279* ?u .', 500);
  const ownIds = [...new Set([...owners.map((b) => qidOf(val(b, 'o'))), ...parent.map((b) => qidOf(val(b, 'p')))].filter(Boolean))];
  const ownNames = await labels('own-name', 'o', ownIds, 'rdfs:label');
  const ownKinds = await askMany('own-kind', 'o', ownIds, '?o ?t', '?o wdt:P31 ?t .');
  const ownCty = await askMany('own-country', 'o', ownIds, '?o ?k', '?o wdt:P17 ?k .');
  const areaIds = [...new Set(area.map((b) => qidOf(val(b, 'a'))).filter(Boolean))];
  const areaKinds = await askMany('area-kind', 'a', areaIds, '?a ?t', '?a wdt:P31 ?t .');
  const areaCty = await askMany('area-country', 'a', areaIds, '?a ?k', '?a wdt:P17 ?k .');
  // The kinds of their kinds: state-owned, listed, privately held, co-operative, multinational (P31/P279*).
  const kindIds = [...new Set(all.flatMap((c) => kinds.get(c) ?? []))].filter(Boolean);
  const kindUp = await askMany('kind-up', 't', kindIds, '?t ?u', `?t wdt:P279* ?u . VALUES ?u { ${Object.keys(OWN_KINDS).map((x) => `wd:${x}`).join(' ')} }`, 1000);
  const ownKindIds = [...new Set(ownKinds.map((b) => qidOf(val(b, 't'))).filter(Boolean))];
  const ownKindUp = await askMany('own-kind-up', 't', ownKindIds, '?t ?u', `?t wdt:P279* ?u . VALUES ?u { ${Object.keys(STATE_OWNERS).map((x) => `wd:${x}`).join(' ')} }`, 1000);
  const areaKindIds = [...new Set(areaKinds.map((b) => qidOf(val(b, 't'))).filter(Boolean))];
  const areaKindUp = await askMany('area-kind-up', 't', areaKindIds, '?t ?u', `?t wdt:P279* ?u . VALUES ?u { ${Object.keys(AREA_KINDS).map((x) => `wd:${x}`).join(' ')} }`, 1000);
  // The English names of their kinds and of every industry above theirs: the words the sector is read from.
  const enName = async (name, list) => new Map((await askMany(name, 'x', list, '?x ?l', '?x rdfs:label ?l . FILTER(LANG(?l) = "en")')).map((b) => [qidOf(val(b, 'x')), val(b, 'l')]));
  const kindNames = await enName('kind-name', kindIds);
  const indUpIds = [...new Set(indUp.map((b) => qidOf(val(b, 'u'))).filter(Boolean))];
  const indUpNames = await enName('ind-up-name', indUpIds);

  // ---- 4. The snapshot the build reads (sorted, so that the same answers write the same file).
  const by1 = (rows, k1, k2, f = (b) => qidOf(val(b, k2))) => { const m = new Map(); for (const b of rows) { const a = qidOf(val(b, k1)); const v = f(b); if (a && v != null) push(m, a, v); } return m; };
  const uniq = (xs) => [...new Set(xs)];
  const hqOf = by1(hq, 'c', 'h'), ownAt = by1(own, 'c', 'p', (b) => point(val(b, 'p'), 3));
  const fOf = by1(founded, 'c', 't', (b) => [yearOf(val(b, 't')), Number(val(b, 'pr'))]);
  const iOf = by1(industry, 'c', 'i'), pOf = by1(parent, 'c', 'p'), xOf = by1(listed, 'c', 'x'), aOf = by1(area, 'c', 'a');
  // Each owner once, with its latest share (statements dated with P585; an undated one counts as the oldest).
  const oDated = by1(owners, 'c', 'o', (b) => [qidOf(val(b, 'o')), shareOf(val(b, 'share')), (val(b, 'when') ?? '').slice(0, 10)]);
  const oOf = new Map([...oDated].map(([c, xs]) => [c, [...new Map(xs.sort((a, b) => a[2].localeCompare(b[2]) || (a[1] ?? -1) - (b[1] ?? -1)).map((x) => [x[0], x])).values()].map(([o, sh]) => [o, sh])]));
  // Their subsidiaries anywhere on Wikidata (P355, or P749 the other way): how many, and in which countries.
  const subSets = new Map();
  for (const b of subs) {
    const c = qidOf(val(b, 'c')), s = qidOf(val(b, 's')), k = BY_WD.get(qidOf(val(b, 'k')));
    if (!c || !s || s === c) continue;
    const x = subSets.get(c) ?? subSets.set(c, [new Set(), new Set()]).get(c);
    x[0].add(s); if (k) x[1].add(k);
  }
  const sOf = new Map([...subSets].map(([c, [s, k]]) => [c, [s.size, [...k].sort()]]));
  const nOf = by1(staff, 'c', 'n', (b) => [Number(val(b, 'n')), (val(b, 'when') ?? '').slice(0, 10)]);
  const companies = all.sort((a, b) => sl.get(b) - sl.get(a) || qn(a) - qn(b)).map((c) => {
    const hqs = uniq(hqOf.get(c) ?? []).sort((a, b) => qn(a) - qn(b));
    const staffNow = (nOf.get(c) ?? []).sort((a, b) => (b[1] || '').localeCompare(a[1] || '') || b[0] - a[0])[0];
    return {
      id: c, sl: sl.get(c), first: first.has(c), name: names.get(c) ?? {}, desc: descs.get(c) ?? {},
      kinds: uniq(kinds.get(c) ?? []).sort((a, b) => qn(a) - qn(b)), countries: uniq(ctys.get(c) ?? []),
      hq: hqs, at: (ownAt.get(c) ?? [])[0] ?? null,
      founded: (fOf.get(c) ?? []).filter((f) => f[0] != null).sort((a, b) => a[0] - b[0]),
      industry: uniq(iOf.get(c) ?? []), parents: uniq(pOf.get(c) ?? []).sort((a, b) => qn(a) - qn(b)),
      owners: (oOf.get(c) ?? []).sort((a, b) => (b[1] ?? -1) - (a[1] ?? -1) || qn(a[0]) - qn(b[0])),
      subs: sOf.get(c) ?? [0, []], listed: uniq(xOf.get(c) ?? []).sort((a, b) => qn(a) - qn(b)), area: uniq(aOf.get(c) ?? []).sort((a, b) => qn(a) - qn(b)),
      staff: staffNow ? staffNow[0] : null,
    };
  });
  const places = {};
  for (const h of hqIds) places[h] = { name: hqNames.get(h) ?? {}, at: hqAt.get(h) ?? up.get(h) ?? null, own: !!hqAt.get(h), country: hqCty.get(h) ?? null };
  const tree = (rows, k1, k2) => { const m = {}; for (const b of rows) { const a = qidOf(val(b, k1)), u = qidOf(val(b, k2)); if (a && u) (m[a] ??= []).push(u); } for (const k of Object.keys(m)) m[k] = uniq(m[k]).sort((a, b) => qn(a) - qn(b)); return m; };
  const ownCtyMap = {};
  for (const b of ownCty) { const o = qidOf(val(b, 'o')), k = BY_WD.get(qidOf(val(b, 'k'))); if (o && k) ownCtyMap[o] ??= k; }
  const areaCtyMap = {};
  for (const b of areaCty) { const a = qidOf(val(b, 'a')), k = BY_WD.get(qidOf(val(b, 'k'))); if (a && k) (areaCtyMap[a] ??= []).includes(k) || areaCtyMap[a].push(k); }
  const raw = {
    fetched: new Date().toISOString().slice(0, 10), min, floor: FLOOR, target: TARGET,
    companies, places,
    industries: Object.fromEntries(indIds.sort((a, b) => qn(a) - qn(b)).map((i) => [i, { name: indNames.get(i) ?? {} }])),
    industryUp: tree(indUp, 'i', 'u'),
    owners: Object.fromEntries(ownIds.sort((a, b) => qn(a) - qn(b)).map((o) => [o, { name: ownNames.get(o) ?? {}, country: ownCtyMap[o] ?? null }])),
    ownerKinds: tree(ownKinds, 'o', 't'), ownerKindUp: tree(ownKindUp, 't', 'u'),
    kindUp: tree(kindUp, 't', 'u'),
    areaKinds: tree(areaKinds, 'a', 't'), areaKindUp: tree(areaKindUp, 't', 'u'), areaCountries: areaCtyMap,
    kindNames: Object.fromEntries([...kindNames].sort((a, b) => qn(a[0]) - qn(b[0]))),
    industryUpNames: Object.fromEntries([...indUpNames].sort((a, b) => qn(a[0]) - qn(b[0]))),
  };
  fs.writeFileSync(RAW, JSON.stringify(raw));
  console.log(`wrote ${path.relative(ROOT, RAW)}: ${companies.length} companies, ${hqIds.length} places`);
}

/** Kinds of company that say who owns it (P31/P279*). */
const OWN_KINDS = {
  Q270791: 'state', Q1371849: 'state', Q17990971: 'state', Q1389604: 'state', Q5189488: 'state', Q2324813: 'state', Q124343324: 'state',
  Q891723: 'listed', Q5225895: 'listed',
  Q1589009: 'private', Q1395324: 'private',
  Q4539: 'coop', Q3277997: 'coop', Q614084: 'coop', Q1752346: 'coop',
  Q161726: 'multinational', Q658255: 'subsidiary',
};
/** Owners that are a state: a country, a government, a ministry, a region or town, a public body. */
const STATE_OWNERS = {
  Q6256: 'country', Q3624078: 'sovereign state', Q7188: 'government', Q192350: 'ministry', Q327333: 'government agency',
  Q107390: 'federated state', Q10864048: 'first-level administrative division', Q15284: 'municipality', Q515: 'city',
  Q270791: 'state-owned enterprise', Q1158780: 'sovereign wealth fund', Q2659904: 'government organization',
};
/** What an operating area is (P2541): the whole world, a part of it, a country, or a place within one. */
const AREA_KINDS = {
  Q16502: 'world', Q2: 'world', Q5107: 'continent', Q82794: 'region', Q1620908: 'historical region', Q484652: 'international organization',
  Q6256: 'country', Q3624078: 'country', Q10864048: 'subnational', Q15284: 'subnational', Q515: 'subnational', Q486972: 'subnational', Q56061: 'subnational',
};

// ---- The build: the snapshot, read into the two files the app loads.

/** Owned by its members: co-operatives, mutuals, credit unions, building societies. */
const COOP = /co-?operative|\bcoop\b|\bmutual\b|mutual (?:insurance|society|bank|company)|credit union|building society|raiffeisen|caisse|cooperativa|genossenschaft/;
/** A description that says the state owns it ("Saudi Arabian state-owned petroleum company", "empresa estatal"), not
 *  that it once did. */
const STATE_DESC = /(?<!formerly |former |previously |once )\b(?:state|government)[- ]owned\b|\bstate enterprise\b|\bnational oil company\b|\bparaestatal\b|\bempresa (?:estatal|pública)\b/;
const WAS_STATE = /\bprivati[sz]ed\b|\bformerly state|\bformer state/;
/** An owner whose name says it is a state, whatever Wikidata calls it ("Public Investment Fund", "Government of Norway"). */
const STATE_NAME = /\bgovernment\b|\bministry\b|\bstate council\b|\bsasac\b|sovereign|public investment fund|\btemasek\b|\bkhazanah\b|\bmubadala\b|\btreasury\b|^(?:republic|kingdom|state|federation|commonwealth) of\b/i;
/** A share 0–1: some statements give it in per cent ("9.98" for BAIC's 9.98% of Mercedes-Benz Group). */
const shareOf = (v) => { if (v == null || v === '') return null; const x = Number(v); return !Number.isFinite(x) || x < 0 || x > 100 ? null : Math.round((x > 1 ? x / 100 : x) * 1000) / 1000; };
/** Owners that are not someone: its own shares bought back ("treasury stock"). */
const NOT_OWNERS = new Set(['Q1516464']);

/** The sectors, in the order the files number them (src/companies/logic.ts SECTORS). */
const SECTORS = ['finance', 'tech', 'media', 'vehicles', 'transport', 'energy', 'industry', 'consumer', 'food', 'health', 'services', 'other'];
/**
 * A company's sector, read from words: its description first ("German automobile manufacturer"), then what kind of
 * thing Wikidata says it is ("airline", "bank"), then its industries and every industry above them (Wikidata's
 * industries are often a broad class: "activities of holding companies" for BMW). The strong rules are tried on every
 * text before the weak ones ("conglomerate", "manufacturer", "services"), and among the strong ones the first that
 * matches wins, so the narrower come first ("car rental" is transport, not vehicles; "financial services" is finance).
 */
const SECTOR_RULES = [
  ['industry', /agricultural machinery|farm machinery|tractor|chainsaw|packaging|power tools?|industrial gas/],
  ['transport', /car rental|car hire|car sharing|ride-?hailing|airline|air transport|aviation|\bairports?\b|railway|railroad|rail transport|\brail\b|shipping|logistic|transport|courier|parcel|delivery|freight|\bports?\b|port operator|\bbus\b|trucking|travel|touris|cruise|postal|maritime|ferry|ferries|\btaxi|toll road|hotel|hospitality|\bresorts?\b|flag carrier|carrier airline/],
  ['health', /pharma|biotech|health ?care|medical|medicine|\bhospitals?\b|\bdrugs?\b|drugstore|life science|diagnostic|vaccine|clinic|dental|healthcare/],
  ['finance', /\bbank|financ|insur|reinsur|invest|asset management|stock exchange|futures exchange|exchange operator|bourse|securities|\bcredit|payment|fintech|crypto|private equity|venture capital|brokerage|mortgage|\bfunds?\b|wealth management|money transfer/],
  ['vehicles', /automo|automobile|automaker|\bcars?\b|vehicle|motorcycle|\btrucks?\b|aerospace|aircraft|helicopter|spacecraft|spaceflight|\brockets?\b|\btyres?\b|\btires?\b|shipbuild|shipyard|locomotive|rolling stock|bicycle|auto parts|motor company|car brand|car maker|\bmotors?\b/],
  ['energy', /\boil\b|petroleum|natural gas|\bgas\b|energy|electric utility|electricity|electric power|power generation|power station|power company|transmission system|mining|\bmines?\b|\bminer\b|\bcoal\b|nuclear|renewable|solar|wind power|wind turbine|hydroelectric|\butilit(?:y|ies)\b|\bgold\b|copper|uranium|iron ore|diamond|lithium|nickel|alumin(?:i)?um|refiner/],
  ['media', /media|publish|\bfilms?\b|film studio|movie|cinema|television|\btv\b|broadcast|\bmusic\b|record label|record company|entertainment|newspaper|news agency|\bnews\b|advertis|animation|video game|game developer|game publisher|gaming|gambling|casino|lottery|betting|\banime|\bmanga|comics|\bbooks?\b|\bradio\b|streaming|talent agency|\bpress\b|magazine|motion picture|theme park|amusement park|marine (?:mammal )?park|circus|wrestling|\bsports? (?:company|group|programming|network|channel|entertainment)/],
  ['tech', /software|technolog|internet|telecom|telephon|computer|semiconductor|electronic|information technology|\bit services|it service|\bmobile|smartphone|e-?commerce|online|\bweb\b|website|digital|cloud|artificial intelligence|cybersecurity|data processing|search engine|social network|wireless|satellite|microchip|integrated circuit|robotics|\bapps?\b/],
  ['food', /\bfoods?\b|beverage|drinks?\b|\bbrew|\bbeers?\b|\bwine|winery|distill|spirits|whisk|vodka|tequila|\brum\b|dairy|\bmilk|bakery|\bbread|confection|chocolat|candy|sweets|snack|coffee|\btea\b|restaurant|fast[ -]food|catering|tobacco|cigar|agricultur|agribusiness|\bmeat|poultry|seafood|soft drink|bottled water|\bsugar|fishing|\bfarm|\bgrain|flour|\brice\b|\bfruit|juice|cereal|ice cream|cocoa|palm oil|livestock|fertili[sz]|liqueur|liquor|cider|\bsake\b|soju|mezcal|\bgin\b|champagne|bottler/],
  ['consumer', /retail|supermarket|hypermarket|department store|convenience store|grocery|clothing|clothes|fashion|apparel|garment|footwear|\bshoes?\b|sportswear|sporting goods|sports equipment|cosmetic|beauty|perfume|fragrance|luxury|jewel|\btoys?\b|furniture|household|consumer goods|consumer products|personal care|\bwatch(?:es|maker)?\b|\bshops?\b|\bstores?\b|chain store|home appliance|appliance|wholesal|mail order|duty[ -]free|eyewear|hygiene|detergent|musical instrument|guitar|piano|athletic|sports industry|multi-level marketing|direct selling|mouthwash|toothpaste|\bsoap|razor|\blocks?\b|bookstore|bookshop/],
  ['industry', /construction|chemical|\bsteel|\bmetals?\b|metallurg|machinery|machine tool|cement|concrete|building materials|\bmaterials\b|\bpaper\b|\bpulp\b|packaging|textile|defen[cs]e|\barms\b|weapon|firearm|ammunition|military|real estate|property|properties|\bglass\b|plastic|rubber|electrical equipment|\bequipment\b|\btools?\b|instrument|optic|camera|forestry|timber|lumber|infrastructure|housing|shipbuilding|printing|architect|space industry|elevator/],
  ['services', /consult|accounting|professional services|law firm|\blegal\b|staffing|recruit|employment agency|outsourc|security services|private security|security company|business services|\baudit|marketing|market research|rating agency|credit rating|human resources|facility management|cleaning services|waste management|\bwaste\b|recycling|water supply|education|training|certification|inspection|analytics/],
  ['industry', /conglomerate|chaebol|keiretsu|zaibatsu/],
];
const WEAK_RULES = [
  ['industry', /conglomerate|manufactur|industr|engineering|keiretsu|chaebol|\bmaker\b|producer|factory/],
  ['services', /holding|service|head offices|management|agency/],
];
const sectorFrom = (texts) => {
  const ts = texts.filter(Boolean).map((t) => t.toLowerCase().replace(/social media/g, 'social network'));
  for (const rules of [SECTOR_RULES, WEAK_RULES]) for (const t of ts) for (const [k, re] of rules) if (re.test(t)) return k;
  return 'other';
};
/** Kinds of thing (P31) on the list that are not companies, whatever else Wikidata says they are. */
const NOT_KINDS = new Set(['Q484652', 'Q15925165', 'Q1345691', 'Q5266746', 'Q4086495', 'Q31728', 'Q47728', 'Q1047437', 'Q17004679', 'Q245065', 'Q3918', 'Q1664720']);
/** Descriptions that say it is not a company (when nothing else in them says it is one). */
const NOT_DESC = /\b(?:cultural institution|federation representing|building or structure|(?:service|website|software|app) (?:developed|operated|run|owned) by|university|college|school|theatre|theater|national committee|ministry|government agency|united nations|intergovernmental|international organi[sz]ation|non-?profit|charity|charitable|foundation|trade union|labor union|museum|library|festival|sports club|football club|fitness|religious|church|military unit|police|incubator|accelerator|think tank|research institute|learned society|association)\b/;
/** Names and descriptions that say it is not a company, whatever else they say: crime, politics, the stage. */
const NEVER = /\bcartels?\b|cártel|drug traffick|narcotr|criminal|\bmafia\b|terroris|^politics of|(?:democratic|republican|socialist|communist|labour|labor|political) party|\bballet\b|\bopera\b|orchestra|\bchoir\b|dance company/i;
const IS_COMPANY = /compan|corporat|manufactur|\bfirm\b|\bbank|airline|enterprise|business|publish|\bbrand|\bmaker|producer|retailer|operator|conglomerate|\bgroup\b|\bchain\b|studio|\blabel\b|carrier|provider|developer|\bstate corporation|\bplc\b|\bltd\b|\binc\b/;

/** The year it was founded: the earliest statement; known to the year (precision 9) or only to its decade or century. */
const NOW = new Date().getUTCFullYear();
const foundedOf = (fs) => {
  const ok = fs.filter(([y]) => y != null && y <= NOW && y > -3000).sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  if (!ok.length) return [null, 0];
  const [y, pr] = ok[0];
  // The same year known to the year in another statement wins over a decade or century.
  const exact = ok.find(([y2, pr2]) => pr2 >= 9 && Math.abs(y2 - y) < (pr >= 9 ? 1 : pr === 8 ? 10 : 100));
  if (pr >= 9) return [y, 0];
  if (exact) return [exact[0], 0];
  return [y, 1];
};

const km = (a, b) => {
  const r = Math.PI / 180, dLat = (b[1] - a[1]) * r, dLon = (b[0] - a[0]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

/** The country (ISO code) whose shape holds a point, from the app's map of countries. */
async function countryAt() {
  const { createRequire } = await import('node:module');
  const require = createRequire(path.join(ROOT, 'package.json'));
  const { feature } = require('topojson-client');
  const { geoContains } = require('d3-geo');
  const topo = read(path.join(ROOT, 'public/data/base/countries-50m.json'));
  const shapes = feature(topo, topo.objects.countries).features;
  return (at) => shapes.find((f) => f.geometry && geoContains(f, at))?.id ?? null;
}

const ROWS = 'rows: [Wikidata id, Wikipedias, name, nombre (0: the same), what it is, qué es (0: the same or not said), place (index in places), country, year founded (null: not known), 1 when that year is only known to its decade or century, sector (index in sectors), ownership (l listed, p privately held, s state-owned, c co-operative or mutual, g part of a group), reach (g worldwide, i international, r regional, n national, l local; an estimate), the company that owns it (Wikidata id of one in either file, or 0), other owners ([name, nombre, share 0–1 or null, 1 when a state, Wikidata id], or 0), 1 when listed on a stock exchange, employees (0: not known), subsidiaries on Wikidata, industry, industria (0: the same)]. places: [name, nombre (0: the same), lon, lat, country, 1 when it is the headquarters\' town, 0 when the country\'s capital stands in for it].';

export async function build() {
  const raw = read(RAW);
  const inside = await countryAt();
  const C = read(path.join(ROOT, 'public/data/base/cities.json'));
  const ci = Object.fromEntries(C.fields.map((f, k) => [f, k]));
  const towns = C.rows.map((r) => ({ name: [r[ci.name], r[ci.name_es] || r[ci.name]], at: [r[ci.lon], r[ci.lat]], country: r[ci.country], capital: r[ci.capital] === 2, pop: r[ci.pop] }));
  const capitals = new Map();
  for (const t of towns) if (t.capital && (!capitals.has(t.country) || capitals.get(t.country).pop < t.pop)) capitals.set(t.country, t);
  const nameOf = (n) => [n?.en || n?.mul || n?.es || '', n?.es || n?.en || n?.mul || ''];
  const byId = new Map(raw.companies.map((c) => [c.id, c]));

  const kindWords = (c) => c.kinds.map((k) => raw.kindNames[k]).filter(Boolean);
  const kindUp = (c) => new Set(c.kinds.flatMap((k) => (raw.kindUp[k] ?? []).map((u) => OWN_KINDS[u])));
  const stateOwner = (o) => !NOT_OWNERS.has(o) && ((raw.ownerKinds[o] ?? []).some((t) => (raw.ownerKindUp[t] ?? []).length) || STATE_NAME.test(raw.owners[o]?.name?.en ?? ''));
  const areaIs = (a) => new Set((raw.areaKinds[a] ?? []).flatMap((t) => (raw.areaKindUp[t] ?? []).map((u) => AREA_KINDS[u])));

  // ---- Each company, in the words the app reads.
  // Shares 0–1, each owner once.
  for (const c of raw.companies) { const seen = new Set(); c.owners = c.owners.map(([o, sh]) => [o, shareOf(sh)]).filter(([o]) => !seen.has(o) && seen.add(o)); }
  const rows = new Map();
  for (const c of raw.companies) {
    // Its country: its headquarters' when that is one of its countries (or its only one).
    const hqs = c.hq.map((h) => ({ h, ...raw.places[h] })).filter((p) => p.at);
    // (Wikidata gives Tesla Israel alone, its headquarters in Austin: the headquarters' country wins when its
    // countries don't include it and its headquarters agree on one.)
    const hqCountries = [...new Set(hqs.map((p) => p.country).filter(Boolean))];
    let country = c.countries.find((k) => hqs.some((p) => p.country === k)) ?? (hqCountries.length === 1 ? hqCountries[0] : null) ?? (c.countries.length === 1 ? c.countries[0] : null);
    // With several countries and no headquarters to choose by: the one its headquarters' point or its own point falls
    // in, else its parent's (Carrefour: France and Belgium, its own point near Paris, Carrefour Group French).
    if (!country) {
      const at = c.at ? inside(c.at) : null;
      const up = c.parents.map((p) => raw.owners[p]?.country).filter(Boolean);
      country = hqs.map((p) => inside(p.at)).find((k) => k && c.countries.includes(k)) ?? (at && c.countries.includes(at) ? at : null)
        ?? c.countries.find((k) => up.includes(k)) ?? [...c.countries].sort()[0];
    }
    // Its place: its headquarters' town in that country, else its own point there (a factory, a seat), else the capital.
    let place = null;
    const hq = hqs.find((p) => (p.country ?? inside(p.at)) === country);
    if (hq) place = { name: nameOf(hq.name), at: hq.at, country, exact: 1 };
    else if (c.at && inside(c.at) === country) {
      const near = towns.filter((t) => t.country === country).map((t) => [t, km(t.at, c.at)]).sort((a, b) => a[1] - b[1])[0];
      if (near && near[1] <= 30) place = { name: near[0].name, at: near[0].at, country, exact: 1 };
    }
    if (!place) {
      // Named after the country, at its capital: "Japan: companies whose town Wikidata does not give".
      const cap = capitals.get(country);
      place = cap ? { name: [META[country].n, META[country].es || META[country].n], at: cap.at, country, exact: 0 } : null;
    }
    if (!place) continue;
    const [founded, approx] = foundedOf(c.founded);
    const name = nameOf(c.name);
    if (!name[0] || /^Q\d+$/.test(name[0])) continue;
    const desc = [c.desc.en || c.desc.mul || '', c.desc.es || ''];
    if (c.kinds.some((k) => NOT_KINDS.has(k)) || NEVER.test(`${name[0]} | ${desc[0]}`) || (NOT_DESC.test(desc[0].toLowerCase()) && !IS_COMPANY.test(desc[0].toLowerCase()))) continue;
    const inds = c.industry.map((i) => ({ i, name: nameOf(raw.industries[i]?.name), up: (raw.industryUp[i] ?? []).filter((u) => u !== i).map((u) => raw.industryUpNames[u]).filter(Boolean) }));
    const sector = sectorFrom([desc[0], ...kindWords(c), ...inds.map((x) => x.name[0]), ...inds.flatMap((x) => x.up), name[0]]);
    // The industry named on the card: the first that says the same sector, else none (Wikidata's "International
    // Standard Industrial Classification" under Microsoft says nothing).
    const industry = inds.find((x) => sectorFrom([x.name[0]]) === sector) ?? null;
    rows.set(c.id, { c, country, place, founded, approx, name, desc, sector, industry: industry ? industry.name : ['', ''] });
  }

  // ---- Who owns it: the state, a stock exchange, its members, a group, or private hands.
  const parentOf = (c) => c.parents.filter((p) => rows.has(p)).sort((a, b) => byId.get(b).sl - byId.get(a).sl || qn(a) - qn(b))[0] ?? null;
  for (const r of rows.values()) {
    const { c } = r;
    const ks = kindUp(c);
    const stateShare = c.owners.filter(([o]) => stateOwner(o));
    const listed = c.listed.length > 0;
    const said = `${r.desc[0]} ${r.desc[1]}`.toLowerCase();
    const stateHeld = ks.has('state') || stateShare.some(([, s]) => s != null && s >= 0.5) || (!listed && stateShare.some(([, s]) => s == null)) || (STATE_DESC.test(said) && !WAS_STATE.test(said));
    r.parent = parentOf(c);
    // Wikidata calls many a subsidiary a "public company" (a company limited by shares): that says it is listed only
    // when nothing owns it.
    r.listed = listed || (ks.has('listed') && !r.parent && !c.parents.length && !ks.has('subsidiary'));
    const coop = ks.has('coop') || COOP.test(`${kindWords(c).join(' ')} ${r.desc[0]} ${r.desc[1]}`.toLowerCase());
    r.own = stateHeld ? 's' : coop ? 'c' : r.listed ? 'l' : r.parent || c.parents.length || ks.has('subsidiary') ? 'g' : 'p';
  }
  // What a state's company owns is the state's too.
  for (let changed = true; changed;) {
    changed = false;
    for (const r of rows.values()) if (r.own === 'g' && r.parent && rows.get(r.parent).own === 's') { r.own = 's'; changed = true; }
  }

  // ---- How far it reaches: an estimate from where it works (P2541), where its subsidiaries are, what it is, and how
  // many Wikipedias write about it.
  const MULTI = /multinational|transnational|global|worldwide|international|multinacional|transnacional|mundial|internacional/;
  const LOCAL = /\blocal\b|regional (?:bank|airline|company|carrier|newspaper|utility)|municipal|city-owned|savings bank|cooperative bank|credit union|\bcounty\b|provincial|state-owned .* of the state of/;
  for (const r of rows.values()) {
    const { c, country } = r;
    const areas = c.area.map((a) => ({ a, is: areaIs(a), in: raw.areaCountries[a] ?? [] }));
    const abroad = new Set([...c.subs[1], ...areas.flatMap((x) => (x.is.has('country') ? [x.a] : x.in))].map((k) => BY_WD.get(k) ?? k).filter((k) => k !== country && META[k]));
    const words = `${kindWords(c).join(' ')} ${r.desc[0]} ${r.desc[1]}`.toLowerCase();
    const world = areas.some((x) => x.is.has('world'));
    const multi = kindUp(c).has('multinational') || MULTI.test(words);
    let reach;
    if (world || abroad.size >= 10 || (multi && (abroad.size >= 4 || c.sl >= 50)) || c.sl >= 90) reach = 'g';
    else if (multi || abroad.size >= 4 || (abroad.size >= 2 && c.sl >= 40) || c.sl >= 60) reach = 'i';
    else if (abroad.size >= 1 || areas.some((x) => x.is.has('continent') || x.is.has('region') || x.is.has('international organization'))) reach = 'r';
    else if (LOCAL.test(words) || (areas.length && areas.every((x) => x.is.has('subnational')))) reach = 'l';
    else reach = 'n';
    r.reach = reach;
  }

  // ---- The two files, each with its own places.
  const tables = () => {
    const places = [], ix = new Map();
    const place = (p) => {
      const k = `${p.name[0]}@${p.at}`;
      if (!ix.has(k)) ix.set(k, places.push([p.name[0], p.name[1] === p.name[0] ? 0 : p.name[1], p.at[0], p.at[1], p.country, p.exact]) - 1);
      return ix.get(k);
    };
    return { places, place };
  };
  const ownerRow = (o, share) => {
    const n = nameOf(raw.owners[o]?.name ?? byId.get(o)?.name);
    return n[0] && !/^Q\d+$/.test(n[0]) ? [n[0], n[1] === n[0] ? 0 : n[1], share, stateOwner(o) ? 1 : 0, o] : null;
  };
  const rowOf = (r, t) => {
    const { c } = r;
    // Other owners: those of P127 besides the company above it, and a parent company that is not in the lists.
    const owners = c.owners.filter(([o, s]) => o !== r.parent && o !== c.id && !NOT_OWNERS.has(o) && (s == null || s >= 0.05)).map(([o, s]) => ownerRow(o, s));
    if (!r.parent) for (const p of c.parents) if (!c.owners.some(([o]) => o === p)) owners.unshift(ownerRow(p, null));
    const os = owners.filter(Boolean).slice(0, 3);
    const what = r.desc[0].length > 90 ? '' : r.desc[0], whatEs = r.desc[1].length > 90 ? '' : r.desc[1];
    return [c.id, c.sl, r.name[0], r.name[1] === r.name[0] ? 0 : r.name[1], what || 0, whatEs && whatEs !== what ? whatEs : 0,
      t.place(r.place), r.country, r.founded, r.approx, SECTORS.indexOf(r.sector), r.own, r.reach, r.parent || 0, os.length ? os : 0,
      r.listed ? 1 : 0, c.staff && c.staff > 0 ? Math.round(c.staff) : 0, c.subs[0], r.industry[0] || 0, r.industry[1] && r.industry[1] !== r.industry[0] ? r.industry[1] : 0];
  };
  const a = tables(), b = tables();
  const firstRows = [], moreRows = [];
  for (const r of rows.values()) (r.c.first ? firstRows : moreRows).push(r);
  // A company of the first file never hangs from one in the second (climb() puts the owners first), and one in the
  // second can hang from either.
  const main = firstRows.map((r) => rowOf(r, a));
  const more = moreRows.map((r) => rowOf(r, b));
  const about = (which) => `Companies of the world: ${which} Where each is based, when it was founded, its sector, who owns it and how far it reaches, from Wikidata (CC0); the sector, ownership and reach are worked out as scripts/data/companies/README.md says. Wikidata answers of ${raw.fetched}. sectors: ${SECTORS.join(', ')}. ${ROWS}`;
  return {
    main: { about: about(`the world's best known (articles in ${raw.min} Wikipedias or more) and the companies that own them.`), fetched: raw.fetched, places: a.places, rows: main },
    more: { about: about(`more, loaded after companies.json: each country's own best known below the world's list, down to ${raw.floor} Wikipedias and up to a share scaled to the size of its economy, and the companies that own them.`), fetched: raw.fetched, places: b.places, rows: more },
    rows,
  };
}

const KNOWN = [
  // [Wikidata id, what, test]
  ['Q53268', 'Toyota: Japanese, 1937, vehicles, worldwide', (r) => r[7] === 'JPN' && r[8] === 1937 && SECTORS[r[10]] === 'vehicles' && r[12] === 'g'],
  ['Q160746', 'Nestlé: Swiss, food, listed', (r) => r[7] === 'CHE' && SECTORS[r[10]] === 'food' && r[11] === 'l'],
  ['Q871308', 'Pemex: Mexican, state-owned, energy', (r) => r[7] === 'MEX' && r[11] === 's' && SECTORS[r[10]] === 'energy'],
  ['Q679322', 'Saudi Aramco: Saudi, state-owned, energy', (r) => r[7] === 'SAU' && r[11] === 's' && SECTORS[r[10]] === 'energy'],
  ['Q380', 'Meta Platforms: American, tech, worldwide', (r) => r[7] === 'USA' && SECTORS[r[10]] === 'tech' && r[12] === 'g'],
  ['Q188217', 'SEAT: Spanish, in the Volkswagen Group', (r) => r[7] === 'ESP' && r[13] === 'Q156578'],
  ['Q23317', 'Audi: German, vehicles, in the Volkswagen Group', (r) => r[7] === 'DEU' && SECTORS[r[10]] === 'vehicles' && r[13] === 'Q156578'],
  ['Q775031', 'Grupo Bimbo: Mexican, food', (r) => r[7] === 'MEX' && SECTORS[r[10]] === 'food'],
  ['Q6496310', 'Banco Santander: Spanish, finance, listed', (r) => r[7] === 'ESP' && SECTORS[r[10]] === 'finance' && r[11] === 'l'],
  ['Q163327', 'Mondragon Corporation: Spanish, a co-operative', (r) => r[7] === 'ESP' && r[11] === 'c'],
  // Wikidata gives IKEA no country and no headquarters: its country of origin.
  ['Q54078', 'IKEA: Swedish, shops and consumer goods', (r) => r[7] === 'SWE' && SECTORS[r[10]] === 'consumer'],
  // France and Belgium on Wikidata, no headquarters: its own point is near Paris.
  ['Q217599', 'Carrefour: French', (r) => r[7] === 'FRA'],
];

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (args.includes('--fetch')) await fetchAll();
  else {
    const { main, more } = await build();
    const text = JSON.stringify(main), moreText = JSON.stringify(more);
    if (args.includes('--check')) {
      if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== text) { console.error('FAIL public/data/companies/companies.json is out of date; run node scripts/data/companies/build-companies.mjs'); process.exit(1); }
      if (!fs.existsSync(OUT_MORE) || fs.readFileSync(OUT_MORE, 'utf8') !== moreText) { console.error('FAIL public/data/companies/more.json is out of date; run node scripts/data/companies/build-companies.mjs'); process.exit(1); }
      const all = new Map([...main.rows, ...more.rows].map((r) => [r[0], r]));
      const firstIds = new Set(main.rows.map((r) => r[0]));
      const checks = [
        [main.rows.length >= 4000, `companies.json: ${main.rows.length} companies`],
        ...KNOWN.map(([q, msg, test]) => [all.has(q) && test(all.get(q)), `${msg}${all.has(q) ? ` (${JSON.stringify(all.get(q).slice(2, 14))})` : ' (missing)'}`]),
        [main.rows.every((r) => !r[13] || firstIds.has(r[13])), 'every owner of a company in companies.json is in companies.json too'],
        [more.rows.every((r) => !r[13] || all.has(r[13])) && more.rows.every((r) => !firstIds.has(r[0])), 'more.json: owners in either file, no company twice'],
        [[main, more].every((f) => f.rows.every((r) => f.places[r[6]] && r[2])), 'every company has a name and a place'],
      ];
      let bad = 0;
      for (const [ok, msg] of checks) { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} companies: ${msg}`); }
      process.exit(bad ? 1 : 0);
    }
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, text);
    fs.writeFileSync(OUT_MORE, moreText);
    for (const [name, f, t] of [['companies.json', main, text], ['more.json', more, moreText]]) {
      const count = (i, keys) => { const n = new Map(); for (const r of f.rows) n.set(keys ? keys[r[i]] : r[i], (n.get(keys ? keys[r[i]] : r[i]) ?? 0) + 1); return [...n].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(', '); };
      console.log(`${name}: ${f.rows.length} companies, ${f.places.length} places, ${(Buffer.byteLength(t) / 1e6).toFixed(2)} MB\n  sectors: ${count(10, SECTORS)}\n  ownership: ${count(11)}\n  reach: ${count(12)}`);
    }
  }
}
