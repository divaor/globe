// Writes docs/ADDONS-IDS.md: every id an add-on can use, from the app's own data: worlds (and their size), landing
// sites, countries (ISO 3166-1 alpha-3), the app's filters, constellations, named stars (Hipparcos numbers), deep-sky
// objects and the galaxy's places. A pack's author (or the model writing it) looks ids up here instead of guessing.
// Usage: node scripts/addons/ids.mjs [--check]
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const out = [];
const w = (s = '') => out.push(s);
const row = (cells) => `| ${cells.map((c) => String(c ?? '').replace(/\|/g, '\\|')).join(' | ')} |`;

w('# Add-on ids: the reference');
w();
w('Every id an add-on can use, made from Mundora’s own data by `node scripts/addons/ids.mjs`. The guide is [ADDONS.md](ADDONS.md).');
w();
w('- [Worlds](#worlds) · [Landing sites](#landing-sites) · [Named places on other worlds](#named-places-on-other-worlds) · [Countries](#countries) · [Filters](#filters) · [Constellations](#constellations) · [Named stars](#named-stars) · [Deep-sky objects](#deep-sky-objects) · [Galaxy](#galaxy)');
w();

// Worlds: their ids and sizes (the radius sets how near a tap must be: 500 km on the Earth by default, the same share elsewhere).
const worldsSrc = fs.readFileSync(path.join(ROOT, 'src/space/worlds.ts'), 'utf8');
const worlds = [...worldsSrc.matchAll(/id: '([a-z]+)', name: \{ en: '([^']+)', es: '([^']+)' \}, kind: '([a-z]+)', parent: '([a-z]*)', radius: ([\d.]+)/g)]
  .map((m) => ({ id: m[1], en: m[2], es: m[3], kind: m[4], parent: m[5], radius: Number(m[6]) }));
const heights = new Set([...worldsSrc.matchAll(/heights\('([a-z]+)'\)/g)].map((m) => m[1]));
w('## Worlds');
w();
w('`"world"` in places, items, views, quizzes, filters and stories. The Earth is `earth` (the default). Longitudes are east-positive, −180 to 180, on every world.');
w();
w(row(['id', 'name', 'kind', 'goes round', 'radius (km)', 'default tap nearness', '3D heights']));
w(row(['---', '---', '---', '---', '---:', '---:', '---']));
w(row(['earth', 'The Earth', 'planet', 'sun', '6371', '500 km', 'yes']));
for (const x of worlds) w(row([x.id, `${x.en} (${x.es})`, x.kind, x.parent || '—', x.radius, `${Math.round(500 * x.radius / 6371)} km`, heights.has(x.id) ? 'yes' : '']));
w();
const named = worlds.filter((x) => fs.existsSync(path.join(ROOT, `public/data/worlds/${x.id}-names.json`))).map((x) => x.id);
w(`Places with names on their maps (IAU names, searchable in the app): ${named.join(', ')}. The biggest of each are listed below ([Named places on other worlds](#named-places-on-other-worlds)); every one, with its point and size, is in \`public/data/worlds/<world>-names.json\` (rows of [longitude, latitude, name, type, size in km, …]).`);
w();

