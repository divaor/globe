// Breeds of the world (v0.77.0; horses and pack animals v0.78.0; farm animals v0.79.0; pets v0.80.0): checks the hand-written breed files of scripts/data/breeds-atlas/<animal>s/*.json
// (the format is in README.md) and joins each animal's into public/data/breeds-atlas/<animal>.json, for the map filter
// of Animals we tamed and bred.
//
//   node scripts/data/breeds-atlas/build-atlas.mjs            # check and write
//   node scripts/data/breeds-atlas/build-atlas.mjs --check    # CI: valid, and the output is up to date
//   node scripts/data/breeds-atlas/build-atlas.mjs --lint     # also warn about long texts and missing parts
//   node scripts/data/breeds-atlas/build-atlas.mjs --lint --only dogs/british-isles.json   # check one file, write nothing
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';
import { geoContains, geoDistance } from 'd3-geo';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const SRC = path.join(ROOT, 'scripts/data/breeds-atlas');
const OUT = path.join(ROOT, 'public/data/breeds-atlas');
const check = process.argv.includes('--check');
const lint = process.argv.includes('--lint');
const onlyAt = process.argv.indexOf('--only');
const only = onlyAt > 0 ? process.argv[onlyAt + 1] : null;

/** The animals, and the groups their breeds fall into (README.md). */
export const ANIMALS = {
  dog: {
    dir: 'dogs',
    types: ['herding', 'guardian', 'pinscher', 'terrier', 'spitz', 'scenthound', 'pointer', 'retriever', 'companion', 'sighthound', 'landrace'],
    about: 'kennel clubs (FCI, The Kennel Club, AKC)',
  },
  // v0.78.0: horses and ponies, and the pack animals (donkeys, mules, camels, llamas, alpacas and reindeer).
  horse: {
    dir: 'horses',
    types: ['oriental', 'racing', 'warmblood', 'baroque', 'draught', 'pony', 'gaited', 'stock', 'native', 'feral'],
    about: 'breed societies and stud books (the DAD-IS breed list of the FAO)',
  },
  pack: {
    dir: 'pack',
    types: ['donkey', 'hybrid', 'dromedary', 'bactrian', 'llama', 'alpaca', 'reindeer'],
    about: 'breed societies and herders\' associations (the DAD-IS breed list of the FAO)',
  },
  // v0.79.0: the farm animals. Cattle with the zebu, the yak and the water buffalo; sheep and goats; pigs and poultry.
  cattle: {
    dir: 'cattle',
    types: ['dairy', 'beef', 'dual', 'heritage', 'fighting', 'criollo', 'zebu', 'sanga', 'yak', 'buffalo', 'wild'],
    about: 'breed societies and herd books (the DAD-IS breed list of the FAO)',
  },
  sheep: {
    dir: 'sheep',
    types: ['finewool', 'longwool', 'meat', 'hill', 'primitive', 'fattail', 'dairysheep', 'hair', 'dairygoat', 'meatgoat', 'fibregoat'],
    about: 'breed societies and flock books (the DAD-IS breed list of the FAO)',
  },
  farmyard: {
    dir: 'farmyard',
    types: ['pig', 'heritagepig', 'layer', 'table', 'gamefowl', 'fancy', 'duck', 'goose', 'turkey', 'otherbird'],
    about: 'breed societies, poultry clubs and the poultry standards (the DAD-IS breed list of the FAO)',
  },
  // v0.80.0: the pets. Cats; rabbits, guinea pigs, the small rodents and ferrets; pigeons and cage birds; goldfish, koi and
  // the other bred fish.
  cat: {
    dir: 'cats',
    types: ['wild', 'natural', 'longhair', 'shorthair', 'oriental', 'mutation', 'hybrid'],
    about: 'the cat fancy\'s registries (GCCF, CFA, TICA, FIFe, WCF)',
  },
  smallpet: {
    dir: 'smallpets',
    types: ['rabbit', 'fancyrabbit', 'lop', 'cavy', 'rodent', 'ferret'],
    about: 'rabbit and cavy clubs (the BRC and the ARBA, the European standard) and the fancies of the small pets',
  },
  bird: {
    dir: 'birds',
    types: ['homer', 'tumbler', 'pouter', 'fancypigeon', 'utility', 'canary', 'cagebird'],
    about: 'pigeon and cage-bird societies (the European list of pigeon breeds, the canary and budgerigar societies)',
  },
  fish: {
    dir: 'fish',
    types: ['goldfish', 'fancygoldfish', 'koi', 'food', 'aquarium'],
    about: 'goldfish and koi societies, fish farms and the aquarium trade',
  },
};
const STATUS = ['common', 'rare', 'vulnerable', 'lost', 'revived'];
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const T = (v) => v && typeof v === 'object' && typeof v.en === 'string' && typeof v.es === 'string' && v.en.trim() && v.es.trim();

