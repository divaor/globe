#!/usr/bin/env node
// Where is it from? (Fill the map, v0.86.0): for each category, the things from each country that the game asks —
// rank 1 the best known (asked in Easy), 2 and on less known (asked in Hard). Countries with nothing in a category are
// left out of its map.
//  - breeds: the breed atlases (public/data/breeds-atlas), each country's breeds ranked by how many Wikipedias have
//    an article on them; lost breeds and wild ancestors left out; names in Portuguese, French and German, and which
//    names give their country away, from where/breed-names.json (written by hand);
//  - people: the best-known people born in each country (public/data/born, Wikidata CC0), by how many Wikipedias
//    write about them; the country is the one whose shape holds the birthplace today (none for a birthplace in
//    Jerusalem or Crimea, whose country is disputed); not living politicians and royals, nor people known above all
//    for atrocities, terror or dictatorship;
//  - art, books, music, inventions, buildings, dishes: written by hand (where/<list>.json, checked by
//    where/check.mjs); works and buildings the art guide knows (public/data/artguide, Wikidata CC0) get its picture.
//  - legends (v0.105.0): the stories of the Myths and legends map (public/data/legends), chosen and ranked by hand for
//    each country (where/legends.json); the other countries that tell a story too are kept with it (al).
// Anything whose name names its country (its name, its people's, its capital: where/demonyms.json) is left out.
// Writes public/data/fill/where-<category>.json; --check compares them with what it would write.
// Usage: node scripts/data/fill/build-where.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { check, giveaways, givesAway, LISTS, fold } from './where/check.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const require = createRequire(path.join(ROOT, 'package.json'));
const { feature } = require('topojson-client');
const { geoContains } = require('d3-geo');
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const OUT = path.join(ROOT, 'public/data/fill');
const CHECK = process.argv.includes('--check');

const deck = J('public/data/master/deck.json').countries;
const inDeck = new Set(deck.map((c) => c.id));
const LANGS = ['en', 'es', 'pt', 'fr', 'de'];
/** How many of a country's things each category keeps (rank 1, then the less known). */
const KEEP = { breeds: 4, people: 5 };
const out = {};
const problems = [];

/** A name in the five languages, without the ones that read as the English. */
function names(en, es, more = {}) {
  const n = { en, es: es || en };
  for (const l of ['pt', 'fr', 'de']) if (more[l] && more[l] !== en) n[l] = more[l];
  return n;
}
const asks = (c, it) => [...Object.values(it.n), it.by].filter((s) => typeof s === 'string' && s);
const safe = (c, it, words = giveaways(c)) => !asks(c, it).some((s) => givesAway(c, s, words));
/** Ranks 1, 2, 3… within each country, in the order given. */
function rank(items) {
  const n = new Map();
  for (const it of items) { const k = (n.get(it.c) ?? 0) + 1; n.set(it.c, k); it.r = k; }
  return items;
}

// The country whose shape holds a point today (people's birthplaces, the art guide's buildings).
const topo = J('public/data/base/countries-50m.json');
const shapes = feature(topo, topo.objects.countries).features.map((f) => {
  let w = 180, s = 90, e = -180, n = -90;
  const walk = (c) => (typeof c[0] === 'number' ? ((w = Math.min(w, c[0])), (e = Math.max(e, c[0])), (s = Math.min(s, c[1])), (n = Math.max(n, c[1]))) : c.forEach(walk));
  walk(f.geometry?.coordinates ?? []);
  return { f, id: f.id, b: [w, s, e, n] };
});
const find = (lon, lat) => {
  for (const x of shapes) {
    if (lon < x.b[0] || lon > x.b[2] || lat < x.b[1] || lat > x.b[3]) continue;
    if (x.f.geometry && geoContains(x.f, [lon, lat])) return x.id;
  }
  return null;
};