// The biggest named places of each world (IAU), with their points: for views, places and tap questions.
const TYPES = Object.fromEntries([...worldsSrc.matchAll(/(\w\w): \{ en: '([^']+)'/g)].map((m) => [m[1], m[2]]));
const namedRows = named.map((id) => [id, J(`public/data/worlds/${id}-names.json`).rows]);

// Landing sites
const landings = J('public/data/worlds/landings.json').landings;
w('## Landing sites');
w();
w('The app’s own landing sites (with their place on their world), handy for views, pins and tap questions on other worlds.');
w();
w(row(['world', 'id', 'name', 'date', 'at [lon, lat]']));
w(row(['---', '---', '---', '---', '---']));
for (const l of landings.slice().sort((a, b) => a.world.localeCompare(b.world) || a.date.localeCompare(b.date))) w(row([l.world, l.id, l.name.en, l.date, `[${l.at[0]}, ${l.at[1]}]`]));
w();

w('## Named places on other worlds');
w();
w('The 25 biggest named places of each world (IAU names), with their points (east-positive longitude). Every named place is in `public/data/worlds/<world>-names.json`.');
w();
for (const [id, rows] of namedRows) {
  const top = rows.slice().sort((a, b) => b[4] - a[4]).slice(0, 25);
  w(`### ${worlds.find((x) => x.id === id)?.en ?? id} (\`${id}\`)`);
  w();
  w(row(['name', 'kind', 'size (km)', 'at [lon, lat]']));
  w(row(['---', '---', '---:', '---']));
  for (const r of top) w(row([r[2], TYPES[r[3]] ?? r[3], Math.round(r[4]), `[${r[0]}, ${r[1]}]`]));
  w();
}

// Countries
const meta = J('public/data/base/countries-meta.json');
w('## Countries');
w();
w('ISO 3166-1 alpha-3 codes, in capitals: `"country"` of items, Fill the map targets, `countries` filters, `highlight` of views, tap questions and story areas.');
w();
w(row(['code', 'English', 'Spanish', 'continent']));
w(row(['---', '---', '---', '---']));
for (const [k, v] of Object.entries(meta).sort((a, b) => a[1].n.localeCompare(b[1].n))) w(row([k, v.n, v.es, v.ct]));
w();

// The app's filters
const filters = J('scripts/addons/filters.json');
w('## Filters');
w();
w('The app’s own filters, by id: a view’s `"filters"` switches them on (with the pack’s own filter ids). This list is made from the app by `scripts/addons/filters.json`.');
w();
w(row(['id', 'name', 'group']));
w(row(['---', '---', '---']));
for (const [id, name, cat] of filters.slice().sort((a, b) => a[2].localeCompare(b[2]) || a[1].localeCompare(b[1]))) w(row([id, name, cat]));
w();

// Sky
const cons = J('public/data/sky/constellations.json').cons;
w('## Constellations');
w();
w('A view’s `"sky": {"target": "Ori"}` looks at one; `"focus": "Ori"` draws it alone.');
w();
w(row(['id', 'name', 'Latin']));
w(row(['---', '---', '---']));
for (const c of cons.slice().sort((a, b) => a.id.localeCompare(b.id))) w(row([c.id, `${c.name.en} (${c.name.es})`, c.la]));
w();
const stars = J('public/data/sky/stars.json');
const mag = new Map(stars.stars.map((s) => [String(s[0]), s[3]]));
const proper = Object.entries(stars.names).filter(([, n]) => n[0] && !/^[α-ω]/.test(n[0])).sort((a, b) => (mag.get(a[0]) ?? 99) - (mag.get(b[0]) ?? 99));
w('## Named stars');
w();
w('A view’s `"sky": {"star": "Sirius"}` (by name, as here) or `{"target": "32349"}` (by Hipparcos number).');
w();
w(row(['name', 'HIP', 'designation', 'constellation', 'magnitude']));
w(row(['---', '---:', '---', '---', '---:']));
for (const [hip, n] of proper) w(row([n[0], hip, n[2], n[3], (mag.get(hip) ?? '').toString()]));
w();
const objects = J('public/data/sky/objects.json').objects;
w('## Deep-sky objects');
w();
w('A view’s `"sky": {"target": "M42"}`.');
w();
w(row(['id', 'name', 'type', 'constellation', 'distance (light-years)']));
w(row(['---', '---', '---', '---', '---:']));
for (const o of objects) w(row([o.id, o.name?.en ?? '', o.type, o.con, o.ly ?? '']));
w();
const gal = J('public/data/sky/galaxy.json');
w('## Galaxy');
w();
w('A view’s `"galaxy"`: a scale (`nearby`, `neighbourhood`, `galaxy`, `local`) or one of these.');
w();
w(row(['id', 'name', 'group']));
w(row(['---', '---', '---']));
for (const k of ['nearby', 'galaxy', 'localGroup']) for (const x of gal[k] ?? []) w(row([x.id, x.name?.en ?? '', k]));
w();

const text = `${out.join('\n')}`;
const file = path.join(ROOT, 'docs/ADDONS-IDS.md');
if (process.argv.includes('--check')) {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { console.error('docs/ADDONS-IDS.md is out of date: run node scripts/addons/ids.mjs'); process.exit(1); }
  console.log('docs/ADDONS-IDS.md is up to date');
} else { fs.writeFileSync(file, text); console.log(`wrote docs/ADDONS-IDS.md (${out.length} lines)`); }
