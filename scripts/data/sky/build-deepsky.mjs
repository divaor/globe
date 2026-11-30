// The telescope's sky (v0.60.0): what Tonight's sky and the sky view need beyond the naked-eye sky of build-sky.mjs.
//   public/data/sky/deepsky.json  about 2,600 deep-sky objects: every Messier and Caldwell object and the brighter NGC
//                                 and IC galaxies, clusters and nebulae, with size, shape, brightness and surface
//                                 brightness; tied to objects.json's cards where there is one (`ref`)
//   public/data/sky/stars8.json   the stars from magnitude 6 to 8 (about 40,000; stars.json has those to 6) for finder charts and the sky view
//                                 zoomed in; the brighter ones are stars.json's
//   public/data/sky/doubles.json  showpiece double stars (researched: _doubles.json)
//   public/data/sky/showers.json  the meteor showers (researched: _showers.json)
// Sources: OpenNGC (Mattia Verga, CC BY-SA 4.0: NGC.csv and addendum.csv), d3-celestial (Olaf Frohn, BSD 3-clause:
// stars.8.json, from XHIP), the common names in Spanish written for the app (_dsonames.json; Portuguese, French and
// German in i18n/data-<lang>.json).
//
//   node scripts/data/sky/build-deepsky.mjs <folder with NGC.csv, addendum.csv, stars.8.json>
//   node scripts/data/sky/build-deepsky.mjs --check     (validate the researched files and the outputs; no sources needed)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const OUT = path.join(ROOT, 'public/data/sky');
const args = process.argv.slice(2);
const check = args.includes('--check');
const SRC = args.find((a) => !a.startsWith('--'));
const errors = [];
const fail = (m) => errors.push(m);
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const readOpt = (f) => (fs.existsSync(path.join(HERE, f)) ? read(path.join(HERE, f)) : null);
const isText = (t) => t && typeof t === 'object' && typeof t.en === 'string' && t.en.trim() && typeof t.es === 'string' && t.es.trim();
const r3 = (v) => Math.round(v * 1000) / 1000;
const r1 = (v) => Math.round(v * 10) / 10;

/** Writes a file, or in --check compares it with what is there. */
function emit(name, data) {
  const p = path.join(OUT, name);
  const text = `${JSON.stringify(data)}\n`;
  if (check) { if (!fs.existsSync(p)) fail(`${name} is missing`); return; }
  fs.writeFileSync(p, text);
  console.log(`wrote public/data/sky/${name} (${Math.round(text.length / 1024)} KB)`);
}

// ---- the researched files -------------------------------------------------------------------------------------------

const RD = readOpt('_doubles.json');
const RS = readOpt('_showers.json');
const NAMES = readOpt('_dsonames.json') ?? { _about: '', names: {} };
const inSky = (ra, dec) => typeof ra === 'number' && ra >= 0 && ra < 360 && typeof dec === 'number' && dec >= -90 && dec <= 90;
if (RD) {
  const ids = new Set();
  for (const d of RD.doubles) {
    const at = `_doubles.json ${d.id}`;
    if (ids.has(d.id)) fail(`${at}: repeated id`); ids.add(d.id);
    if (!isText(d.name) || !isText(d.text) || !isText(d.colours ?? { en: '-', es: '-' })) fail(`${at}: name, text and colours need en and es`);
    if (!inSky(d.ra, d.dec)) fail(`${at}: ra/dec out of range`);
    if (!Array.isArray(d.mags) || d.mags.length < 2 || d.mags.some((m) => typeof m !== 'number')) fail(`${at}: mags`);
    if (typeof d.sep !== 'number' || d.sep <= 0) fail(`${at}: sep`);
    if (!Array.isArray(d.sources) || !d.sources.length) fail(`${at}: no sources`);
  }
  emit('doubles.json', { source: 'Atlas Globe research (sources in scripts/data/sky/_doubles.json)', doubles: RD.doubles.map(({ sources: _s, ...d }) => ({ ...d, ra: r3(d.ra), dec: r3(d.dec) })) });
} else if (check) fail('_doubles.json is missing');
if (RS) {
  const ids = new Set();
  for (const s of RS.showers) {
    const at = `_showers.json ${s.id}`;
    if (ids.has(s.id)) fail(`${at}: repeated id`); ids.add(s.id);
    if (!isText(s.name) || !isText(s.text)) fail(`${at}: name and text need en and es`);
    if (!inSky(s.ra, s.dec)) fail(`${at}: radiant out of range`);
    if (typeof s.peakSL !== 'number' || s.peakSL < 0 || s.peakSL >= 360) fail(`${at}: peakSL`);
    if (!Array.isArray(s.active) || s.active.length !== 2) fail(`${at}: active`);
    if (!Array.isArray(s.sources) || !s.sources.length) fail(`${at}: no sources`);
  }
  emit('showers.json', { source: 'Atlas Globe research after the International Meteor Organization (sources in scripts/data/sky/_showers.json)', showers: RS.showers.map(({ sources: _s, ...s }) => s) });
} else if (check) fail('_showers.json is missing');