// ---- Breeds
{
  const BN = path.join(HERE, 'where/breed-names.json');
  const extra = fs.existsSync(BN) ? JSON.parse(fs.readFileSync(BN, 'utf8')).breeds : {};
  const KIND = {
    dog: () => 'dog', cat: () => 'cat', horse: () => 'horse', fish: () => 'fish', smallpet: (t) => (t === 'cavy' ? 'cavy' : t === 'ferret' ? 'ferret' : t === 'rodent' ? 'rodent' : 'rabbit'),
    cattle: (t) => (t === 'buffalo' ? 'buffalo' : t === 'yak' ? 'yak' : 'cattle'), sheep: (t) => (/goat$/.test(t) ? 'goat' : 'sheep'),
    farmyard: (t) => (/pig$/.test(t) ? 'pig' : t === 'duck' ? 'duck' : t === 'goose' ? 'goose' : t === 'turkey' ? 'turkey' : 'chicken'),
    bird: (t) => (t === 'canary' ? 'canary' : /pigeon|pouter|homer|tumbler/.test(t) ? 'pigeon' : 'bird'),
    pack: (t) => (t === 'dromedary' || t === 'bactrian' ? 'camel' : ['donkey', 'reindeer', 'llama', 'alpaca'].includes(t) ? t : 'hybrid'),
  };
  // A breed, not a kind of animal: the domestic form of a species ("Domestic yak", the ferret, the cockatiel), a cross of
  // two kinds (the mule) and a feral horse say little about a country. The best known is weighed by the kind of animal,
  // so a country's best-known dog or horse comes before an aquarium fish with as many Wikipedias.
  const NOT_BREED = new Set(['hybrid', 'feral', 'cagebird', 'yak', 'ferret']);
  const WEIGHT = { dog: 1, cat: 1, horse: 1, cattle: 0.7, sheep: 0.6, goat: 0.6, pig: 0.6, camel: 0.6, donkey: 0.6, llama: 0.6, alpaca: 0.6, buffalo: 0.6, reindeer: 0.6, chicken: 0.5, duck: 0.5, goose: 0.5, turkey: 0.5, rabbit: 0.4, cavy: 0.4, rodent: 0.4 };
  // Names that point to another country than the breed's own: a good question in Hard, a trap in Easy.
  const LATER = new Set(['Labrador Retriever', 'Siberian Husky', 'South Russian Ovcharka', 'Arabian Mau', 'Pharaoh Hound', 'Persian', 'Abyssinian', 'Birman', 'Timor pony', 'Muscovy duck', 'Java sparrow', 'Mongolian gerbil', 'Australian Shepherd', 'Burmese', 'Havana Brown', 'Himalayan', 'Balinese', 'Javanese', 'Oriental Shorthair', 'Turkish Angora']);
  const all = [];
  for (const f of fs.readdirSync(path.join(ROOT, 'public/data/breeds-atlas')).sort()) {
    if (!f.endsWith('.json')) continue;
    const d = J(`public/data/breeds-atlas/${f}`);
    if (!d.breeds || !KIND[d.animal]) continue;
    for (const b of d.breeds) {
      if (b.s === 'lost' || b.t === 'wild' || NOT_BREED.has(b.t) || !inDeck.has(b.c) || /^(the|domestic) /i.test(b.n[0]) || (d.animal === 'smallpet' && b.t === 'rabbit' && /rabbit$/i.test(b.n[0]))) continue;
      const x = extra[`${d.animal}:${b.id}`] ?? {};
      if (x.give) continue;
      const it = { c: b.c, id: `${d.animal}:${b.id}`, k: KIND[d.animal](b.t ?? ''), n: names(b.n[0], b.n[1], x), ...(b.y != null && b.y > -20000 ? { y: b.y } : {}), ...(b.f ? { no: { en: b.f[0], es: b.f[1] } } : {}), ...(b.i ? { i: b.i } : {}), ...(b.q ? { q: b.q } : {}), wp: 0 };
      it.wp = LATER.has(b.n[0]) ? -1 : (b.wp ?? 0) * (WEIGHT[it.k] ?? 0.3);
      if (safe(b.c, it)) all.push(it);
    }
  }
  const by = new Map();
  for (const it of all) { if (!by.has(it.c)) by.set(it.c, []); by.get(it.c).push(it); }
  const items = [];
  for (const c of [...by.keys()].sort()) items.push(...by.get(c).sort((a, b) => b.wp - a.wp || a.id.localeCompare(b.id)).slice(0, KEEP.breeds));
  out.breeds = rank(items).map(({ wp, ...it }) => it);
}