const topo = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/countries-10m.json'), 'utf8'));
const countries = new Map(feature(topo, topo.objects.countries).features.map((f) => [String(f.id), f]));
const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/base/countries-meta.json'), 'utf8'));

let errors = 0, warnings = 0;
const err = (where, msg) => { errors++; console.error(`✗ ${where}: ${msg}`); };
const warn = (where, msg) => { warnings++; if (lint) console.warn(`! ${where}: ${msg}`); };
/** How far a point is from a country's land, in km (0 inside). */
function kmFrom(f, at) {
  if (geoContains(f, at)) return 0;
  let best = Infinity;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const p of polys) for (const ring of p) for (const c of ring) best = Math.min(best, geoDistance(at, c));
  return best * 6371;
}

const outs = [];
// No id in two atlases: the quizzes and the stories' map links find a breed by its id alone.
const everyId = new Map();
for (const [animal, def] of Object.entries(ANIMALS)) {
  const dir = path.join(SRC, def.dir);
  if (!fs.existsSync(dir) || (only && !only.startsWith(`${def.dir}/`))) continue;
  const all = [], ids = new Map();
  const regions = [];
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json') && (!only || `${def.dir}/${f}` === only)).sort()) {
    const src = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    const where = `${def.dir}/${file}`;
    if (src.animal !== animal) err(where, `"animal" should be "${animal}"`);
    if (!T(src.region)) err(where, 'needs a region { en, es }');
    regions.push({ file: file.replace(/\.json$/, ''), name: src.region });
    for (const b of src.breeds ?? []) {
      const w = `${where} ${b.id ?? b.name?.en ?? '?'}`;
      if (!ID.test(b.id ?? '')) err(w, 'id: lowercase words joined by hyphens');
      if (ids.has(b.id)) err(w, `id also used in ${ids.get(b.id)}`);
      ids.set(b.id, where);
      if (b.qid != null && !/^Q\d+$/.test(b.qid)) err(w, 'qid: a Wikidata id (Q123)');
      if (b.img != null && (typeof b.img !== 'string' || !b.img.trim() || /[/|]/.test(b.img))) err(w, 'img: a Wikimedia Commons file name ("Border Collie 600.jpg")');
      for (const k of ['name', 'place', 'bredFor', 'text', 'changed']) if (!T(b[k])) err(w, `needs ${k} { en, es }`);
      if (!def.types.includes(b.type)) err(w, `type "${b.type}": one of ${def.types.join(', ')}`);
      if (!Array.isArray(b.at) || b.at.length !== 2 || !b.at.every(Number.isFinite) || Math.abs(b.at[0]) > 180 || Math.abs(b.at[1]) > 90) err(w, 'at: [lon, lat]');
      else if (!meta[b.country]) err(w, `country "${b.country}": an ISO A3 code of countries-meta.json`);
      else {
        const f = countries.get(b.country);
        const km = f ? kmFrom(f, b.at) : Infinity;
        // A coastal town can fall just outside the 1:10m coastline.
        if (km > 15) err(w, `at [${b.at}] is ${Math.round(km)} km outside ${meta[b.country].n}`);
      }
      if (!Number.isInteger(b.from) || b.from < -15000 || b.from > 2026) err(w, 'from: a year (BC negative)');
      if (b.when != null && !T(b.when)) err(w, 'when: { en, es }');
      if (!STATUS.includes(b.status)) err(w, `status: one of ${STATUS.join(', ')}`);
      if (b.status === 'lost' && !(Number.isInteger(b.lost) && b.lost >= b.from)) err(w, 'a lost breed needs "lost": the year it died out');
      if (b.status !== 'lost' && b.lost != null) err(w, '"lost" only for status "lost"');
      if (b.aka != null && !(Array.isArray(b.aka.en) && Array.isArray(b.aka.es))) err(w, 'aka: { en: [], es: [] }');
      if (b.ancestry != null && !T(b.ancestry)) err(w, 'ancestry: { en, es }');
      if (b.parents != null && !Array.isArray(b.parents)) err(w, 'parents: a list of ids');
      for (const m of b.moments ?? []) if (!Number.isInteger(m.year) || !m.en || !m.es) err(w, 'a moment needs year, en and es');
      if ((b.moments ?? []).some((m, i, a) => i && m.year < a[i - 1].year)) err(w, 'moments: oldest first');
      if (b.fci != null && !Number.isInteger(b.fci)) err(w, 'fci: a number');
      if (!b.wiki || typeof b.wiki.en !== 'string' || typeof b.wiki.es !== 'string') err(w, 'wiki: { en, es } ("" where there is no article)');
      if (!Number.isInteger(b.wp)) err(w, 'wp: the number of Wikipedias');
      for (const l of ['en', 'es']) {
        if ((b.text?.[l] ?? '').length > 480) warn(w, `text.${l} is ${b.text[l].length} characters`);
        if ((b.changed?.[l] ?? '').length > 340) warn(w, `changed.${l} is ${b.changed[l].length} characters`);
        if ((b.bredFor?.[l] ?? '').length > 90) warn(w, `bredFor.${l} is ${b.bredFor[l].length} characters`);
      }
      if (/\d{2},\d{3}/.test(b.text?.es ?? '') || /\d{2},\d{3}/.test(b.changed?.es ?? '')) err(w, 'Spanish numbers: a space for thousands');
      if (/\bBC\b|\bAD\b/.test(`${b.text?.es} ${b.changed?.es}`)) err(w, 'Spanish dates: a. C. / d. C.');
      all.push(b);
    }
  }
  // Checking one file, a parent may be in another region's file.
  for (const b of all) for (const p of b.parents ?? []) if (!ids.has(p)) (only ? warn : err)(`${b.id}`, `parent "${p}" is not in ${only ? only : 'the atlas'}`);
  // Compact output: one row a breed, texts by language.
  all.sort((a, b) => b.wp - a.wp || a.id.localeCompare(b.id));
  const out = {
    animal, about: `Breeds of the world: written for Animals we tamed and bred from breed clubs, ${def.about} and the histories they cite; Wikidata for the items and their pictures.`,
    regions,
    breeds: all.map((b) => {
      const o = { id: b.id, n: [b.name.en, b.name.es], t: b.type, at: b.at.map((v) => Math.round(v * 1000) / 1000), c: b.country, y: b.from, s: b.status, wp: b.wp,
        p: [b.place.en, b.place.es], f: [b.bredFor.en, b.bredFor.es], tx: [b.text.en, b.text.es], ch: [b.changed.en, b.changed.es], w: [b.wiki.en, b.wiki.es] };
      if (b.qid) o.q = b.qid;
      if (b.img) o.i = b.img;
      if (b.when) o.wh = [b.when.en, b.when.es];
      if (b.lost) o.l = b.lost;
      if (b.aka && (b.aka.en.length || b.aka.es.length)) o.k = [b.aka.en, b.aka.es];
      if (b.parents?.length) o.pa = b.parents;
      if (b.ancestry) o.an = [b.ancestry.en, b.ancestry.es];
      if (b.moments?.length) o.m = b.moments.map((m) => [m.year, m.en, m.es]);
      if (b.fci) o.fci = b.fci;
      if (b.akc) o.akc = b.akc;
      return o;
    }),
  };
  for (const b of all) { if (everyId.has(b.id) && everyId.get(b.id) !== animal) err(b.id, `also in the ${everyId.get(b.id)} atlas`); everyId.set(b.id, animal); }
  outs.push([animal, JSON.stringify(out) + '\n', all.length]);
}

if (errors) { console.error(`\n${errors} error(s)`); process.exit(1); }
if (only) { console.log(`${only}: ${outs[0]?.[2] ?? 0} breeds, no errors${warnings ? `, ${warnings} warning(s)` : ''}`); process.exit(0); }
for (const [animal, text, n] of outs) {
  const file = path.join(OUT, `${animal}.json`);
  if (check) {
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { console.error(`public/data/breeds-atlas/${animal}.json is out of date: run node scripts/data/breeds-atlas/build-atlas.mjs`); process.exit(1); }
    console.log(`breeds-atlas/${animal}.json is up to date (${n} breeds)`);
  } else {
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(file, text);
    console.log(`wrote public/data/breeds-atlas/${animal}.json: ${n} breeds (${Math.round(text.length / 1024)} KB)${warnings ? `, ${warnings} warning(s)${lint ? '' : ' (--lint lists them)'}` : ''}`);
  }
}