// ---- the deep-sky objects -------------------------------------------------------------------------------------------

/** OpenNGC's types → the app's (the same as objects.json's) and a finer kind. */
const TYPE = {
  G: ['galaxy'], GPair: ['galaxy', 'pair'], GTrpl: ['galaxy', 'trio'], GGroup: ['galaxy', 'group'],
  OCl: ['open'], GCl: ['globular'], PN: ['planetary'], SNR: ['snr'],
  HII: ['nebula', 'emission'], EmN: ['nebula', 'emission'], Neb: ['nebula'], RfN: ['nebula', 'reflection'], 'Cl+N': ['nebula', 'cluster'],
  DrkN: ['dark'], '*Ass': ['other', 'asterism'], '**': ['star', 'double'], '*': ['star'], Other: ['other'],
};
const hms = (s) => { const [h, m, x] = s.split(':').map(Number); return (h + m / 60 + x / 3600) * 15; };
const dms = (s) => { const neg = s.trim().startsWith('-'); const [d, m, x] = s.replace(/^[+-]/, '').split(':').map(Number); return (neg ? -1 : 1) * (d + m / 60 + x / 3600); };
const num = (s) => (s === '' || s == null ? null : Number(s));
/** NGC0224 → NGC 224; IC0434 → IC 434; Mel022 → Mel 22. */
const desigOf = (name) => { const m = /^([A-Za-z]+)0*(\d+)(.*)$/.exec(name); return m ? `${m[1]} ${m[2]}${m[3]}` : name; };

const RO = read(path.join(OUT, 'objects.json')).objects;
/** The cards of objects.json, by every name they go by (M31, NGC 224, Caldwell 99 → C99). */
const cardBy = new Map();
for (const o of RO) {
  cardBy.set(o.id, o);
  for (const d of String(o.desig ?? '').split(/,| and |\(|\)/)) {
    const t = d.trim().replace(/^Caldwell (\d+)$/, 'C$1').replace(/^Melotte (\d+)$/, 'Mel $1');
    if (/^(NGC|IC|Mel|C) ?\d+$/.test(t) && !cardBy.has(t)) cardBy.set(t.replace(/^C (\d+)/, 'C$1'), o);
  }
}

/** OpenNGC's common names as people write them: Greek letters, no leading "the", one capital style; a few that are not
 *  names to show (a catalogue's label, a part of something else) are left out. */