// ---- People: where they were born
{
  // Birthplaces whose country is disputed are left out rather than given to one side: Jerusalem, Crimea and the Golan.
  const DISPUTED = [[35.12, 31.72, 35.3, 31.88], [32.4, 44.35, 36.7, 46.15], [35.6, 32.6, 35.95, 33.35]];
  const memo = new Map();
  const countryAt = (lon, lat) => {
    if (DISPUTED.some((b) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3])) return null;
    const k = `${lon},${lat}`;
    if (!memo.has(k)) memo.set(k, find(lon, lat));
    return memo.get(k);
  };
  // A game of famous people asks about people worth knowing: not living politicians and royals (whose names change
  // with each election and say little), nor those known above all for atrocities, terror or dictatorship.
  const NOT = new Set([
    'Adolf Hitler', 'Joseph Stalin', 'Pol Pot', 'Osama bin Laden', 'Abu Musab al-Zarqawi', 'Abu Bakr al-Baghdadi', 'Idi Amin', 'Joseph Kony',
    'Radovan Karadžić', 'Ratko Mladić', 'Slobodan Milošević', 'Saddam Hussein', 'Charles Taylor', 'Jean-Bedel Bokassa', 'Hissène Habré',
    'Francisco Macías Nguema Biyoko', 'Omar al-Bashir', 'Ismail Haniyeh', 'Yahya Sinwar', 'Hasan Nasrallah', 'Mengistu Haile Mariam',
    'Rafael Trujillo', 'Alfredo Stroessner', 'Augusto Pinochet', 'François Duvalier', 'Jean-Claude Duvalier', 'Anastasio Somoza Debayle',
    'Siad Barre', 'Enver Hoxha', 'Nicolae Ceaușescu', 'Muammar Gaddafi', 'Hafez al-Assad', 'Bashar al-Assad', 'Kim Il-sung', 'Kim Jong-il',
    'Kim Jong-un', 'Mobutu Sese Seko', 'Ferdinand Marcos', 'Suharto', 'Manuel Noriega', 'Saparmyrat Nyýazow', 'Alfred Rosenberg',
    'Heinrich Himmler', 'Joseph Goebbels', 'Hermann Göring', 'Adolf Eichmann', 'Josef Mengele', 'Reinhard Heydrich', 'Benito Mussolini',
    'Francisco Franco', 'António de Oliveira Salazar', 'Lavrentiy Beria', 'Yazid I', 'Desi Bouterse', 'Pablo Escobar', 'Charles Manson',
    'Jeffrey Epstein', 'Ted Bundy', 'Anders Behring Breivik', 'Lee Harvey Oswald', 'John Wilkes Booth', 'Abd al-Malik al-Houthi',
    'Robert Mugabe', 'Ahmed Sékou Touré', 'Samuel Doe', 'Milton Obote', 'Hastings Banda', 'Idriss Déby', 'Omar Bongo',
    'Juvénal Habyarimana', 'Fidel Castro', 'Fulgencio Batista', 'Joaquín Balaguer', 'Étienne Gnassingbé Eyadéma', 'Yahya Jammeh',
    'Lansana Conté', 'Félicien Kabuga', 'Ian Douglas Smith', 'Hugo Banzer', 'Maximiliano Hernández Martínez', 'Islam Karimov',
    'Alberto Fujimori', 'Charlene, Princess of Monaco', 'Latifa bint Mohammed Al Maktoum', 'Felix Dzerzhinsky',
    'Kim Ung-yong', // his birthplace has wrong coordinates
  ]);
  // Never a country's best known (asked only in Hard, if there is room): people known above all for another country
  // than the one they were born in, and names that many Wikipedias have for reasons other than fame.
  const LATER = new Set([
    'Sung Jae-gi', 'Basshunter', 'Richard Dawkins', 'Julian Assange', 'Akbar', 'Syngman Rhee', 'Saud of Saudi Arabia',
    'John James Audubon', 'Claude Simon', 'Henri Christophe', 'Carlos Fuentes', 'Iván Kaviedes Toaquiza', 'Anicetus',
    'Leon Trotsky', 'George Orwell', 'Rudyard Kipling', 'J. R. R. Tolkien', 'Isabel Allende', 'Italo Calvino',
    'Marguerite Duras', 'Golda Meir', 'Mustafa Kemal Atatürk', 'Albert Camus', 'Jacques Derrida', 'Yves Saint Laurent',
    'Kim Jong-nam', 'Kim Yong-nam', 'Jovenel Moïse', 'Ariel Sharon', 'Albert John Mvumbi Luthuli', 'Vladimir Mayakovsky',
    'Eduard Shevardnadze', 'Adam Mickiewicz', 'Shimon Peres', 'Menachem Begin', 'Emma Goldman', 'Sergei Eisenstein',
    'Wilhelm Ostwald', 'Isaiah Berlin', 'Catherine I of Russia', 'Abd al-Aziz Boutafliqa', 'Vladimir Zhirinovsky',
    'Aslan Maskhadov', 'Vitali Klitschko', 'Jamala', 'Yelena Bonner', 'Willem Einthoven', 'Katrina Kaif', 'Bill Anders',
    'Thomas Stamford Raffles', 'Isla Fisher', 'Sneha Ullal', 'Kygo', 'Jackson Rathbone', 'Nick Drake', 'Louis Althusser',
  ]);
  // No picture for the Prophet Muhammad.
  const NOPIC = new Set(['Q9458']);
  const by = new Map(), seen = new Set();
  for (const file of ['people', 'more']) {
    const d = J(`public/data/born/${file}.json`);
    for (const p of d.people) {
      const [qid, name, nameEs, born, died, place, field, wikis, , what, whatEs] = p;
      const pl = d.places[place];
      if (!pl || seen.has(qid) || born == null || NOT.has(name) || (d.fields[field] === 'leaders' && died == null)) continue;
      const c = countryAt(pl[2], pl[3]);
      if (!c || !inDeck.has(c)) continue;
      seen.add(qid);
      const it = { c, id: qid, k: d.fields[field] ?? 'other', n: names(name, nameEs || name), y: born, ...(died != null ? { d: died } : {}), at: [pl[0], pl[1] || pl[0]], ...(what ? { no: { en: what, es: whatEs || what } } : {}), ...(NOPIC.has(qid) ? {} : { q: qid }), wp: LATER.has(name) ? -1 : wikis };
      if (!safe(c, it)) continue;
      if (!by.has(c)) by.set(c, []);
      by.get(c).push(it);
    }
  }
  const items = [];
  for (const c of [...by.keys()].sort()) items.push(...by.get(c).sort((a, b) => b.wp - a.wp || a.id.localeCompare(b.id)).slice(0, KEEP.people));
  out.people = rank(items).map(({ wp, ...it }) => it);
}

