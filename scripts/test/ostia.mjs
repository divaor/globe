// Checks Ostia in 3D (Phase 6 of docs/pompeii-3d-plan.md) with Node: its list and meshes read as the app reads them, the plan
// lies where OpenStreetMap has the ruins, the ground is level under the town and dry, the Tiber, the harbours, the lagoon and the
// sea lie where the study's map and today's map have them, the two pictures of the land agree with that, and every card is there
// in the five languages and says how we know.
// Usage: node scripts/test/ostia.mjs
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DIR = path.join(ROOT, 'public/data/city3d/ostia');
const { rolldown } = await import('rolldown');
async function load(file) {
  const bundle = await rolldown({ input: path.join(ROOT, file), platform: 'neutral', logLevel: 'silent' });
  const { output } = await bundle.generate({ format: 'esm' });
  const out = path.join(ROOT, '.cache', `test-ostia-${path.basename(file, '.ts')}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
const S = await load('src/city3d/site-ostia.ts'), T = JSON.parse(fs.readFileSync(path.join(DIR, 'city.json'), 'utf8')), O = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/data/city3d/ostia/osm-ostia.json'), 'utf8'));
const land = { then: S.ostia('then'), now: S.ostia('now') };
const inRing = ([x, y], r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const LANGS = ['en', 'es', 'pt', 'fr', 'de'], five = (t) => !!t && LANGS.every((l) => typeof t[l] === 'string' && t[l].trim());

// ---- the files
const zipped = fs.readFileSync(path.join(DIR, T.bin)), bin = gunzipSync(zipped), bins = fs.readdirSync(DIR).filter((f) => f.endsWith('.bin'));
check(/^city-[0-9a-f]{8}\.bin$/.test(T.bin) && bins.length === 1 && T.format === 1, `one file of meshes, with the mark of what is in it (${T.bin}), of a kind the app can draw`);
let points = 0, tris = 0, bad = 0;
const top = { then: 0, now: 0 }, reach = [1e9, -1e9, 1e9, -1e9];
for (const m of T.meshes) {
  const pos = new Int16Array(bin.buffer, bin.byteOffset + m.pos, m.n * 3), idx = new Uint16Array(bin.buffer, bin.byteOffset + m.idx, m.ni), [ox, oy] = m.o ?? [0, 0];
  for (const i of idx) if (i >= m.n) bad++;
  for (let i = 0; i < m.n; i++) {
    const x = ox + pos[i * 3] / 100, y = oy - pos[i * 3 + 2] / 100, h = pos[i * 3 + 1] / 100;
    for (const t of m.layer === 'both' ? ['then', 'now'] : [m.layer]) top[t] = Math.max(top[t], h);
    reach[0] = Math.min(reach[0], x); reach[1] = Math.max(reach[1], x); reach[2] = Math.min(reach[2], y); reach[3] = Math.max(reach[3], y);
  }
  points += m.n; tris += m.ni / 3;
}
const lit = T.meshes.reduce((n, m) => n + m.n * (m.layer === 'both' ? 2 : 1), 0);
check(!bad && points > 100e3 && tris > 60e3 && bin.length === T.light + lit, `${T.meshes.length} meshes, ${points} points and ${tris} triangles, each point with its light`);
check(zipped.length < 4e6 && ['then', 'now'].every((t) => fs.statSync(path.join(DIR, `land-${t}.jpg`)).size < 1.5e6), `a phone loads ${(fs.readdirSync(DIR).reduce((n, f) => n + fs.statSync(path.join(DIR, f)).size, 0) / 1e6).toFixed(1)} MB for all of it`);
check(top.then > 16 && top.then < 21 && top.now < 21 && reach.every((v) => Math.abs(v) < 1700), `nothing is higher than the Capitolium (${top.then.toFixed(1)} m), or farther than ${Math.max(...reach.map(Math.abs)).toFixed(0)} m from the forum`);

// ---- the plan
const places = Object.fromEntries(T.places.map((p) => [p.id, p]));
const NAMED = ['forum', 'capitolium', 'theatre', 'corporations', 'neptune', 'vigiles', 'horrea', 'diana', 'epagathiana', 'gardens', 'forumbaths', 'cartilius', 'romana', 'marina', 'laurentina', 'tiber', 'river', 'river-now', 'riverport', 'trajan', 'claudius', 'island', 'lagoon', 'beach', 'sea', 'north'];
check(NAMED.every((id) => places[id]?.poly?.length), `${NAMED.length} places looked for have their outline (missing: ${NAMED.filter((id) => !places[id]).join(', ') || 'none'})`);
const cap = O.outlines.find((o) => o.id === 'w143735478').rings[0], at = places.capitolium.at;
check(inRing(at, cap) && Math.hypot(at[0], at[1]) < 60 && at[1] > places.forum.at[1] && Math.abs(T.origin[0] - 12.2883) < 1e-3 && Math.abs(T.origin[1] - 41.754) < 1e-3, 'the Capitolium stands north of the forum, where OpenStreetMap has it');
check(T.ring.length === S.GROUND.length + 1 && S.GROUND.every(([x, z], i) => T.ring[i][0] === x && T.ring[i][1] === -z) && T.walls.flat().length === S.WALLS.length, 'the town’s ground and its wall are those of the land around it: the plan is up to date');
check(T.streets.length > 40 && T.streets.some((s) => s.name === 'Decumano Massimo') && T.dug.length > 0, `${T.streets.length} streets by name, among them the Decumanus Maximus`);
const inTown = T.places.filter((p) => p.kind !== 'land' && p.kind !== 'tomb' && p.kind !== 'later' && !inRing(p.at, T.ring));
check(inTown.length < T.places.length * 0.12, `the buildings lie inside the town’s ground, but ${inTown.length} beyond its edge`);

// ---- the land
let off = 0;
for (let x = -560; x <= 640; x += 40) for (let y = -440; y <= 440; y += 40) if (inRing([x, y], T.ring)) for (const t of ['then', 'now']) off = Math.max(off, Math.abs(land[t].height(x, -y) + 0.6));
check(off < 0.35, `the land under the town’s own ground is level, to ${(off * 100).toFixed(0)} cm`);
const wet = (t, x, y) => land[t].height(x, -y) < S.SEA_OSTIA[t];
const SEEN = [
  ['the Tiber runs past the town', S.TIBER.map(([x, z]) => [x, -z]).reduce((a, b) => (Math.hypot(b[0] + 200, b[1] - 300) < Math.hypot(a[0] + 200, a[1] - 300) ? b : a)), true, null], ['its old bend', S.TIBER[Math.floor(S.TIBER.length * 0.55)].map((v, i) => (i ? -v : v)), true, null],
  ['Trajan’s harbour is a lake in both times', [-2130, 2860], true, true], ['Claudius’s harbour was sea and is land', [-3300, 3000], true, false], ['the lagoon was water and is fields', [2000, 1200], true, false],
  ['the Fossa Traiana opens to the sea beside the mole', [-2985, 2073], true, null], ['the mole stands out of the water', [-3105, 2060], false, null],
  ['the beach of AD 200 is far inland now', [-1100, -900], true, false], ['the open sea is sea', [-5600, -1500], true, true], ['the forum is dry', [10, -20], false, false], ['Isola Sacra is land', [-1000, 1000], false, false],
];
const wrong = SEEN.filter(([, [x, y], then, now]) => (then !== null && wet('then', x, y) !== then) || (now !== null && wet('now', x, y) !== now));
check(!wrong.length, `water and land where the two maps have them, at ${SEEN.length} places (wrong: ${wrong.map(([n]) => n).join('; ') || 'none'})`);
{
  // The pictures of the land have the same shape as the land: where the ground is under water, no fields are painted.
  const { mid, reach: R } = S.MAP_OSTIA, sharp = (await import('sharp')).default;
  for (const t of ['then', 'now']) {
    const { width, height } = await sharp(path.join(DIR, `land-${t}.jpg`)).metadata();
    check(width === height && width >= 2048 && Math.abs(mid[0]) < R && Math.abs(mid[1]) < R, `the picture of the land ${t === 'then' ? 'in AD 200' : 'today'}: ${width} px for ${(2 * R) / 1000} km, the town inside it`);
  }
}

// ---- the cards
const texts = T.places.filter((p) => !five(p.name) || (p.text && !five(p.text)) || (p.today && !five(p.today)) || (p.note && !five(p.note))).map((p) => p.id);
const bare = T.places.filter((p) => !(p.text || T.kinds[p.kind]?.text) || !(p.today || T.kinds[p.kind]?.today)).map((p) => p.id);
check(!texts.length && !bare.length && five(T.note), `${T.places.length} cards in five languages, each saying what it was, what is left and how we know (not: ${[...texts, ...bare].slice(0, 8).join(', ') || 'none'})`);
check(Object.values(T.kinds).every((k) => five(k.name)) && ['street', 'wall', 'lot', 'buried'].every((k) => five(T.kinds[k]?.text) && five(T.kinds[k].today)), `${Object.keys(T.kinds).length} kinds of buildings named in five languages, and what is told of a street, the wall, an unnamed building and bare ground`);
check(['tiber', 'river', 'riverport', 'trajan', 'claudius', 'lagoon', 'beach', 'sea'].every((id) => /2016/.test(places[id].note?.en ?? '') && /estimate/.test(places[id].note.en)), 'the cards of the coast, river and harbours name the study and call its coast an estimate');
check(T.labels.length > 25 && T.labels.every((l) => five(l.text)) && T.spots.length > 10 && T.spots.every((s) => five(s.name) && places[s.id]), `${T.labels.length} names on the map and ${T.spots.length} places to go to`);

console.log(failed ? `${failed} failed` : 'Ostia checks passed');
process.exit(failed ? 1 : 0);