const GREEK = { alf: 'α', bet: 'β', gam: 'γ', del: 'δ', eps: 'ε', zet: 'ζ', eta: 'η', tet: 'θ', iot: 'ι', kap: 'κ', lam: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', omi: 'ο', pi: 'π', rho: 'ρ', sig: 'σ', tau: 'τ', ups: 'υ', phi: 'φ', chi: 'χ', psi: 'ψ', ome: 'ω' };
const DROP = new Set(['Browning', 'Gem A', 'Fornax B', 'Rosette B', 'Lower Sword', 'Upper Sword', 'Coalsack Cluster', 'Fornax Dwarf Cluster 3', 'Fourcade-Figueroa', 'Orion B']);
function cleanName(n) {
  if (!n || DROP.has(n)) return '';
  // "the Running Man Nebula" (OpenNGC writes theta "tet", so "the" is only ever the article).
  n = n.replace(/^the /, '').replace(/ nebula$/, ' Nebula').replace(/'/g, '’');
  n = n.replace(/^(alf|bet|gam|del|eps|zet|eta|tet|iot|kap|lam|mu|nu|xi|omi|pi|rho|sig|tau|ups|phi|chi|psi|ome) /, (_, g) => `${GREEK[g]} `);
  // NGC 3561, the Guitar, is a pair of galaxies (not the pulsar's Guitar Nebula).
  if (n === 'Guitar') n = 'The Guitar';
  if (n === 'Eyes') n = 'The Eyes';
  // A Greek letter stays small (λ Cen Nebula); a word gets its capital.
  return /^[a-z]/.test(n) ? n[0].toUpperCase() + n.slice(1) : n;
}

/** Caldwell objects whose card goes by another name, and the Double Cluster (OpenNGC: an association) as the pair of
 *  open clusters it is. */
const ALIAS = { C14: 'NGC 869' };
const RETYPE = { C14: ['open', 'double'] };

const cardByName = new Map(RO.map((o) => [o.name.en.toLowerCase(), o]));

let objects = [];
if (!check) {
  const csv = (f) => {
    const lines = fs.readFileSync(path.join(SRC, f), 'utf8').split(/\r?\n/).filter(Boolean);
    const head = lines[0].split(';');
    return lines.slice(1).map((l) => Object.fromEntries(l.split(';').map((v, i) => [head[i], v])));
  };
  const rows = [...csv('NGC.csv'), ...csv('addendum.csv')];
  for (const r of rows) {
    if (r.Type === 'Dup' || r.Type === 'NonEx' || r.Type === 'Nova') continue;
    const [type, kind] = TYPE[r.Type] ?? ['other'];
    const m = r.M ? Number(r.M) : /^M(\d+)$/.test(r.Name) ? Number(r.Name.slice(1)) : null;
    const cm = /\bC (\d{3})\b/.exec(r.Identifiers) ?? /^C(\d{3})$/.exec(r.Name);
    const c = cm ? Number(cm[1]) : null;
    const v = num(r['V-Mag']), b = num(r['B-Mag']);
    // The visual brightness: V, else B less a typical colour (galaxies and clusters are yellowish). A galaxy's V is
    // sometimes measured through a small aperture (NGC 253's 11.1 against B 7.9): one fainter than its B is not used.
    const mag = type === 'galaxy' && b != null && (v == null || v > b) ? b - 0.8
      : v ?? (b != null ? b - (type === 'galaxy' || type === 'globular' ? 0.8 : type === 'open' ? 0.4 : 0) : null);
    const maj = num(r.MajAx), min = num(r.MinAx), pa = num(r.PosAng), sb = num(r.SurfBr);
    const common = cleanName(r['Common names'] ? r['Common names'].split(',')[0].trim() : '');
    // Who gets in: every Messier and Caldwell object; galaxies to magnitude 12.5 (a 200 mm telescope's reach under a
    // dark sky); globulars to 12; open clusters to 10
    // or 10′ wide; planetary nebulae to 13; nebulae to 12, or 5′ wide when (as often) they have no magnitude; and
    // anything with a common name that is not a lone star.
    const keep = m != null || c != null
      || (type === 'galaxy' && mag != null && mag <= 12.5)
      || (type === 'globular' && mag != null && mag <= 12)
      || (type === 'open' && ((mag != null && mag <= 10) || (maj ?? 0) >= 10))
      || (type === 'planetary' && mag != null && mag <= 13)
      || ((type === 'nebula' || type === 'snr') && ((mag != null && mag <= 12) || (maj ?? 0) >= 5))
      || (!!common && type !== 'star' && type !== 'other');
    if (!keep) continue;
    const desig = /^(NGC|IC)\d/.test(r.Name) ? desigOf(r.Name) : r.NGC ? `NGC ${Number(r.NGC)}` : r.IC ? `IC ${Number(r.IC)}` : desigOf(r.Name);
    const id = m != null ? `M${m}` : /^(NGC|IC)\d/.test(r.Name) ? desig : c != null ? `C${c}` : desig;
    // A card by any of its numbers, or by its name when OpenNGC lists it under another number (the Large Magellanic
    // Cloud, the Eagle Nebula's gas as IC 4703) close by.
    const byName = common ? cardByName.get(common.toLowerCase()) : undefined;
    const ra0 = hms(r.RA), de0 = dms(r.Dec);
    const near = byName && Math.acos(Math.min(1, Math.sin(de0 * Math.PI / 180) * Math.sin(byName.dec * Math.PI / 180) + Math.cos(de0 * Math.PI / 180) * Math.cos(byName.dec * Math.PI / 180) * Math.cos((ra0 - byName.ra) * Math.PI / 180))) * 180 / Math.PI < 3 ? byName : undefined;
    const card = (m != null ? cardBy.get(`M${m}`) : null) ?? cardBy.get(id) ?? cardBy.get(desig) ?? (c != null ? cardBy.get(ALIAS[`C${c}`] ?? `C${c}`) : null) ?? near;
    const [t, k] = c != null && RETYPE[`C${c}`] ? RETYPE[`C${c}`] : [type, kind];
    const o = {
      id: card?.id ?? id, t, ...(k ? { k } : {}),
      ra: r3(hms(r.RA)), dec: r3(dms(r.Dec)),
      ...(mag != null ? { mag: r1(mag) } : {}),
      ...(maj != null ? { sz: [maj, min ?? maj, ...(pa != null ? [pa] : [])] } : {}),
      ...(sb != null && type === 'galaxy' ? { sb: r1(sb) } : {}),
      con: r.Const,
      ...(m != null ? { m } : {}), ...(c != null ? { c } : {}),
      ...(desig !== (card?.id ?? id) ? { d: desig } : {}),
      ...(r.Hubble ? { h: r.Hubble } : {}),
      ...(card ? { ref: card.id } : common ? { n: { en: common, es: NAMES.names[common]?.es ?? common } } : {}),
    };
    objects.push(o);
  }
  // M102: OpenNGC leaves it as a duplicate of M101; it is usually taken to be NGC 5866 (objects.json's card).
  const m102 = objects.find((o) => o.d === 'NGC 5866' || o.id === 'NGC 5866');
  if (m102 && !objects.some((o) => o.m === 102)) Object.assign(m102, { id: 'M102', m: 102, d: 'NGC 5866', ref: cardBy.has('M102') ? 'M102' : undefined });
  // One object per id: a second row for the same card (the Double Cluster as Caldwell 14 and as NGC 869) gives the
  // first what it lacks (its Caldwell number).
  const byId = new Map();
  objects = objects.filter((o) => {
    const first = byId.get(o.id);
    if (!first) { byId.set(o.id, o); return true; }
    for (const k of ['m', 'c', 'mag', 'sz']) if (first[k] == null && o[k] != null) first[k] = o[k];
    return false;
  });
  objects.sort((a, b) => (a.m ?? 999) - (b.m ?? 999) || (a.c ?? 999) - (b.c ?? 999) || (a.mag ?? 99) - (b.mag ?? 99));
} else {
  objects = read(path.join(OUT, 'deepsky.json')).objects;
}

// The checks: every Messier and Caldwell object once, positions in the sky, cards that exist.
const ms = new Set(objects.filter((o) => o.m).map((o) => o.m)), cs = new Set(objects.filter((o) => o.c).map((o) => o.c));
for (let k = 1; k <= 110; k++) if (!ms.has(k)) fail(`deepsky.json: no M${k}`);
for (let k = 1; k <= 109; k++) if (!cs.has(k)) fail(`deepsky.json: no Caldwell ${k}`);
const ids = new Set();
for (const o of objects) {
  if (ids.has(o.id)) fail(`deepsky.json: repeated id ${o.id}`); ids.add(o.id);
  if (!inSky(o.ra, o.dec)) fail(`deepsky.json ${o.id}: ra/dec`);
  if (o.ref && !RO.some((x) => x.id === o.ref)) fail(`deepsky.json ${o.id}: no card ${o.ref}`);
  if (o.n && !isText(o.n)) fail(`deepsky.json ${o.id}: name`);
  if (o.n && (!NAMES.names[o.n.en]?.es || NAMES.names[o.n.en].es !== o.n.es)) fail(`deepsky.json ${o.id}: "${o.n.en}" has no Spanish name in _dsonames.json`);
}
if (objects.length < 2000 || objects.length > 4000) fail(`deepsky.json: ${objects.length} objects (expected 2,000–4,000)`);
emit('deepsky.json', { source: 'OpenNGC (Mattia Verga, CC BY-SA 4.0), https://github.com/mattiaverga/OpenNGC; names in Spanish from Wikidata (CC0); tied to the cards of objects.json', objects });

// ---- the fainter stars ----------------------------------------------------------------------------------------------

if (!check) {
  const s8 = read(path.join(SRC, 'stars.8.json')).features;
  const flat = [];
  let n = 0;
  for (const f of s8) {
    const mag = Number(f.properties.mag);
    if (!(mag > 6 && mag <= 8)) continue;
    let [ra, dec] = f.geometry.coordinates;
    if (ra < 0) ra += 360;
    const bv = Number(f.properties.bv);
    flat.push(Math.round(ra * 1000) % 360000, Math.round(dec * 1000), Math.round(mag * 100), Number.isFinite(bv) ? Math.round(bv * 100) : 60);
    n++;
  }
  if (n < 30000) fail(`stars8.json: only ${n} stars`);
  emit('stars8.json', { source: 'd3-celestial (Olaf Frohn, BSD 3-clause), stars.8.json from XHIP (Anderson & Francis 2012)', note: 'ra×1000, dec×1000, mag×100, b−v×100 for each star, magnitude 6 to 8', stars: flat });
} else if (!fs.existsSync(path.join(OUT, 'stars8.json'))) fail('stars8.json is missing');

if (errors.length) { for (const e of errors) console.error(`FAIL ${e}`); process.exit(1); }
console.log(check ? 'deep sky: ok' : `deep sky: ${objects.length} objects (${ms.size} Messier, ${cs.size} Caldwell)`);