// ---- The lists written by hand, with the art guide's pictures
{
  const works = J('public/data/artguide/collections.json').works, buildings = J('public/data/artguide/architecture.json').buildings;
  const artists = J('public/data/artguide/collections.json').artists;
  const key = (s) => fold(s).replace(/^(the|la|el|le|les|il|der|die|das) /, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const words = (s) => new Set(fold(s ?? '').split(/[^a-z]+/).filter((w) => w.length >= 4));
  // A title is not enough (Rublev's Trinity is not Masaccio's): a work's picture is the art guide's only when its artist
  // is the one the list names (or neither names one); a building's only when it stands in the country the list gives.
  const pics = (rows, nameAt, imgAt, slAt, ok) => {
    const m = new Map();
    for (const r of rows) {
      if (!r[imgAt]) continue;
      for (const n of [r[nameAt], r[nameAt + 1]]) {
        if (!n) continue;
        const k = key(n);
        if (!m.has(k)) m.set(k, []);
        m.get(k).push(r);
      }
    }
    return (it) => {
      const rs = [...(m.get(key(it.n.en)) ?? []), ...(m.get(key(it.n.es)) ?? [])].filter((r) => ok(r, it)).sort((a, b) => b[slAt] - a[slAt]);
      return rs.length ? { file: rs[0][imgAt], q: rs[0][0] } : null;
    };
  };
  const byOk = (r, it) => {
    const a = artists[r[5]];
    if (!it.by) return !a;
    const w = words(a?.[1]);
    return [...words(it.by)].some((x) => w.has(x));
  };
  const PICS = { art: pics(works, 1, 7, 8, byOk), buildings: pics(buildings, 1, 9, 10, (r, it) => find(r[3], r[4]) === it.c) };
  for (const cat of LISTS) {
    const files = fs.readdirSync(path.join(HERE, 'where')).filter((f) => f === `${cat}.json` || f.startsWith(`${cat}-`)).sort();
    const items = [];
    for (const f of files) {
      const list = JSON.parse(fs.readFileSync(path.join(HERE, 'where', f), 'utf8'));
      const bad = check(cat, list);
      if (bad.length) { problems.push(`${f}: ${bad.length} problems (node scripts/data/fill/where/check.mjs scripts/data/fill/where/${f})`); continue; }
      for (const it of list.items) {
        const x = { c: it.c, r: it.r, id: it.id, k: it.k, n: Object.fromEntries(LANGS.filter((l) => it.n[l]).map((l) => [l, it.n[l]])), ...(it.by ? { by: it.by } : {}), ...(it.y != null ? { y: it.y } : {}), ...(it.cl ? { cl: it.cl } : {}), ...(it.no ? { no: it.no } : {}) };
        const p = PICS[cat]?.(it);
        if (p) { x.i = p.file; x.q = p.q; }
        items.push(x);
      }
    }
    out[cat] = items.sort((a, b) => a.c.localeCompare(b.c) || a.r - b.r);
  }
}

// ---- Myths and legends, folk creatures, and fairy and folk tales: the stories of the maps, ranked by hand
for (const cat of ['legends', 'creatures', 'tales']) {
  const L = new Map((cat === 'tales' ? J('public/data/tales/tales.json').tales : J('public/data/legends/legends.json').legends).map((l) => [l.id, l]));
  const items = [], seen = new Set();
  /** Its first sentences, up to about 100 letters: what the story is about, said once it is answered. */
  const start = (s) => { let t = ''; for (const x of s.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡"«'\u2018])/)) { if (t && t.length >= 60) break; t += (t ? ' ' : '') + x; } return t; };
  for (const [c, ids] of Object.entries(J(`scripts/data/fill/where/${cat}.json`).countries)) {
    if (!inDeck.has(c)) { problems.push(`${cat}: unknown country ${c}`); continue; }
    if (!ids.length) problems.push(`${cat}: ${c} has none`);
    for (const id of ids) {
      const l = L.get(id);
      if (!l) { problems.push(`${cat}: ${c}: no story "${id}"`); continue; }
      if (cat === 'creatures' && !l.cr) problems.push(`creatures: "${id}" is not a folk creature`);
      if (seen.has(id)) problems.push(`${cat}: "${id}" is given twice`);
      seen.add(id);
      if (!l.c.includes(c)) problems.push(`${cat}: "${id}" is not told in ${c} (${l.c.join(', ')})`);
      const n = names(l.n[0], l.n[1], { pt: l.n[2], fr: l.n[3], de: l.n[4] });
      const al = l.c.filter((x) => x !== c && inDeck.has(x));
      const it = { c, id, k: cat === 'creatures' ? l.cr : l.sa ? 'sacred' : l.k, e: l.i, n, y: l.y, no: { en: `${l.pe[0]}. ${start(l.st[0])}`, es: `${l.pe[1]}. ${start(l.st[1])}` }, ...(al.length ? { al } : {}) };
      // What it looks like is the clue, unless it names the country.
      if (cat === 'creatures' && !l.lo.some((s) => givesAway(c, s, giveaways(c)))) it.lo = { en: l.lo[0], es: l.lo[1] };
      if (safe(c, it)) items.push(it); else problems.push(`${cat}: ${c}: the name of "${id}" gives its country away`);
    }
  }
  out[cat] = rank(items);
}

// ---- Written out
const ABOUT = {
  breeds: 'Breeds from the breed atlases (breed clubs, kennel clubs and Wikidata), ranked within each country by how many Wikipedias write about them',
  people: 'The best-known people born in each country (today’s borders), from Wikidata (CC0), ranked by how many Wikipedias write about them',
  art: 'Paintings and other artworks, by the artist’s country; chosen and written by hand; pictures from Wikimedia Commons through the art guide (Wikidata, CC0)',
  books: 'Books, by the author’s country; chosen and written by hand',
  music: 'Music: genres, dances and instruments by where they began, works by their composer’s country; chosen and written by hand',
  inventions: 'Inventions and discoveries, by the country where they were made; chosen and written by hand',
  buildings: 'Famous buildings, by where they stand; chosen and written by hand; pictures from Wikimedia Commons through the art guide (Wikidata, CC0)',
  dishes: 'Dishes, by the country they come from; chosen and written by hand',
  legends: 'Myths and legends, by the country whose people tell them; stories of the Myths and legends map (public/data/legends), chosen and ranked by hand; al: other countries that tell the story too',
  creatures: 'Folk creatures, by the country whose people tell of them; from the Folk creatures map (public/data/legends), chosen and ranked by hand; lo: what each looks like; al: other countries that tell of it too',
  tales: 'Fairy and folk tales, by the country whose telling made each known; from the Fairy and folk tales map (public/data/tales), chosen and ranked by hand; al: other countries where it is at home too',
};
let stale = 0;
const lines = [];
for (const cat of Object.keys(ABOUT)) {
  const items = out[cat] ?? [];
  const json = JSON.stringify({ about: `Where is it from? (Fill the map, v0.86.0): ${ABOUT[cat]}. Built by scripts/data/fill/build-where.mjs. Each item: c country, r rank in it (1 best known: Easy; 2 on: Hard), id, k kind, n names, by maker, y year, cl clue, no note, i Commons picture, q Wikidata id.`, items });
  const p = path.join(OUT, `where-${cat}.json`);
  if (CHECK) { if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== json) { console.log(`public/data/fill/where-${cat}.json is out of date`); stale++; } continue; }
  fs.writeFileSync(p, json);
  const cs = new Set(items.map((x) => x.c)), hard = new Set(items.filter((x) => x.r >= 2).map((x) => x.c));
  lines.push(`${cat}: ${items.length} items, ${cs.size} countries (Hard ${hard.size}), ${items.filter((x) => x.i).length} with pictures, ${(json.length / 1024).toFixed(0)} KB`);
}
for (const p of problems) console.log(p);
if (CHECK) {
  if (stale || problems.length) { console.log('run node scripts/data/fill/build-where.mjs'); process.exit(1); }
  console.log('where is it from? data is up to date');
} else console.log(lines.join('\n'));
if (problems.length) process.exit(1);
