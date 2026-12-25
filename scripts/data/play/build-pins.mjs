// Pin it's places (v0.25.0): what the game asks you to pin, gathered from the app's own data into one small file
// (public/data/play/pins.json), so a phone does not load every story to play. The packs:
// capitals (the app's cities), World Heritage sites (the World Heritage list), great structures, battles (every
// war in Time travel), dishes, inventions and museums (the stories' items), masterpieces (the art guide's
// best-known works where they hang today, v0.27.0), animals (each at the best park to see it, v0.30.0) and famous
// trees (v0.31.0), sport's grounds and clubs (v0.73.0), dog breeds (v0.77.0), horse and pack-animal breeds (v0.78.0),
// farm breeds (v0.79.0) and pet breeds (v0.80.0). Each place: its name in English and
// Spanish, where it is, an icon, and what is said after the answer (its country, or the place and date).
// Usage: node scripts/data/play/build-pins.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data', f), 'utf8'));
const OUT = path.join(ROOT, 'public/data/play/pins.json');
const meta = read('base/countries-meta.json');
const attrs = read('attributes/countries.json').data;
const r2 = (v) => Math.round(v * 1000) / 1000;
const country = (a3) => (meta[a3] ? [meta[a3].n, meta[a3].es || meta[a3].n] : null);
/** A place: [English name, Spanish name, lon, lat, icon, English note, Spanish note]. */
const place = (n, at, icon, note) => [n[0], n[1] || n[0], r2(at[0]), r2(at[1]), icon, note?.[0] ?? '', note?.[1] ?? note?.[0] ?? ''];
const packs = {};

// Capitals: one a country (the one its facts name, else the largest), with the country after the answer.
{
  const c = read('base/cities.json'), F = c.fields, col = (k) => F.indexOf(k);
  const by = new Map();
  for (const r of c.rows) {
    if (r[col('capital')] !== 2) continue;
    const a3 = r[col('country')];
    if (!meta[a3] || !(attrs[a3]?.independent ?? true)) continue;
    const named = attrs[a3]?.capital === r[col('name')];
    const cur = by.get(a3);
    if (!cur || (named && !cur.named) || (named === cur.named && r[col('pop')] > cur.pop)) by.set(a3, { r, named, pop: r[col('pop')] });
  }
  packs.capitals = [...by.entries()].sort().map(([a3, { r }]) => place([r[col('name')], r[col('name_es')]], [r[col('lon')], r[col('lat')]], '🏛️', country(a3)));
}
// World Heritage sites, with their country.
{
  const h = read('layers/heritage.json');
  const icon = { c: '🏛️', n: '🌿', m: '🏞️' };
  packs.heritage = h.sites.filter((s) => s.at && !s.d?.some?.((x) => Array.isArray(x) && x.length === 1)).map((s) => place(s.n, s.at, icon[s.c] ?? '🏛️', s.cc?.[0] ? country(s.cc[0]) : null));
}
// Items of the stories: structures, dishes, inventions, museums (with the place and date the stories give).
const items = (dir, ok) => read(`${dir}/items.json`).items.filter((x) => x.at && ok(x))
  .map((x) => place([x.name.en, x.name.es], x.at, x.icon || '📍', x.place ? [x.place.en, x.place.es] : null));
packs.structures = items('structures', (x) => x.type === 'structure' || x.type === 'site');
packs.dishes = items('food', (x) => x.type === 'dish');
packs.inventions = items('inventions', (x) => x.type === 'invention');
packs.museums = items('art', (x) => x.cat === 'museum' && x.type === 'institution');
// Sport (v0.73.0): the grounds and stadiums of Sports through time, and its clubs and bodies where they were founded.
packs.sports = items('sports', (x) => x.type === 'site' || x.type === 'institution');
// Dog breeds (v0.77.0): the better-known breeds of the breeds atlas where each took shape, with the place and when.
packs.dogs = read('breeds-atlas/dog.json').breeds.filter((b) => b.wp >= 12 && b.s !== 'lost')
  .map((b) => place(b.n, b.at, '🐕', [`${b.p[0]}, ${b.wh?.[0] ?? (b.y < 0 ? `${-b.y} BC` : b.y)}`, `${b.p[1]}, ${b.wh?.[1] ?? (b.y < 0 ? `${-b.y} a. C.` : b.y)}`]));
// Horses and pack animals (v0.78.0): the better-known horse, pony, donkey, camel, llama, alpaca and reindeer breeds, likewise.
{
  const icon = { donkey: '🫏', hybrid: '🫏', dromedary: '🐪', bactrian: '🐫', llama: '🦙', alpaca: '🦙', reindeer: '🦌' };
  const when = (b) => [b.wh?.[0] ?? (b.y < 0 ? `${-b.y} BC` : b.y), b.wh?.[1] ?? (b.y < 0 ? `${-b.y} a. C.` : b.y)];
  packs.horses = [...read('breeds-atlas/horse.json').breeds.filter((b) => b.wp >= 6 && b.s !== 'lost').map((b) => [b, '🐎']),
    ...read('breeds-atlas/pack.json').breeds.filter((b) => b.wp >= 4 && b.s !== 'lost').map((b) => [b, icon[b.t] ?? '🐪'])]
    .map(([b, e]) => { const w = when(b); return place(b.n, b.at, e, [`${b.p[0]}, ${w[0]}`, `${b.p[1]}, ${w[1]}`]); });
  // Farm animals (v0.79.0): the better-known cattle, buffalo, yak, sheep, goat, pig and poultry breeds, likewise.
  const farm = { yak: '🐂', buffalo: '🐃', wild: '🐂', dairygoat: '🐐', meatgoat: '🐐', fibregoat: '🐐', pig: '🐖', heritagepig: '🐖', layer: '🐓', table: '🐓', gamefowl: '🐓', fancy: '🐓', duck: '🦆', goose: '🪿', turkey: '🦃', otherbird: '🐦' };
  packs.farm = [['cattle', '🐄'], ['sheep', '🐑'], ['farmyard', '🐓']].flatMap(([a, e]) => read(`breeds-atlas/${a}.json`).breeds.filter((b) => b.wp >= 10 && b.s !== 'lost').map((b) => [b, farm[b.t] ?? e]))
    .map(([b, e]) => { const w = when(b); return place(b.n, b.at, e, [`${b.p[0]}, ${w[0]}`, `${b.p[1]}, ${w[1]}`]); });
  // Pets (v0.80.0): the better-known cat, rabbit, guinea pig, small pet, pigeon, cage bird, goldfish, koi and aquarium fish breeds, likewise.
  const pet = { rabbit: '🐇', fancyrabbit: '🐇', lop: '🐇', cavy: '🐹', rodent: '🐭', ferret: '🦦', canary: '🐤', cagebird: '🦜', koi: '🎏', aquarium: '🐠', fancygoldfish: '🐠' };
  const petMin = {"cat":12,"smallpet":8,"bird":6,"fish":6};
  packs.pets = [['cat', '🐈'], ['smallpet', '🐇'], ['bird', '🕊️'], ['fish', '🐟']].flatMap(([a, e]) => read(`breeds-atlas/${a}.json`).breeds.filter((b) => b.wp >= petMin[a] && b.s !== 'lost').map((b) => [b, pet[b.t] ?? e]))
    .map(([b, e]) => { const w = when(b); return place(b.n, b.at, e, [`${b.p[0]}, ${w[0]}`, `${b.p[1]}, ${w[1]}`]); });
}
// Homes of the world (v0.94.0): each kind of home still lived in, where it is typical, with whose it is and the place.
{
  const icon = { earth: '🟤', wood: '🪵', plant: '🌿', stone: '🪨', brick: '🧱', tent: '⛺', dug: '🕳️', snow: '❄️', concrete: '🏗️' };
  packs.homes = read('homes/homes.json').homes.filter((h) => h.s !== 'past').map((h) => place(h.n, h.at, icon[h.m] ?? '🏡', [`${h.pe[0]}: ${h.p[0]}`, `${h.pe[1]}: ${h.p[1]}`]));
}
// Masterpieces (v0.27.0): the art guide's best-known works where they hang, with the museum and its city.
{
  const a = read('artguide/collections.json'), g = read('guide/index.json');
  const city = new Map(g.cities.map((c) => [c[0], [c[1], c[2]]]));
  const icon = { painting: '🎨', sculpture: '🗿', antiquity: '🏺', object: '💎' };
  packs.masterpieces = a.works.filter((w) => w[8] >= 20).map((w) => {
    const m = a.museums[w[4]], c = city.get(m[5]);
    const mn = [m[1], m[2] || m[1]];
    return place([w[1], w[2] || w[1]], [m[3], m[4]], icon[w[3]] ?? '🖼️', [`${mn[0]}${c ? `, ${c[0]}` : ''}`, `${mn[1]}${c ? `, ${c[1]}` : ''}`]);
  });
}
// Animals (v0.30.0): each of Wild world's animals at the best park to see it (else where it is seen most), with that
// park and its country after the answer. Animals that are gone are left out.
{
  const w = read('wild/animals.json'), parks = new Map(read('wild/parks.json').parks.map((p) => [p.id, p]));
  packs.animals = w.animals.filter((a) => !a.gone && a.sl >= 30 && a.best.length && parks.has(a.best[0])).map((a) => {
    const p = parks.get(a.best[0]), c = p.cc ? country(p.cc) : null;
    return place(a.n, p.at, a.e, [`${p.n[0]}${c ? `, ${c[0]}` : ''}`, `${p.n[1]}${c ? `, ${c[1]}` : ''}`]);
  });
}
// Trees (v0.31.0): Green planet's famous trees where they stand (not those kept secret, nor those gone), with their
// species and country after the answer.
{
  const t = read('green/trees.json');
  packs.trees = t.trees.filter((x) => !x.secret && !x.status && (x.rec || x.sl >= 4)).map((x) => {
    const c = x.cc ? country(x.cc) : null;
    const sp = x.sp ? [x.sp[0], x.sp[1]] : null;
    return place(x.n, x.at, x.rec ? '🏆' : '🌳', [[sp?.[0], c?.[0]].filter(Boolean).join(', '), [sp?.[1], c?.[1]].filter(Boolean).join(', ')]);
  });
}
// Battles: every war in Time travel, with the war and the year.
{
  const seen = new Set();
  packs.battles = [];
  for (const c of read('conflicts/index.json').conflicts) {
    const war = read(`conflicts/${c.id}.json`);
    for (const st of war.steps ?? []) for (const b of st.battles ?? []) {
      if (!b.at || seen.has(b.name.en)) continue;
      seen.add(b.name.en);
      const y = String(b.date ?? st.date ?? '').match(/^(-?\d+)/)?.[1];
      const yr = y ? (Number(y) < 0 ? [`${-Number(y)} BC`, `${-Number(y)} a. C.`] : [y, y]) : ['', ''];
      packs.battles.push(place([b.name.en, b.name.es], b.at, '⚔️', [`${war.name.en}${yr[0] ? `, ${yr[0]}` : ''}`, `${war.name.es}${yr[1] ? `, ${yr[1]}` : ''}`]));
    }
  }
}

const out = { about: 'Places for Pin it, gathered from the app’s data by scripts/data/play/build-pins.mjs: [name, nombre, lon, lat, icon, note, nota].', packs };
const json = JSON.stringify(out);
console.log(Object.entries(packs).map(([k, v]) => `${k} ${v.length}`).join(', '));
for (const [k, v] of Object.entries(packs)) {
  const bad = v.filter((p) => !p[0] || !p[1] || !Number.isFinite(p[2]) || !Number.isFinite(p[3]) || Math.abs(p[2]) > 180 || Math.abs(p[3]) > 90);
  if (bad.length || v.length < 40) { console.error(`${k}: ${v.length} places, ${bad.length} without a name or a place`); process.exit(1); }
}
if (process.argv.includes('--check')) {
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== json) { console.error('public/data/play/pins.json is out of date: run node scripts/data/play/build-pins.mjs'); process.exit(1); }
  console.log('pins.json is up to date');
} else {
  fs.writeFileSync(OUT, json);
  console.log(`wrote public/data/play/pins.json (${(json.length / 1024).toFixed(0)} KB)`);
}
